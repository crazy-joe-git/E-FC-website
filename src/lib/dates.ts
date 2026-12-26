import { BOOKING_WINDOW_DAYS, CLOSED_DATES, HALF_DAY_END, SLOTS_BY_WEEKDAY } from '@/config/business';
import { opening } from './holidays';

// South Africa is UTC+2 all year. Dates are plain YYYY-MM-DD strings.
const SAST_OFFSET_MS = 2 * 60 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;

const sast = (now: Date) => new Date(now.getTime() + SAST_OFFSET_MS).toISOString();

export const todaySA = (now = new Date()) => sast(now).slice(0, 10);
export const timeSA = (now = new Date()) => sast(now).slice(11, 16);

const asUtc = (date: string) => new Date(`${date}T00:00:00Z`);

export const addDays = (date: string, days: number) =>
  new Date(asUtc(date).getTime() + days * DAY_MS).toISOString().slice(0, 10);

export const weekday = (date: string) => asUtc(date).getUTCDay();

/** Every slot on a date, before looking at the time now or how full it is. */
export function slotsOn(date: string): string[] {
  const kind = opening(date);
  if (kind === 'closed') return [];
  const slots = SLOTS_BY_WEEKDAY[weekday(date)] ?? [];
  return kind === 'half' ? slots.filter((s) => s.slice(8) <= HALF_DAY_END) : slots;
}

/** Slots that can still be booked on a date, ignoring how full they are. */
export function openSlots(date: string, now = new Date(), closed = CLOSED_DATES): string[] {
  const today = todaySA(now);
  if (date < today || date > addDays(today, BOOKING_WINDOW_DAYS) || closed.includes(date)) return [];
  const slots = slotsOn(date);
  return date === today ? slots.filter((s) => s.slice(0, 5) > timeSA(now)) : slots;
}

export function bookableDates(now = new Date()): string[] {
  const today = todaySA(now);
  return Array.from({ length: BOOKING_WINDOW_DAYS + 1 }, (_, i) => addDays(today, i)).filter(
    (d) => openSlots(d, now).length > 0,
  );
}

const fmt = (date: string, options: Intl.DateTimeFormatOptions) =>
  new Intl.DateTimeFormat('en-ZA', { timeZone: 'UTC', ...options }).format(asUtc(date));

export const dayParts = (date: string) => ({
  weekday: fmt(date, { weekday: 'short' }),
  day: fmt(date, { day: 'numeric' }),
  month: fmt(date, { month: 'short' }),
});

export const formatDate = (date: string) => {
  const p = dayParts(date);
  return `${p.weekday} ${p.day} ${p.month}`;
};
