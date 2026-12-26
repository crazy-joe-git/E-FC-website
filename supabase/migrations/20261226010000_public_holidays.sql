-- Public holidays: closed on Christmas Day and New Year's Day, mornings only on
-- the rest. Worked out by rule, so nobody has to add dates each year.
-- Keep in step with src/lib/holidays.ts.

create function private.easter_sunday(y integer) returns date
language plpgsql immutable set search_path = '' as $$
declare
  a integer := y % 19; b integer := y / 100; c integer := y % 100;
  h integer := (19 * a + b - b / 4 - (b - (b + 8) / 25 + 1) / 3 + 15) % 30;
  l integer := (32 + 2 * (b % 4) + 2 * (c / 4) - h - c % 4) % 7;
  m integer := (a + 11 * h + 22 * l) / 451;
  n integer := h + l - 7 * m + 114;
begin
  return make_date(y, n / 31, n % 31 + 1);
end $$;

create function private.opening(p_date date) returns text
language sql immutable set search_path = '' as $$
  with h(days) as (select array[
    '01-01', '03-21', '04-27', '05-01', '06-16', '08-09', '09-24', '12-16', '12-25', '12-26'])
  select case
    when to_char(p_date, 'MM-DD') in ('12-25', '01-01') then 'closed'
    when to_char(p_date, 'MM-DD') = any (h.days)
      -- A holiday that falls on a Sunday moves to the Monday.
      or (extract(dow from p_date) = 1 and to_char(p_date - 1, 'MM-DD') = any (h.days))
      -- Good Friday and Family Day.
      or p_date - private.easter_sunday(extract(year from p_date)::integer) in (-2, 1)
    then 'half'
    else 'normal'
  end
  from h
$$;

create function private.slots_on(p_date date) returns setof text
language sql stable set search_path = '' as $$
  select o.slot
  from public.open_slots o
  where o.weekday = extract(dow from p_date)
    and not exists (select 1 from public.closed_dates c where c.day = p_date)
    and case private.opening(p_date)
      when 'closed' then false
      when 'half' then substr(o.slot, 9, 5)::time <= '12:00'
      else true
    end
$$;

create or replace function private.free_slots(p_date date) returns setof text
language sql stable set search_path = '' as $$
  select s
  from private.slots_on(p_date) s
  cross join public.booking_settings cfg
  cross join (select now() at time zone 'Africa/Johannesburg' as ts) n
  where p_date between n.ts::date and n.ts::date + cfg.booking_window_days
    and (p_date > n.ts::date or substr(s, 1, 5)::time > n.ts::time)
  order by s
$$;

revoke execute on all functions in schema private from public, anon, authenticated;
