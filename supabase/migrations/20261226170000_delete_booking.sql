-- Lets the owner remove an order for good, such as a test. A real customer who
-- changes their mind should be cancelled instead, which keeps the record.

create function public.delete_booking(p_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare b public.bookings;
begin
  if not public.is_admin() then raise exception 'not_allowed'; end if;

  perform pg_advisory_xact_lock(hashtext('efc.create_booking'));
  select * into b from public.bookings where id = p_id for update;
  if not found then return; end if; -- already deleted

  -- A reward this order earned goes with it. A reward spent on it goes back to
  -- the customer, unless they already had the discounted clean.
  delete from public.referral_rewards
  where earned_by = b.id or (used_by = b.id and b.status = 'collected');
  update public.referral_rewards set used_by = null where used_by = b.id;

  delete from public.bookings where id = b.id;

  -- Forget the phone number too, once nothing else needs it.
  delete from public.customers c
  where c.phone = b.phone
    and not exists (select 1 from public.bookings x where x.phone = c.phone or x.referred_by = c.phone)
    and not exists (select 1 from public.referral_rewards r where r.owner_phone = c.phone);
end $$;

revoke execute on function public.delete_booking(uuid) from public, anon, authenticated;
grant execute on function public.delete_booking(uuid) to authenticated;
