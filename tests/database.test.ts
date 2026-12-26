import type { PGlite } from '@electric-sql/pglite';
import { beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { addDays, todaySA, weekday } from '@/lib/dates';
import { opening } from '@/lib/holidays';
import { ADMIN, createDatabase, STRANGER } from './create-database';

let db: PGlite;

async function as<T>(role: 'anon' | 'authenticated' | 'service_role', uid: string, sql: string, params: unknown[] = []) {
  await db.exec(`set test.uid = '${uid}'; set role ${role};`);
  try {
    return (await db.query<T>(sql, params)).rows;
  } finally {
    await db.exec('reset role; reset test.uid;');
  }
}

/** The next Monday that isn't a public holiday, so these tests pass all year. */
const nextMonday = () => {
  let d = addDays(todaySA(), 1);
  while (weekday(d) !== 1 || opening(d) !== 'normal') d = addDays(d, 1);
  return d;
};

type Result = { reference: string; total: number; discount: number; personalCode: string };
const book = async (over: Record<string, unknown> = {}) => {
  const b = {
    name: 'Thandi M', phone: '0820000001', date: nextMonday(), slot: '09:00 - 10:00', method: 'dropoff', address: '',
    items: { deep: 1 }, notes: '', code: '', ...over,
  };
  const rows = await as<{ r: Result }>(
    'anon', '',
    `select public.create_booking(p_name => $1, p_phone => $2, p_date => $3, p_slot => $4, p_method => $5, p_address => $6,
      p_items => $7::jsonb, p_notes => $8, p_code => $9) r`,
    [b.name, b.phone, b.date, b.slot, b.method, b.address, JSON.stringify(b.items), b.notes, b.code],
  );
  return rows[0].r;
};
const check = async (code: string, phone: string) =>
  (await as<{ r: string }>('anon', '', 'select public.check_code($1,$2) r', [code, phone]))[0].r;
const setStatus = async (reference: string, status: string, uid = ADMIN) => {
  const { rows } = await db.query<{ id: string }>('select id from public.bookings where reference = $1', [reference]);
  await as('authenticated', uid, 'select public.set_booking_status($1,$2)', [rows[0].id, status]);
};

const remove = async (reference: string, uid = ADMIN) => {
  const { rows } = await db.query<{ id: string }>('select id from public.bookings where reference = $1', [reference]);
  await as('authenticated', uid, 'select public.delete_booking($1)', [rows[0].id]);
};
const count = async (table: string) => (await db.query<{ n: number }>(`select count(*)::int n from ${table}`)).rows[0].n;

beforeAll(async () => {
  db = await createDatabase();
  await db.exec(`insert into public.admin_users values ('${ADMIN}')`);
}, 60_000);

beforeEach(async () => {
  await db.exec('truncate private.booking_alerts, public.referral_rewards, public.bookings, public.customers');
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
    expect((await book({ items: { deep: 2, normal: 1 } })).total).toBe(320);
    const { rows } = await db.query('select items, services from public.bookings');
    expect(rows).toEqual([{ items: { deep: 2, normal: 1 }, services: ['deep', 'normal'] }]);
  });
  it('still accepts a booking from the earlier page', async () => {
    const rows = await as<{ r: Result }>('anon', '',
      "select public.create_booking('Thandi','0820000001',$1,'09:00 - 10:00','dropoff','',2,array['Canvas'],array['deep','fragrance'],'','') r",
      [nextMonday()]);
    expect(rows[0].r.total).toBe(300);
    expect((await db.query('select items from public.bookings')).rows).toEqual([{ items: { deep: 2, fragrance: 1 } }]);
  });
  it('refuses closed times, past dates and dates too far ahead', async () => {
    const monday = nextMonday();
    await expect(book({ date: addDays(monday, 6) })).rejects.toThrow('closed'); // Sunday
    await expect(book({ date: addDays(monday, 5), slot: '15:00 - 16:00' })).rejects.toThrow('closed'); // Saturday
    await expect(book({ date: addDays(todaySA(), -1) })).rejects.toThrow('closed');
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
  it.each([{ phone: '123' }, { name: ' ' }, { items: {} }, { items: null }, { items: [] }, { items: 'deep' }, { items: { deep: 0 } }, { items: { deep: -1 } },
    { items: { deep: 11 } }, { items: { deep: 1.5 } }, { items: { deep: null } }, { items: { deep: 1, 'free-stuff': 1 } },
    { method: 'pickup', address: '' }])(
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

describe('deleting an order', () => {
  it('is for the owner only', async () => {
    const { reference } = await book();
    await expect(remove(reference, STRANGER)).rejects.toThrow('not_allowed');
    await expect(as('anon', '', 'select public.delete_booking(gen_random_uuid())')).rejects.toThrow(/permission denied/);
    expect(await count('public.bookings')).toBe(1);
  });
  it('leaves nothing behind and frees the slot', async () => {
    const first = await book();
    for (const n of [2, 3]) await book({ phone: `082000000${n}` });
    await expect(book({ phone: '0820000004' })).rejects.toThrow('slot_full');
    await remove(first.reference);
    expect(await count('public.customers')).toBe(2);
    expect(await count('private.booking_alerts')).toBe(2);
    await book({ phone: '0820000004' });
  });
  it('keeps referral rewards right', async () => {
    const { personalCode: code, reference: own } = await book();
    const friend = await book({ phone: '0820000002', code });
    await setStatus(friend.reference, 'collected');
    await remove(own); // the number stays, because a reward belongs to it
    expect(await check(code, '0820000001')).toBe('reward');

    const spent = await book({ code, slot: '10:00 - 11:00' });
    await remove(spent.reference); // the clean never happened, so the reward comes back
    expect(await check(code, '0820000001')).toBe('reward');

    const used = await book({ code, slot: '10:00 - 11:00' });
    await setStatus(used.reference, 'collected');
    await remove(used.reference); // the clean did happen, so it doesn't
    expect(await count('public.referral_rewards')).toBe(0);

    await remove(friend.reference);
    expect(await count('public.bookings')).toBe(0);
  });
  it('takes back the reward a deleted test order earned', async () => {
    const { personalCode: code } = await book();
    const friend = await book({ phone: '0820000002', code });
    await setStatus(friend.reference, 'collected');
    await remove(friend.reference);
    expect(await check(code, '0820000001')).toBe('invalid');
  });
});

describe('public holidays', () => {
  it('agrees with the website on every day for 15 years', async () => {
    const { rows } = await db.query<{ d: string; kind: string }>(
      "select to_char(d, 'YYYY-MM-DD') d, private.opening(d::date) kind from generate_series('2026-01-01'::date, '2040-12-31', '1 day') d");
    expect(rows).toHaveLength(5479);
    expect(rows.filter((r) => r.kind !== opening(r.d))).toEqual([]);
  });
  it('is closed on Christmas and New Year, and mornings only on other holidays', async () => {
    const slots = async (d: string) =>
      (await db.query<{ s: string }>('select s from private.slots_on($1) s order by s', [d])).rows.map((r) => r.s);
    expect(await slots('2026-12-25')).toEqual([]);
    expect(await slots('2027-01-01')).toEqual([]);
    expect(await slots('2027-03-26')).toEqual(['09:00 - 10:00', '10:00 - 11:00', '11:00 - 12:00']);
    expect(await slots('2027-03-30')).toHaveLength(6);
  });
});

describe('booking alerts', () => {
  const claim = async (token: string) =>
    (await as<{ r: Record<string, unknown> | null }>('service_role', '', 'select public.claim_booking_alert($1) r', [token]))[0].r;
  const lastToken = async () =>
    (await db.query<{ token: string }>('select token from private.booking_alerts')).rows[0].token;

  it('tells the owner, once, about a new booking', async () => {
    await db.exec('truncate net.calls');
    const b = await book();
    const token = await lastToken();
    expect((await db.query('select body from net.calls')).rows).toEqual([{ body: { token } }]);
    expect(await claim(token)).toMatchObject({ to: ['owner@example.com'], reference: b.reference, total: 120, order: ['1 x Deep Cleaning'] });
    expect(await claim(token)).toBeNull(); // already being sent
    await as('service_role', '', 'select public.finish_booking_alert($1)', [token]);
    await db.exec("update private.booking_alerts set claimed_at = now() - interval '1 hour', created_at = now() - interval '1 hour'");
    expect(await claim(token)).toBeNull(); // already sent
    await db.exec('truncate net.calls; select private.retry_booking_alerts()');
    expect((await db.query('select * from net.calls')).rows).toEqual([]);
  });
  it('tries again when an email was not sent', async () => {
    await book();
    await db.exec("update private.booking_alerts set created_at = now() - interval '1 hour'; truncate net.calls; select private.retry_booking_alerts()");
    expect((await db.query('select * from net.calls')).rows).toHaveLength(1);
  });
  it('never blocks a booking when alerts are broken', async () => {
    await db.exec('alter table private.booking_alerts rename to hidden');
    try {
      expect((await book()).reference).toMatch(/^EFC-/);
    } finally {
      await db.exec('alter table private.hidden rename to booking_alerts');
    }
  });
  it.each(['anon', 'authenticated'] as const)('%s cannot use the alert functions', async (role) => {
    await book();
    const token = await lastToken();
    await expect(as(role, STRANGER, 'select public.claim_booking_alert($1)', [token])).rejects.toThrow(/permission denied/);
    await expect(as(role, STRANGER, 'select public.finish_booking_alert($1)', [token])).rejects.toThrow(/permission denied/);
    await expect(as(role, STRANGER, 'select * from private.booking_alerts')).rejects.toThrow(/permission denied/);
  });
});
