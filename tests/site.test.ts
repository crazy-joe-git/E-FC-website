import { beforeEach, describe, expect, it, vi } from 'vitest';
import { bookableDates, openSlots, slotsOn, todaySA } from '@/lib/dates';
import { opening } from '@/lib/holidays';
import { normalizePhone } from '@/lib/phone';
import { itemsText, quote } from '@/lib/pricing';
import { createDemoApi } from '@/lib/api/demo';
import type { Api, BookingInput } from '@/lib/api/types';

// Fixed values, so changing real prices or hours never breaks these tests.
vi.mock('@/config/business', async (original) => {
  const slots = ['09:00 - 10:00', '10:00 - 11:00', '11:00 - 12:00', '13:00 - 14:00', '14:00 - 15:00', '15:00 - 16:00'];
  const service = (id: string, price: number) => ({ id, name: id, price, blurb: '' });
  return {
    ...(await original<typeof import('@/config/business')>()),
    SERVICES: [service('deep', 120), service('normal', 80), service('suede', 30), service('fragrance', 60)],
    MATERIALS: ['Canvas'],
    REFERRAL_PERCENT: 15, BOOKINGS_PER_SLOT: 3, MAX_QUANTITY: 10, BOOKING_WINDOW_DAYS: 21, MAX_OPEN_BOOKINGS: 3,
    CLOSED_DATES: [], CLOSED_HOLIDAYS: ['12-25', '01-01'], HALF_DAY_END: '12:00',
    SLOTS_BY_WEEKDAY: { 0: [], 1: slots, 2: slots, 3: slots, 4: slots, 5: slots, 6: slots.slice(0, 5) },
  };
});

// Friday 2027-01-08, 10:30 in Durban.
const NOW = new Date('2027-01-08T08:30:00Z');
const MONDAY = '2027-01-11';

const input = (over: Partial<BookingInput> = {}): BookingInput => ({
  name: 'Thandi M', phone: '0820000001', date: MONDAY, slot: '09:00 - 10:00', method: 'dropoff',
  address: '', items: { deep: 1 }, materials: ['Canvas'], notes: '', code: '', ...over,
});

describe('pricing', () => {
  it('prices each service by its own quantity', () => {
    expect(quote({ deep: 2, normal: 1 }, false).total).toBe(320);
    expect(itemsText({ normal: 1, deep: 2 })).toBe('2 x deep, 1 x normal');
  });
  it('takes 15% off and rounds to whole rands', () => {
    expect(quote({ suede: 1 }, true)).toMatchObject({ subtotal: 30, discount: 5, total: 25 });
    expect(quote({ deep: 1 }, true).total).toBe(102);
  });
});

describe('dates', () => {
  it('uses the South African date just after midnight', () => {
    expect(todaySA(new Date('2027-01-07T22:30:00Z'))).toBe('2027-01-08');
  });
  it('is closed on Sunday and shuts at 15:00 on Saturday', () => {
    expect(openSlots('2027-01-10', NOW)).toEqual([]);
    expect(openSlots('2027-01-09', NOW)).not.toContain('15:00 - 16:00');
    expect(openSlots(MONDAY, NOW)).toContain('15:00 - 16:00');
  });
  it('offers nothing on a closed date', () => {
    expect(openSlots(MONDAY, NOW, [MONDAY])).toEqual([]);
  });
  it('knows the 2027 public holidays', () => {
    const days = Array.from({ length: 365 }, (_, i) => new Date(Date.UTC(2027, 0, 1 + i)).toISOString().slice(0, 10));
    expect(days.filter((d) => opening(d) === 'closed')).toEqual(['2027-01-01', '2027-12-25']);
    expect(days.filter((d) => opening(d) === 'half')).toEqual([
      '2027-03-21', '2027-03-22', '2027-03-26', '2027-03-29', '2027-04-27', '2027-05-01', '2027-06-16',
      '2027-08-09', '2027-09-24', '2027-12-16', '2027-12-26', '2027-12-27',
    ]);
    expect(slotsOn('2027-01-01')).toEqual([]);
    expect(slotsOn('2027-03-26')).toEqual(['09:00 - 10:00', '10:00 - 11:00', '11:00 - 12:00']);
    expect(slotsOn('2027-03-21')).toEqual([]); // a Sunday
  });
  it('hides times that have started today', () => {
    expect(openSlots('2027-01-08', NOW)[0]).toBe('11:00 - 12:00');
    expect(bookableDates(NOW)[0]).toBe('2027-01-08');
  });
});

it('normalises South African numbers', () => {
  expect(normalizePhone('+27 78 524 8842')).toBe('0785248842');
  expect(normalizePhone('078 524 8842')).toBe('0785248842');
  expect(normalizePhone('12345')).toBeNull();
});

describe('test mode bookings', () => {
  let api: Api;
  beforeEach(() => {
    const store = new Map<string, string>();
    api = createDemoApi(
      { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => void store.set(k, v) },
      () => NOW,
    );
  });
  const idOf = async (reference: string) => (await api.listBookings()).find((b) => b.reference === reference)!.id;

  it('refuses closed days and full slots', async () => {
    await expect(api.createBooking(input({ date: '2027-01-10' }))).rejects.toThrow('closed');
    for (const n of [1, 2, 3]) await api.createBooking(input({ phone: `082000000${n}` }));
    await expect(api.createBooking(input({ phone: '0820000004' }))).rejects.toThrow('slot_full');
    expect(await api.getAvailability(MONDAY)).not.toContain('09:00 - 10:00');
  });

  it('earns a referral reward on collection and spends it once', async () => {
    const mine = await api.createBooking(input());
    const code = mine.personalCode;
    await expect(api.createBooking(input({ code }))).rejects.toThrow('bad_code');

    const friend = await api.createBooking(input({ phone: '0820000002', code: code.toLowerCase() }));
    expect(friend.total).toBe(102);
    expect(await api.checkCode(code, '0820000002')).toBe('invalid');
    expect(await api.checkCode(code, '0820000001')).toBe('invalid');

    await api.setStatus(await idOf(friend.reference), 'collected');
    expect(await api.checkCode(code, '0820000001')).toBe('reward');
    const spent = await api.createBooking(input({ code, slot: '10:00 - 11:00' }));
    expect(spent.discount).toBe(18);
    expect(await api.checkCode(code, '0820000001')).toBe('invalid');

    await api.setStatus(await idOf(spent.reference), 'cancelled');
    expect((await api.track(mine.reference, '0820000001'))?.rewards).toBe(1);
  });

  it('only tracks when reference and phone match', async () => {
    const b = await api.createBooking(input());
    expect(await api.track(b.reference, '0820000009')).toBeNull();
    expect((await api.track(b.reference.toLowerCase(), '+27820000001'))?.status).toBe('booked');
  });
});
