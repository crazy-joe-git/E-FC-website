import { readdirSync, readFileSync } from 'node:fs';
import { PGlite } from '@electric-sql/pglite';

export const ADMIN = '00000000-0000-0000-0000-000000000001';
export const STRANGER = '00000000-0000-0000-0000-000000000002';

// A stand-in for the parts of Supabase the migration relies on, including its
// default of granting everything in "public" to visitors.
const SUPABASE = `
  create role anon; create role authenticated; create role service_role;
  create schema auth;
  create table auth.users (id uuid primary key, email text);
  create function auth.uid() returns uuid language sql stable as
    $$ select nullif(current_setting('test.uid', true), '')::uuid $$;
  grant usage on schema auth, public to anon, authenticated;
  grant execute on function auth.uid() to anon, authenticated;
  alter default privileges in schema public grant all on tables to anon, authenticated;
  alter default privileges in schema public grant execute on functions to anon, authenticated;
  insert into auth.users values ('${ADMIN}', 'owner@example.com'), ('${STRANGER}', 'stranger@example.com');
  create schema net;
  create table net.calls (url text, body jsonb);
  create function net.http_post(url text, body jsonb) returns bigint language sql as
    $$ insert into net.calls values (url, body); select 1::bigint $$;
  create schema cron;
  create function cron.schedule(name text, at text, command text) returns bigint language sql as $$ select 1::bigint $$;
`;

export async function createDatabase() {
  const db = await PGlite.create();
  await db.exec(SUPABASE);
  for (const file of readdirSync('supabase/migrations').sort()) {
    // pg_net and pg_cron don't exist here; the stand-ins above take their place.
    await db.exec(readFileSync(`supabase/migrations/${file}`, 'utf8').replace(/^create extension .*$/gm, ''));
  }
  return db;
}
