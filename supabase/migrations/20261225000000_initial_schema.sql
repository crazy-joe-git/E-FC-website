-- E-FC booking system.
--
-- Security model:
--   * Visitors have no direct access to any table. They can only call
--     get_availability, check_code, create_booking and track_booking.
--   * Prices, opening times and discounts are decided here, never by the browser.
--   * Only signed-in people listed in admin_users can read bookings or change a status.

create schema if not exists private;

-- Tables --------------------------------------------------------------------

create table public.services (
  id text primary key,
  name text not null,
  price integer not null check (price >= 0),
  per_pair boolean not null default true,
  active boolean not null default true
);

create table public.open_slots (
  weekday smallint not null check (weekday between 0 and 6), -- 0 = Sunday
  slot text not null check (slot ~ '^\d{2}:\d{2} - \d{2}:\d{2}$'),
  primary key (weekday, slot)
);

-- Public holidays and leave days.
create table public.closed_dates (
  day date primary key
);

create table public.booking_settings (
  id boolean primary key default true check (id),
  bookings_per_slot integer not null check (bookings_per_slot > 0),
  booking_window_days integer not null check (booking_window_days > 0),
  max_pairs integer not null check (max_pairs > 0),
  max_open_bookings integer not null check (max_open_bookings > 0),
  referral_percent integer not null check (referral_percent between 0 and 100)
);

create table public.customers (
  phone text primary key check (phone ~ '^0[1-8]\d{8}$'),
  code text not null unique,
  created_at timestamptz not null default now()
);

create table public.bookings (
  id uuid primary key default gen_random_uuid(),
  reference text not null unique,
  status text not null default 'booked'
    check (status in ('booked', 'received', 'cleaning', 'ready', 'collected', 'cancelled')),
  client_name text not null,
  phone text not null references public.customers (phone),
  booking_date date not null,
  slot text not null,
  method text not null check (method in ('dropoff', 'pickup')),
  address text not null default '',
  pairs integer not null,
  materials text[] not null,
  services text[] not null,
  notes text not null default '',
  subtotal integer not null,
  discount integer not null,
  total integer not null,
  referred_by text references public.customers (phone),
  created_at timestamptz not null default now()
);
create index bookings_slot_idx on public.bookings (booking_date, slot);
create index bookings_phone_idx on public.bookings (phone);

create table public.referral_rewards (
  id uuid primary key default gen_random_uuid(),
  owner_phone text not null references public.customers (phone),
  earned_by uuid not null unique references public.bookings (id),
  used_by uuid unique references public.bookings (id),
  created_at timestamptz not null default now()
);
create index referral_rewards_owner_idx on public.referral_rewards (owner_phone);

create table public.admin_users (
  user_id uuid primary key references auth.users (id) on delete cascade
);

-- Starting values (keep in step with src/config/business.ts) -------------------

insert into public.services (id, name, price, per_pair) values
  ('normal', 'Normal Cleaning', 80, true),
  ('deep', 'Deep Cleaning', 120, true),
  ('unyellowing', 'Unyellowing Soles', 60, true),
  ('suede', 'Suede Restoration', 30, true),
  ('whiten', 'Whitening / Darkening', 30, true),
  ('protector', 'Sneaker Protector Care', 30, true),
  ('fragrance', 'Car Fragrance', 60, false);

insert into public.open_slots (weekday, slot)
select d, s
from generate_series(1, 6) d
cross join unnest(array[
  '09:00 - 10:00', '10:00 - 11:00', '11:00 - 12:00',
  '13:00 - 14:00', '14:00 - 15:00', '15:00 - 16:00'
]) s
where not (d = 6 and s = '15:00 - 16:00');

insert into public.booking_settings
  (bookings_per_slot, booking_window_days, max_pairs, max_open_bookings, referral_percent)
values (3, 21, 10, 3, 15);

-- Helpers (not reachable through the API) -------------------------------------

create function private.normalize_phone(p text) returns text
language sql immutable set search_path = '' as $$
  select case when d ~ '^0[1-8]\d{8}$' then d end
  from (
    select case when r ~ '^27\d{9}$' then '0' || substr(r, 3) else r end as d
    from (select regexp_replace(coalesce(p, ''), '\D', '', 'g') as r) x
  ) y
$$;

create function private.random_code(prefix text, len integer) returns text
language sql volatile set search_path = '' as $$
  -- gen_random_uuid() is cryptographically random. Bytes 6 and 8 hold fixed
  -- version bits, so only bytes 0-5 are used (len must be 6 or less).
  select prefix || string_agg(
    substr('ABCDEFGHJKLMNPQRSTUVWXYZ23456789', get_byte(b, i) % 32 + 1, 1), '' order by i)
  from (select uuid_send(gen_random_uuid()) as b offset 0) u, generate_series(0, len - 1) i
$$;

create function private.free_slots(p_date date) returns setof text
language sql stable set search_path = '' as $$
  select o.slot
  from public.open_slots o
  cross join public.booking_settings cfg
  cross join (select now() at time zone 'Africa/Johannesburg' as ts) n
  where o.weekday = extract(dow from p_date)
    and not exists (select 1 from public.closed_dates c where c.day = p_date)
    and p_date between n.ts::date and n.ts::date + cfg.booking_window_days
    and (p_date > n.ts::date or substr(o.slot, 1, 5)::time > n.ts::time)
  order by o.slot
$$;

create function private.slot_full(p_date date, p_slot text) returns boolean
language sql stable set search_path = '' as $$
  select count(*) >= (select bookings_per_slot from public.booking_settings)
  from public.bookings
  where booking_date = p_date and slot = p_slot and status <> 'cancelled'
$$;

