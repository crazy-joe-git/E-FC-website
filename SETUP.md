# Going live

The site runs in test mode until these steps are done. Do them in order.

## 1. Create a new database

1. Sign in at supabase.com and create a **new** project. Don't reuse the old site's project: its `bookings` table is set up differently.
2. Open **SQL Editor**, paste everything from `supabase/migrations/20261225000000_initial_schema.sql`, and press **Run**. It should finish without errors.

## 2. Create the owner's login

1. In **Authentication**, turn off new user sign-ups.
2. Under **Authentication > Users**, add a user with Eman's email and a strong password.
3. Copy that user's **UID**. In **SQL Editor**, run this with the UID in place of the example:

   ```sql
   insert into public.admin_users (user_id) values ('PASTE-THE-UID-HERE');
   ```

## 3. Connect the website

In the GitHub repository, open **Settings > Secrets and variables > Actions > Variables** and add:

| Name | Value |
|---|---|
| `VITE_SUPABASE_URL` | Project URL from Supabase |
| `VITE_SUPABASE_ANON_KEY` | The **anon / publishable** key from Supabase |
| `LIVE` | `true` |

The anon key is meant to be public. **Never** put the `service_role` or secret key here.

Then open **Actions > Check and publish > Run workflow**.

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

The old site's database lets anyone read, change and delete its bookings. Once this site is live, save any bookings you need from the old project, then remove those public rules or delete the project.
