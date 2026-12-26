import { expect, it } from 'vitest';
import {
  BOOKINGS_PER_SLOT, BOOKING_WINDOW_DAYS, CLOSED_DATES, MAX_OPEN_BOOKINGS, MAX_PAIRS, REFERRAL_PERCENT, SERVICES, SLOTS_BY_WEEKDAY,
} from '@/config/business';
import { createDatabase } from './create-database';

// A reminder, not a blocker: editing src/config/business.ts must never stop the site publishing.
it('starts with the same prices, slots and limits as the website', async () => {
  const db = await createDatabase();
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
}, 60_000);
