# Going live

These steps were completed on 26 December 2026 and the site is live. They are kept here in case the site has to be set up again.

## 1. The database (done)

The Supabase project is called **E-FC website**. It was set up from the files in `supabase/migrations`, in order. Its address and public key are in `.env.production`.

To start again with another project: create it at supabase.com, paste each file into **SQL Editor** in order and press **Run**, then change the two values in `.env.production` and the project address in the `booking_alerts` migration. Use the **publishable** key there. **Never** put the `service_role` or secret key in this repository.

## 2. Create the owner's login

1. In **Authentication**, turn off new user sign-ups.
2. Under **Authentication > Users**, add a user with Eman's email and a strong password.
3. Copy that user's **UID**. In **SQL Editor**, run this with the UID in place of the example:

   ```sql
   insert into public.admin_users (user_id) values ('PASTE-THE-UID-HERE');
   ```

## 3. Switch the website to live

In `.github/workflows/deploy.yml`, change `SITE_MODE: test` to `SITE_MODE: live` and commit. Change it back to `test` to return to practice mode.

## 4. Check it

1. The yellow test banner is gone.
2. Make a booking, then find it at `/admin/` after signing in.
3. Open `/admin/` in a private window: it must ask for a password.
4. Track the booking with its reference and phone number, then cancel it.

## Email alerts for new bookings

Each new booking emails every owner login. The database calls the `booking-alert` function (`supabase/functions/booking-alert`), which sends the email through resend.com.

It needs one secret, `RESEND_API_KEY`, saved in Supabase under **Edge Functions > Secrets**, never in this repository. Until a web address is verified with Resend, it only delivers to the email address the Resend account was opened with, so that must match the owner login.

Unsent alerts are retried every 10 minutes for three days. If emails stop, open **Edge Functions > booking-alert > Logs** in Supabase.

## Changing prices and hours

The website shows prices from `src/config/business.ts`, but the database decides the final price. Change **both**. For example:

```sql
update public.services set price = 90 where id = 'normal';
update public.booking_settings set bookings_per_slot = 5;
insert into public.closed_dates (day) values ('2027-02-15');
-- time slots: 0 = Sunday, 1 = Monday, up to 6 = Saturday
delete from public.open_slots where weekday = 6 and slot = '14:00 - 15:00';
insert into public.open_slots (weekday, slot) values (6, '15:00 - 16:00');
```

Public holidays need no dates: Christmas Day and New Year's Day are closed, and the others are open until 12:00. The rule is in `src/lib/holidays.ts` and, for the database, in the `public_holidays` migration.

## Moving to another host and web address

GitHub Pages is not meant for running an online business, so the site should move to a host that allows it. The bookings stay in Supabase.

- The site is plain files: `npm run build` puts them in `dist`. It needs `VITE_SITE_URL` set to the new address. The other two values are in `.env.production`.
- Change `DASHBOARD` in `supabase/functions/booking-alert/index.ts` to the new address and deploy the function again. Keep `verify_jwt` off, because it checks its own one-time token.
- Once the domain is verified with Resend, change the `from` address in the same file.
- Make a test booking on the new address, check the email and tracking, then delete it on the dashboard.

## The old site

The old site's database lets anyone read, change and delete its bookings. Save any bookings you need from the old project, then remove those public rules or delete the project.
