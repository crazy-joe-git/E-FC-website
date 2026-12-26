-- Each service now has its own quantity, like {"deep": 2, "normal": 1}, instead
-- of one number of pairs for every service chosen.

alter table public.bookings add column items jsonb;
update public.bookings b set items = (
  select jsonb_object_agg(s.id, case when s.per_pair then b.pairs else 1 end)
  from public.services s where s.id = any (b.services));
alter table public.bookings
  alter column items set not null,
  add check (jsonb_typeof(items) = 'object'),
  alter column pairs drop not null; -- only older bookings have it

create function public.create_booking(
  p_name text, p_phone text, p_date date, p_slot text, p_method text, p_address text,
  p_items jsonb, p_materials text[], p_notes text, p_code text
) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  cfg public.booking_settings;
  v_phone text := private.normalize_phone(p_phone);
  v_name text := trim(coalesce(p_name, ''));
  v_address text := case when p_method = 'pickup' then trim(coalesce(p_address, '')) else '' end;
  v_notes text := trim(coalesce(p_notes, ''));
  v_services text[];
  v_materials text[];
  v_kind text;
  v_code text;
  v_subtotal integer;
  v_discount integer := 0;
  v_booking public.bookings;
begin
  select * into cfg from public.booking_settings;

  -- Every entry must be a real service with a whole quantity from 1 upwards.
  if jsonb_typeof(p_items) is distinct from 'object' then raise exception 'invalid_details'; end if;
  if exists (
    select 1 from jsonb_each_text(p_items) e
    left join public.services s on s.id = e.key and s.active
    where s.id is null or e.value is null or e.value !~ '^[1-9][0-9]?$')
  then
    raise exception 'invalid_details';
  end if;
  select array_agg(s.id order by s.id), sum(s.price * e.value::integer)
    into v_services, v_subtotal
  from jsonb_each_text(p_items) e join public.services s on s.id = e.key;

  select array_agg(m) into v_materials
  from unnest(array['Canvas', 'Leather', 'Suede', 'Mesh', 'Not sure']) m
  where m = any (p_materials);

  if v_phone is null
    or length(v_name) not between 2 and 80
    or p_method is null or p_method not in ('dropoff', 'pickup')
    or (p_method = 'pickup' and length(v_address) not between 5 and 200)
    or length(v_notes) > 500
    or v_services is null or v_materials is null
    or exists (select 1 from jsonb_each_text(p_items) e where e.value::integer > cfg.max_pairs)
  then
    raise exception 'invalid_details';
  end if;

  if p_date is null or p_slot is null
    or not exists (select 1 from private.free_slots(p_date) s where s = p_slot)
  then
    raise exception 'closed';
  end if;

  -- One booking at a time, so a slot can't be oversold or a reward spent twice.
  perform pg_advisory_xact_lock(hashtext('efc.create_booking'));

  if private.slot_full(p_date, p_slot) then raise exception 'slot_full'; end if;

  if (select count(*) from public.bookings
      where phone = v_phone and status not in ('cancelled', 'collected')) >= cfg.max_open_bookings
  then
    raise exception 'too_many';
  end if;

  if trim(coalesce(p_code, '')) <> '' then
    v_kind := private.resolve_code(p_code, v_phone);
    if v_kind = 'invalid' then raise exception 'bad_code'; end if;
    v_discount := round(v_subtotal * cfg.referral_percent / 100.0);
  end if;

  insert into public.customers (phone, code)
  values (v_phone, private.random_code('DRIP-', 5))
  on conflict (phone) do nothing;
  select code into v_code from public.customers where phone = v_phone;

  insert into public.bookings (
    reference, client_name, phone, booking_date, slot, method, address, items,
    materials, services, notes, subtotal, discount, total, referred_by
  ) values (
    private.random_code('EFC-', 6), v_name, v_phone, p_date, p_slot, p_method, v_address,
    -- Rebuilt as plain numbers, whatever way the browser wrote them.
    (select jsonb_object_agg(e.key, e.value::integer) from jsonb_each_text(p_items) e),
    v_materials, v_services, v_notes, v_subtotal, v_discount, v_subtotal - v_discount,
    case when v_kind = 'friend'
      then (select phone from public.customers where code = upper(trim(p_code))) end
  ) returning * into v_booking;

  if v_kind = 'reward' then
    update public.referral_rewards set used_by = v_booking.id
    where id = (
      select id from public.referral_rewards
      where owner_phone = v_phone and used_by is null
      order by created_at limit 1
    );
  end if;

  return jsonb_build_object(
    'reference', v_booking.reference,
    'total', v_booking.total,
    'discount', v_booking.discount,
    'personalCode', v_code
  );
end $$;

-- For anyone whose browser still has the earlier page open.
create or replace function public.create_booking(
  p_name text, p_phone text, p_date date, p_slot text, p_method text, p_address text,
  p_pairs integer, p_materials text[], p_services text[], p_notes text, p_code text
) returns jsonb
language sql security definer set search_path = '' as $$
  select public.create_booking(p_name, p_phone, p_date, p_slot, p_method, p_address,
    (select jsonb_object_agg(s.id, case when s.per_pair then p_pairs else 1 end)
     from public.services s where s.id = any (p_services)),
    p_materials, p_notes, p_code)
$$;

create or replace function public.track_booking(p_reference text, p_phone text) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'reference', b.reference, 'status', b.status, 'date', b.booking_date, 'slot', b.slot,
    'method', b.method, 'items', b.items, 'services', b.services, 'total', b.total,
    'personalCode', c.code,
    'rewards', (select count(*) from public.referral_rewards r
                where r.owner_phone = b.phone and r.used_by is null)
  )
  from public.bookings b
  join public.customers c on c.phone = b.phone
  where b.reference = upper(trim(p_reference))
    and b.phone = private.normalize_phone(p_phone)
$$;

create or replace function public.claim_booking_alert(p_token uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare v_id uuid;
begin
  update private.booking_alerts set claimed_at = now()
  where token = p_token and sent_at is null
    and (claimed_at is null or claimed_at < now() - interval '1 minute')
  returning booking_id into v_id;
  if v_id is null then return null; end if;

  return (
    select jsonb_build_object(
      'to', (select jsonb_agg(u.email) from public.admin_users a join auth.users u on u.id = a.user_id),
      'reference', b.reference, 'name', b.client_name, 'phone', b.phone,
      'date', b.booking_date, 'slot', b.slot, 'method', b.method, 'address', b.address,
      'materials', b.materials, 'notes', b.notes,
      'order', (select jsonb_agg(e.value || ' x ' || s.name order by s.price desc, s.name)
                from jsonb_each_text(b.items) e join public.services s on s.id = e.key),
      'discount', b.discount, 'total', b.total
    )
    from public.bookings b where b.id = v_id
  );
end $$;

revoke execute on function
  public.create_booking(text, text, date, text, text, text, jsonb, text[], text, text)
from public, anon, authenticated;
grant execute on function
  public.create_booking(text, text, date, text, text, text, jsonb, text[], text, text)
to anon, authenticated;
