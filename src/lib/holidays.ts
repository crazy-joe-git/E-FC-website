import { CLOSED_HOLIDAYS } from '@/config/business';

// South African public holidays with a fixed date, as MM-DD. The database works
// them out the same way (private.opening in the public_holidays migration).
const FIXED = ['01-01', '03-21', '04-27', '05-01', '06-16', '08-09', '09-24', '12-16', '12-25', '12-26'];
const DAY_MS = 24 * 60 * 60 * 1000;

function easterSunday(y: number): number {
  const div = (a: number, b: number) => Math.floor(a / b);
  const a = y % 19, b = div(y, 100), c = y % 100;
  const h = (19 * a + b - div(b, 4) - div(b - div(b + 8, 25) + 1, 3) + 15) % 30;
  const l = (32 + 2 * (b % 4) + 2 * div(c, 4) - h - (c % 4)) % 7;
  const n = h + l - 7 * div(a + 11 * h + 22 * l, 451) + 114;
  return Date.UTC(y, div(n, 31) - 1, (n % 31) + 1);
}

/** closed: nobody can book. half: a public holiday, mornings only. */
export function opening(date: string): 'closed' | 'half' | 'normal' {
  const time = Date.parse(`${date}T00:00:00Z`);
  const monthDay = (t: number) => new Date(t).toISOString().slice(5, 10);
  if (CLOSED_HOLIDAYS.includes(monthDay(time))) return 'closed';
  // A holiday that falls on a Sunday moves to the Monday.
  const moved = new Date(time).getUTCDay() === 1 && FIXED.includes(monthDay(time - DAY_MS));
  const fromEaster = (time - easterSunday(Number(date.slice(0, 4)))) / DAY_MS;
  const easter = fromEaster === -2 || fromEaster === 1; // Good Friday, Family Day
  return FIXED.includes(monthDay(time)) || moved || easter ? 'half' : 'normal';
}
