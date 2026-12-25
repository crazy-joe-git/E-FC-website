import { readFileSync } from 'node:fs';
import { PGlite } from '@electric-sql/pglite';
import { beforeAll, beforeEach, describe, expect, it } from 'vitest';
import {
  BOOKINGS_PER_SLOT, BOOKING_WINDOW_DAYS, CLOSED_DATES, MAX_OPEN_BOOKINGS, MAX_PAIRS, REFERRAL_PERCENT, SERVICES, SLOTS_BY_WEEKDAY,
} from '@/config/business';
import { addDays, todaySA, weekday } from '@/lib/dates';

const ADMIN = '00000000-0000-0000-0000-000000000001';
const STRANGER = '00000000-0000-0000-0000-000000000002';

let db: PGlite;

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

async function as<T>(role: 'anon' | 'authenticated', uid: string, sql: string, params: unknown[] = []) {
  await db.exec(`set test.uid = '${uid}'; set role ${role};`);
  try {
    return (await db.query<T>(sql, params)).rows;
  } finally {
    await db.exec('reset role; reset test.uid;');
  }
}

const nextMonday = () => {
  let d = addDays(todaySA(), 1);
  while (weekday(d) !== 1) d = addDays(d, 1);
  return d;
};

type Result = { reference: string; total: number; discount: number; personalCode: string };
const book = async (over: Record<string, unknown> = {}) => {
  const b = {
    name: 'Thandi M', phone: '0820000001', date: nextMonday(), slot: '09:00 - 10:00', method: 'dropoff', address: '',
    pairs: 1, materials: ['Canvas'], services: ['deep'], notes: '', code: '', ...over,
  };
  const rows = await as<{ r: Result }>(
    'anon', '',
    'select public.create_booking($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11) r',
    [b.name, b.phone, b.date, b.slot, b.method, b.address, b.pairs, b.materials, b.services, b.notes, b.code],
  );
  return rows[0].r;
};
const check = async (code: string, phone: string) =>
  (await as<{ r: string }>('anon', '', 'select public.check_code($1,$2) r', [code, phone]))[0].r;
const setStatus = async (reference: string, status: string, uid = ADMIN) => {
  const { rows } = await db.query<{ id: string }>('select id from public.bookings where reference = $1', [reference]);
  await as('authenticated', uid, 'select public.set_booking_status($1,$2)', [rows[0].id, status]);
};

beforeAll(async () => {
  db = await PGlite.create();
  await db.exec(SUPABASE);
  await db.exec(readFileSync('supabase/migrations/20261225000000_initial_schema.sql', 'utf8'));
  await db.exec(`insert into public.admin_users values ('${ADMIN}')`);
}, 60_000);

beforeEach(async () => {
  await db.exec('truncate public.referral_rewards, public.bookings, public.customers');
});

describe('privacy', () => {
  const TABLES = [
    'bookings', 'customers', 'referral_rewards', 'admin_users', 'services', 'open_slots', 'closed_dates', 'booking_settings',
  ];
  it.each(TABLES)('visitors cannot read, change or delete %s', async (t) => {
    await book();
    await expect(as('anon', '', `select * from public.${t}`)).rejects.toThrow(/permission denied/);
    await expect(as('anon', '', `delete from public.${t}`)).rejects.toThrow(/permission denied/);
    await expect(as('anon', '', `insert into public.${t} default values`)).rejects.toThrow(/permission denied/);
  });
  it('signed-in strangers see nothing and cannot make themselves an admin', async () => {
    await book();
    expect(await as('authenticated', STRANGER, 'select * from public.bookings')).toEqual([]);
    await expect(
      as('authenticated', STRANGER, `insert into public.admin_users values ('${STRANGER}')`),
    ).rejects.toThrow(/permission denied/);
    const b = await book({ phone: '0820000002' });
    await expect(setStatus(b.reference, 'ready', STRANGER)).rejects.toThrow('not_allowed');
  });
  it('visitors cannot call owner or internal functions', async () => {
    await expect(
      as('anon', '', 'select public.set_booking_status(gen_random_uuid(), $1)', ['ready']),
    ).rejects.toThrow(/permission denied/);
    await expect(as('anon', '', `select private.random_code('X', 5)`)).rejects.toThrow(/permission denied/);
  });
  it('the owner can read bookings but not edit them directly', async () => {
    await book();
    expect(await as('authenticated', ADMIN, 'select * from public.bookings')).toHaveLength(1);
    await expect(as('authenticated', ADMIN, 'update public.bookings set total = 0')).rejects.toThrow(/permission denied/);
  });
  it('tracking needs both reference and phone, and leaves out name and address', async () => {
    const b = await book();
    const track = (phone: string) =>
      as<{ r: Record<string, unknown> | null }>('anon', '', 'select public.track_booking($1,$2) r', [b.reference, phone]);
    expect((await track('0820000009'))[0]?.r ?? null).toBeNull();
    const found = (await track('+27 82 000 0001'))[0].r!;
    expect(found.status).toBe('booked');
    expect(found.date).toBe(nextMonday());
    expect(Object.keys(found)).not.toContain('name');
    expect(Object.keys(found)).not.toContain('address');
  });
});

