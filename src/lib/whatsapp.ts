import { BUSINESS, SERVICES } from '@/config/business';
import { formatDate } from './dates';
import { toInternational } from './phone';
import { rand } from './pricing';
import type { Booking, BookingInput, Confirmation } from './api/types';

const link = (number: string, text: string) => `https://wa.me/${number}?text=${encodeURIComponent(text)}`;

export const serviceNames = (ids: readonly string[]) =>
  SERVICES.filter((s) => ids.includes(s.id)).map((s) => s.name).join(', ');

export const whatsappUs = (text = 'Hi E-FC, I have a question about cleaning my shoes.') =>
  link(BUSINESS.phoneIntl, text);

export const whatsappBooking = (b: BookingInput, c: Confirmation) =>
  whatsappUs(
    [
      `Hi E-FC, I just booked. Reference: ${c.reference}`,
      `Name: ${b.name}`,
      `${b.pairs} ${b.pairs === 1 ? 'pair' : 'pairs'}: ${serviceNames(b.services)}`,
      b.method === 'pickup'
        ? `Pickup from ${b.address}, ${formatDate(b.date)}, ${b.slot}`
        : `Drop-off ${formatDate(b.date)}, ${b.slot}`,
      `Total: ${rand(c.total)}${b.method === 'pickup' ? ' plus pickup fee' : ''}`,
      ...(b.notes.trim() ? [`Notes: ${b.notes.trim()}`] : []),
    ].join('\n'),
  );

export const siteLink = (query = '') => new URL(`./${query}`, window.location.href.split(/[?#]/)[0]).href;

export const whatsappShareCode = (code: string, percent: number) =>
  `https://wa.me/?text=${encodeURIComponent(
    `Get ${percent}% off your first clean at ${BUSINESS.name} in Durban. Use my code ${code}: ${siteLink(`?code=${code}`)}`,
  )}`;

/** Ready-made message from the shop to the customer, matching the order's status. */
export function whatsappCustomer(b: Booking) {
  const hi = `Hi ${b.name.split(' ')[0]}, it's E-FC.`;
  const pickup = b.method === 'pickup';
  const shoes = b.pairs === 1 ? 'pair' : 'pairs';
  const text = {
    booked: pickup
      ? `${hi} We have your pickup request ${b.reference} for ${formatDate(b.date)}, ${b.slot}, from ${b.address}. Let's confirm the pickup fee.`
      : `${hi} Your booking ${b.reference} is set for ${formatDate(b.date)}, ${b.slot}, at ${BUSINESS.address}. See you then!`,
    received: `${hi} We have your ${shoes} (${b.reference}) and will start cleaning soon.`,
    cleaning: `${hi} We're cleaning your ${shoes} now (${b.reference}). We'll message you when it's done.`,
    ready: pickup
      ? `${hi} Your ${shoes} (${b.reference}) ${b.pairs === 1 ? 'is' : 'are'} ready! Total: ${rand(b.total)} plus the pickup fee. When can we deliver?`
      : `${hi} Your ${shoes} (${b.reference}) ${b.pairs === 1 ? 'is' : 'are'} ready to collect at ${BUSINESS.address}. Total: ${rand(b.total)}.`,
    collected: `${hi} Thanks for choosing us! How are your ${shoes} looking? We'd love a short review.`,
    cancelled: `${hi} Your booking ${b.reference} has been cancelled. Message us any time to book again.`,
  }[b.status];
  return link(toInternational(b.phone), text);
}
