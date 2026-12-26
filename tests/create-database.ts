import { readFileSync } from 'node:fs';
import { PGlite } from '@electric-sql/pglite';

export const ADMIN = '00000000-0000-0000-0000-000000000001';
export const STRANGER = '00000000-0000-0000-0000-000000000002';

// A stand-in for the parts of Supabase the migration relies on, including its
// default of granting everything in "public" to visitors.
const SUPABASE = `
  create role anon; create role authenticated;
  create schema auth;
  create table auth.users (id uuid primary key);
  create function auth.uid() returns uuid language sql stable as
    $$ select nullif(current_setting('test.uid', true), '')::uuid $$;
  grant usage on schema auth, public to anon, authenticated;
  grant execute on function auth.uid() to anon, authenticated;
  alter default privileges in schema public grant all on tables to anon, authenticated;
  alter default privileges in schema public grant execute on functions to anon, authenticated;
  insert into auth.users values ('${ADMIN}'), ('${STRANGER}');
`;

export async function createDatabase() {
  const db = await PGlite.create();
  await db.exec(SUPABASE);
  await db.exec(readFileSync('supabase/migrations/20261225000000_initial_schema.sql', 'utf8'));
  return db;
}
