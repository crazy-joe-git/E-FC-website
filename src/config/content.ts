import { BUSINESS, HOURS, REFERRAL_PERCENT, TURNAROUND } from './business';

/** Real customer reviews only. The section stays hidden while this list is empty. */
export type Review = { name: string; text: string; service?: string };
export const REVIEWS: Review[] = [];

/**
 * Real before/after photos of the same pair. Put the images in public/photos/
 * and list them here. The section stays hidden while this list is empty.
 * Example: { before: 'photos/af1-before.jpg', after: 'photos/af1-after.jpg', caption: 'Deep clean on a white leather pair' }
 */
export type PhotoPair = { before: string; after: string; caption: string };
export const BEFORE_AFTER: PhotoPair[] = [];

export const FAQ = [
  {
    q: 'How long does it take?',
    a: TURNAROUND,
  },
  {
    q: 'Do I have to bring my shoes in?',
    a: `No. Drop them off at ${BUSINESS.address}, or choose pickup when you book. We confirm the area and the pickup fee with you on WhatsApp first.`,
  },
  {
    q: 'Is the price per pair?',
    a: 'Yes. Choose how many of each service you need: 2 x Deep Cleaning means two pairs get a deep clean. The car fragrance is priced each too.',
  },
  {
    q: 'Can I combine services?',
    a: 'Yes. Add any mix, such as two deep cleans and one normal clean, and the total updates as you go. Use the notes to tell us which pair gets what.',
  },
  {
    q: 'How does the referral discount work?',
    a: `You get your own code after booking. A friend who uses it gets ${REFERRAL_PERCENT}% off their first booking. Once their order is collected, you have ${REFERRAL_PERCENT}% off your next clean: enter your own code when you book.`,
  },
  {
    q: 'When are you open?',
    a: HOURS.map((h) => `${h.day}: ${h.time}`).join('. ') + '.',
  },
];
