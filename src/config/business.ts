/**
 * Everything about the business that is likely to change lives here.
 *
 * Once the database is connected it checks prices, slots and limits itself,
 * so change them in the database too (see "Changing prices and hours" in SETUP.md).
 */

export type ServiceId =
  | 'normal' | 'deep' | 'unyellowing' | 'suede' | 'whiten' | 'protector' | 'fragrance';

export type Service = {
  id: ServiceId;
  name: string;
  /** Price for one: one pair of shoes, or one car fragrance. */
  price: number;
  blurb: string;
  /** A square picture in public/services, like 'deep.webp'. Without one, an icon shows. */
  photo?: string;
};

/** The catalogue, in the order customers see it. */
export const SERVICE_GROUPS: { title: string; services: Service[] }[] = [
  {
    title: 'Sneaker Cleaning',
    services: [
      { id: 'deep', name: 'Deep Cleaning', price: 120, photo: 'deep.webp', blurb: 'Our top-to-bottom restoration, for pairs with heavy grime.' },
      { id: 'normal', name: 'Normal Cleaning', price: 80, photo: 'normal.webp', blurb: 'Routine maintenance, for pairs that just need freshening up.' },
    ],
  },
  {
    title: 'Sneaker Care Enhancements',
    services: [
      { id: 'protector', name: 'Sneaker Protector Care', price: 30, photo: 'protector.webp', blurb: 'A repellent coating against future dirt.' },
      { id: 'suede', name: 'Suede Restoration', price: 30, blurb: 'Gentle, specialised care for suede uppers.' },
      { id: 'unyellowing', name: 'Unyellowing Soles', price: 60, blurb: 'Takes yellowed soles back towards white.' },
      { id: 'whiten', name: 'Whitening / Darkening', price: 30, blurb: 'Restores white and dark finishes.' },
    ],
  },
  {
    title: 'Extras',
    services: [{ id: 'fragrance', name: 'Car Fragrance', price: 60, blurb: 'An add-on for your ride.' }],
  },
];

export const SERVICES: Service[] = SERVICE_GROUPS.flatMap((g) => g.services);

export const MATERIALS = ['Canvas', 'Leather', 'Suede', 'Mesh', 'Not sure'] as const;

/** Percentage off for a friend's first booking, and for the referrer's reward. */
export const REFERRAL_PERCENT = 15;

/** PLACEHOLDER: how many bookings fit in one time slot. */
export const BOOKINGS_PER_SLOT = 3;
/** Most of any one service in a single order. */
export const MAX_QUANTITY = 10;
/** How many days ahead people can book. */
export const BOOKING_WINDOW_DAYS = 21;
/** Most unfinished bookings one phone number can hold at once. */
export const MAX_OPEN_BOOKINGS = 3;

const MORNING = ['09:00 - 10:00', '10:00 - 11:00', '11:00 - 12:00'];
const WEEKDAY = [...MORNING, '13:00 - 14:00', '14:00 - 15:00', '15:00 - 16:00'];
const SATURDAY = [...MORNING, '13:00 - 14:00', '14:00 - 15:00'];

/** Slots by day of the week, 0 = Sunday. An empty list means closed. */
export const SLOTS_BY_WEEKDAY: Record<number, string[]> = {
  0: [], 1: WEEKDAY, 2: WEEKDAY, 3: WEEKDAY, 4: WEEKDAY, 5: WEEKDAY, 6: SATURDAY,
};

/**
 * Public holidays are worked out automatically (src/lib/holidays.ts): closed on these
 * two, and mornings only on the rest. Month-day: Christmas Day and New Year's Day.
 */
export const CLOSED_HOLIDAYS = ['12-25', '01-01'];
/** On other public holidays, only slots that finish by this time can be booked. */
export const HALF_DAY_END = '12:00';

/** Extra days off, such as leave, like '2027-02-15'. Nobody can book on these. */
export const CLOSED_DATES: string[] = [];

export const HOURS = [
  { day: 'Monday to Friday', time: '09:00 to 17:00' },
  { day: 'Saturday', time: '09:00 to 15:00' },
  { day: 'Sunday', time: 'Closed (WhatsApp only)' },
  { day: 'Public holidays', time: '09:00 to 12:00' },
  { day: "Christmas Day and New Year's Day", time: 'Closed' },
];

/** PLACEHOLDER: replace with real areas and fee. */
export const PICKUP_NOTE = 'We confirm the area and the pickup fee with you on WhatsApp. The fee is not in this total.';
/** PLACEHOLDER: replace with a real turnaround time. */
export const TURNAROUND = 'We confirm the finish date when you book, because it depends on the shoe and the service.';

export const BUSINESS = {
  name: "Eman's Footwear Cleaning",
  shortName: 'E-FC',
  slogan: 'Where Dirt Ends, Drip Begins',
  phoneDisplay: '078 524 8842',
  phoneIntl: '27785248842',
  street: '176 Dr Pixley Ka Seme Street',
  city: 'Durban',
  address: '176 Dr Pixley Ka Seme Street (West Street), Durban',
  tiktokHandle: 'e_mansfootwearcleaning',
  tiktokUrl: 'https://www.tiktok.com/@e_mansfootwearcleaning',
};

export const MAP_URL = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
  `${BUSINESS.street}, ${BUSINESS.city}, South Africa`,
)}`;