describe('booking rules', () => {
  it('sets the price itself', async () => {
    expect((await book({ services: ['deep', 'fragrance'], pairs: 2 })).total).toBe(300);
    await expect(book({ services: ['free-stuff'] })).rejects.toThrow('invalid_details');
  });
  it('refuses closed times, past dates and dates too far ahead', async () => {
    const monday = nextMonday();
    await expect(book({ date: addDays(monday, 6) })).rejects.toThrow('closed'); // Sunday
    await expect(book({ date: addDays(monday, 5), slot: '15:00 - 16:00' })).rejects.toThrow('closed'); // Saturday
    await expect(book({ date: addDays(monday, -14) })).rejects.toThrow('closed');
    await expect(book({ date: addDays(monday, 28) })).rejects.toThrow('closed');
  });
  it('refuses closed dates', async () => {
    await db.query('insert into public.closed_dates values ($1)', [nextMonday()]);
    try {
      await expect(book()).rejects.toThrow('closed');
    } finally {
      await db.exec('truncate public.closed_dates');
    }
  });
  it('stops at the slot limit and frees the space on cancellation', async () => {
    const first = await book();
    await book({ phone: '0820000002' });
    await book({ phone: '0820000003' });
    await expect(book({ phone: '0820000004' })).rejects.toThrow('slot_full');
    const free = () =>
      as<{ r: string[] }>('anon', '', 'select public.get_availability($1) r', [nextMonday()]).then((r) => r[0].r);
    expect(await free()).not.toContain('09:00 - 10:00');
    await setStatus(first.reference, 'cancelled');
    expect(await free()).toContain('09:00 - 10:00');
  });
  it('limits open bookings per phone', async () => {
    for (const slot of ['09:00 - 10:00', '10:00 - 11:00', '11:00 - 12:00']) await book({ slot });
    await expect(book({ slot: '13:00 - 14:00' })).rejects.toThrow('too_many');
  });
  it.each([{ phone: '123' }, { name: ' ' }, { pairs: 0 }, { pairs: 11 }, { method: 'pickup', address: '' }, { materials: [] }])(
    'refuses %o', async (over) => {
      await expect(book(over)).rejects.toThrow('invalid_details');
    },
  );
});

describe('referrals', () => {
  it('rewards the referrer once, only after collection', async () => {
    const { personalCode: code } = await book();
    await expect(book({ code })).rejects.toThrow('bad_code');
    const friend = await book({ phone: '0820000002', code: code.toLowerCase() });
    expect(friend).toMatchObject({ discount: 18, total: 102 });
    expect(await check(code, '0820000002')).toBe('invalid');
    expect(await check(code, '0820000001')).toBe('invalid');

    await setStatus(friend.reference, 'collected');
    expect(await check(code, '0820000001')).toBe('reward');
    await setStatus(friend.reference, 'ready'); // undo a mis-tap
    expect(await check(code, '0820000001')).toBe('invalid');
    await setStatus(friend.reference, 'collected');

    const spent = await book({ code, slot: '10:00 - 11:00' });
    expect(spent.discount).toBe(18);
    await expect(book({ code, slot: '11:00 - 12:00' })).rejects.toThrow('bad_code');
    await setStatus(spent.reference, 'cancelled');
    expect(await check(code, '0820000001')).toBe('reward');
  });
});

it('starts with the same prices, slots and limits as the website', async () => {
  const services = (await db.query('select id, name, price, per_pair from public.services order by id')).rows;
  expect(services).toEqual(
    SERVICES.map((s) => ({ id: s.id as string, name: s.name, price: s.price, per_pair: s.perPair }))
      .sort((a, b) => a.id.localeCompare(b.id)),
  );
  const slots = (await db.query<{ weekday: number; slot: string }>(
    'select weekday, slot from public.open_slots order by weekday, slot')).rows;
  expect(slots).toEqual(
    Object.entries(SLOTS_BY_WEEKDAY).flatMap(([d, list]) => list.map((slot) => ({ weekday: Number(d), slot }))),
  );
  expect((await db.query('select day from public.closed_dates')).rows).toHaveLength(CLOSED_DATES.length);
  expect((await db.query('select * from public.booking_settings')).rows[0]).toMatchObject({
    bookings_per_slot: BOOKINGS_PER_SLOT, booking_window_days: BOOKING_WINDOW_DAYS, max_pairs: MAX_PAIRS,
    max_open_bookings: MAX_OPEN_BOOKINGS, referral_percent: REFERRAL_PERCENT,
  });
});
