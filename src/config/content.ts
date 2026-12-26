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

/**
 * TikTok videos to show, best ones first. Pressing one opens it on TikTok.
 *
 * To add a video, copy a line and paste in the full link from a browser. (A short link from
 * the phone app, vm.tiktok.com/..., has to be opened in a browser first to get the full one.)
 * `cover` is optional: upload a picture to public/tiktok/ and name it here. Without a cover,
 * TikTok's own player shows the video.
 */
export type TikTokVideo = { url: string; about: string; cover?: string };
export const TIKTOK_VIDEOS: TikTokVideo[] = [
  { url: 'https://www.tiktok.com/@e_mansfootwearcleaning/video/7704179512023584021', about: 'Red suede Adidas', cover: 'tiktok/7704179512023584021.jpg' },
  { url: 'https://www.tiktok.com/@e_mansfootwearcleaning/video/7703101531125533972', about: 'Silver New Balance', cover: 'tiktok/7703101531125533972.jpg' },
  { url: 'https://www.tiktok.com/@e_mansfootwearcleaning/video/7700500582355701012', about: 'Black Converse', cover: 'tiktok/7700500582355701012.jpg' },
  { url: 'https://www.tiktok.com/@e_mansfootwearcleaning/video/7701424234370714932', about: 'White and gold sneakers', cover: 'tiktok/7701424234370714932.jpg' },
  { url: 'https://www.tiktok.com/@e_mansfootwearcleaning/video/7702229545444822292', about: 'Grey New Balance 500', cover: 'tiktok/7702229545444822292.jpg' },
  { url: 'https://www.tiktok.com/@e_mansfootwearcleaning/video/7703432811524508948', about: 'White Adidas', cover: 'tiktok/7703432811524508948.jpg' },
];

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
    a: 'Yes, every shoe service is priced per pair. The car fragrance is charged once per order.',
  },
  {
    q: 'Can I combine services?',
    a: 'Yes. Tick everything you need and the total updates as you go. If your pairs need different things, say so in the notes.',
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
