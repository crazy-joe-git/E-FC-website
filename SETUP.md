# Going live

These steps were completed on 26 December 2026 and the site is live. They are kept here in case the site has to be set up again.

## 1. The database (done)

The Supabase project is called **E-FC website**. It was set up from `supabase/migrations/20261225000000_initial_schema.sql`. Its address and public key are in `.env.production`.

To start again with another project: create it at supabase.com, paste that whole file into **SQL Editor**, press **Run**, then change the two values in `.env.production`. Use the **publishable** key there. **Never** put the `service_role` or secret key in this repository.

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

## Changing prices and hours

The website shows prices from `src/config/business.ts`, but the database decides the final price. Change **both**. For example:

```sql
update public.services set price = 90 where id = 'normal';
update public.booking_settings set bookings_per_slot = 5;
insert into public.closed_dates (day) values ('2027-01-01');
```

## The old site

The old site's database lets anyone read, change and delete its bookings. Save any bookings you need from the old project, then remove those public rules or delete the project.