create function private.resolve_code(p_code text, p_phone text) returns text
language plpgsql stable set search_path = '' as $$
declare v_owner text;
begin
  select phone into v_owner from public.customers where code = upper(trim(p_code));
  if v_owner is null or p_phone is null then return 'invalid'; end if;
  if v_owner = p_phone then
    if exists (select 1 from public.referral_rewards where owner_phone = p_phone and used_by is null) then
      return 'reward';
    end if;
    return 'invalid';
  end if;
  if exists (select 1 from public.bookings where phone = p_phone and status <> 'cancelled') then
    return 'invalid';
  end if;
  return 'friend';
end $$;

-- What visitors can call --------------------------------------------------------

create function public.get_availability(p_date date) returns text[]
language sql stable security definer set search_path = '' as $$
  select coalesce(array_agg(s order by s), '{}')
  from private.free_slots(p_date) s
  where not private.slot_full(p_date, s)
$$;

create function public.check_code(p_code text, p_phone text) returns text
language sql stable security definer set search_path = '' as $$
  select private.resolve_code(p_code, private.normalize_phone(p_phone))
$$;

create function public.create_booking(
  p_name text, p_phone text, p_date date, p_slot text, p_method text, p_address text,
  p_pairs integer, p_materials text[], p_services text[], p_notes text, p_code text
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

  select array_agg(id order by id), sum(price * case when per_pair then p_pairs else 1 end)
    into v_services, v_subtotal
  from public.services where active and id = any (p_services);

  select array_agg(m) into v_materials
  from unnest(array['Canvas', 'Leather', 'Suede', 'Mesh', 'Not sure']) m
  where m = any (p_materials);

  if v_phone is null
    or length(v_name) not between 2 and 80
    or p_method is null or p_method not in ('dropoff', 'pickup')
    or (p_method = 'pickup' and length(v_address) not between 5 and 200)
    or length(v_notes) > 500
    or p_pairs is null or p_pairs not between 1 and cfg.max_pairs
    or v_services is null or v_materials is null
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
    reference, client_name, phone, booking_date, slot, method, address, pairs,
    materials, services, notes, subtotal, discount, total, referred_by
  ) values (
    private.random_code('EFC-', 6), v_name, v_phone, p_date, p_slot, p_method, v_address, p_pairs,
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

create function public.track_booking(p_reference text, p_phone text) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'reference', b.reference, 'status', b.status, 'date', b.booking_date, 'slot', b.slot,
    'method', b.method, 'pairs', b.pairs, 'services', b.services, 'total', b.total,
    'personalCode', c.code,
    'rewards', (select count(*) from public.referral_rewards r
                where r.owner_phone = b.phone and r.used_by is null)
  )
  from public.bookings b
  join public.customers c on c.phone = b.phone
  where b.reference = upper(trim(p_reference))
    and b.phone = private.normalize_phone(p_phone)
$$;

-- What the owner can do -----------------------------------------------------------

create function public.is_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.admin_users where user_id = (select auth.uid()))
$$;

create function public.set_booking_status(p_id uuid, p_status text) returns void
language plpgsql security definer set search_path = '' as $$
declare b public.bookings;
begin
  if not public.is_admin() then raise exception 'not_allowed'; end if;

  perform pg_advisory_xact_lock(hashtext('efc.create_booking'));
  select * into b from public.bookings where id = p_id for update;
  if not found or p_status is null
    or p_status not in ('booked', 'received', 'cleaning', 'ready', 'collected', 'cancelled')
  then
    raise exception 'invalid_details';
  end if;
  if b.status = p_status then return; end if;
  if b.status = 'cancelled' or (b.status = 'collected' and p_status = 'cancelled') then
    raise exception 'not_allowed';
  end if;

  if p_status = 'collected' and b.referred_by is not null then
    insert into public.referral_rewards (owner_phone, earned_by)
    values (b.referred_by, b.id)
    on conflict (earned_by) do nothing;
  end if;
  -- Undoing "collected" takes back a reward that hasn't been spent.
  if b.status = 'collected' then
    delete from public.referral_rewards where earned_by = b.id and used_by is null;
  end if;
  -- Cancelling gives back a reward spent on this booking.
  if p_status = 'cancelled' then
    update public.referral_rewards set used_by = null where used_by = b.id;
  end if;

  update public.bookings set status = p_status where id = b.id;
end $$;

-- Permissions -----------------------------------------------------------------------

alter table public.services enable row level security;
alter table public.open_slots enable row level security;
alter table public.closed_dates enable row level security;
alter table public.booking_settings enable row level security;
alter table public.customers enable row level security;
alter table public.bookings enable row level security;
alter table public.referral_rewards enable row level security;
alter table public.admin_users enable row level security;

revoke all on public.services, public.open_slots, public.closed_dates, public.booking_settings, public.customers,
  public.bookings, public.referral_rewards, public.admin_users from anon, authenticated;

grant select on public.bookings to authenticated;
create policy "admins read bookings" on public.bookings
  for select to authenticated using ((select public.is_admin()));

revoke all on schema private from public, anon, authenticated;
revoke execute on all functions in schema private from public, anon, authenticated;

revoke execute on function
  public.get_availability(date), public.check_code(text, text), public.track_booking(text, text),
  public.create_booking(text, text, date, text, text, text, integer, text[], text[], text, text),
  public.is_admin(), public.set_booking_status(uuid, text)
from public, anon, authenticated;

grant execute on function
  public.get_availability(date), public.check_code(text, text), public.track_booking(text, text),
  public.create_booking(text, text, date, text, text, text, integer, text[], text[], text, text)
to anon, authenticated;

grant execute on function public.is_admin(), public.set_booking_status(uuid, text) to authenticated;
