-- Emails the owner about every new booking.
--
-- A new booking gets a private one-time token. The database passes that token to
-- the "booking-alert" function, which swaps it for the booking's details and
-- sends the email. Without a valid token the function can do nothing.
-- Anything not yet sent is tried again every 10 minutes for three days.

create extension if not exists pg_net;
create extension if not exists pg_cron;

create table private.booking_alerts (
  booking_id uuid primary key references public.bookings (id) on delete cascade,
  token uuid not null unique default gen_random_uuid(),
  created_at timestamptz not null default now(),
  claimed_at timestamptz,
  sent_at timestamptz
);

create function private.call_booking_alert(p_token uuid) returns void
language sql volatile set search_path = '' as $$
  select net.http_post(
    url := 'https://obrwsxuaxegizgwnvouy.supabase.co/functions/v1/booking-alert',
    body := jsonb_build_object('token', p_token)
  );
$$;

create function private.on_new_booking() returns trigger
language plpgsql security definer set search_path = '' as $$
declare v_token uuid;
begin
  -- An email problem must never stop a customer from booking.
  begin
    insert into private.booking_alerts (booking_id) values (new.id) returning token into v_token;
    begin
      perform private.call_booking_alert(v_token);
    exception when others then
      raise warning 'booking alert will be retried: %', sqlerrm;
    end;
  exception when others then
    raise warning 'booking alert not created: %', sqlerrm;
  end;
  return null;
end $$;

create trigger booking_alert after insert on public.bookings
  for each row execute function private.on_new_booking();

create function private.retry_booking_alerts() returns void
language sql volatile set search_path = '' as $$
  select private.call_booking_alert(token)
  from private.booking_alerts
  where sent_at is null
    and created_at between now() - interval '3 days' and now() - interval '2 minutes'
  order by created_at
  limit 20;
$$;

-- For the booking-alert function only.
create function public.claim_booking_alert(p_token uuid) returns jsonb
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
      'pairs', b.pairs, 'materials', b.materials, 'notes', b.notes,
      'services', (select jsonb_agg(s.name order by s.name) from public.services s where s.id = any (b.services)),
      'discount', b.discount, 'total', b.total
    )
    from public.bookings b where b.id = v_id
  );
end $$;

create function public.finish_booking_alert(p_token uuid) returns void
language sql volatile security definer set search_path = '' as $$
  update private.booking_alerts set sent_at = now() where token = p_token;
$$;

revoke all on private.booking_alerts from public, anon, authenticated;
revoke execute on all functions in schema private from public, anon, authenticated;
revoke execute on function public.claim_booking_alert(uuid), public.finish_booking_alert(uuid)
  from public, anon, authenticated;
grant execute on function public.claim_booking_alert(uuid), public.finish_booking_alert(uuid) to service_role;

select cron.schedule('retry-booking-alerts', '*/10 * * * *', 'select private.retry_booking_alerts()');
