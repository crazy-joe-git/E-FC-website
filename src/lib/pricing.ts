import { REFERRAL_PERCENT, SERVICES, type Service } from '@/config/business';

/** How many of each service, by service id. */
export type Items = Record<string, number>;

export type Quote = {
  lines: { service: Service; quantity: number; amount: number }[];
  subtotal: number;
  discount: number;
  total: number;
};

/** The only price calculation in the site. The database repeats it and has the final say. */
export function quote(items: Items, discounted: boolean): Quote {
  const lines = SERVICES.filter((s) => items[s.id] > 0).map((service) => ({
    service, quantity: items[service.id], amount: service.price * items[service.id],
  }));
  const subtotal = lines.reduce((sum, l) => sum + l.amount, 0);
  const discount = discounted ? Math.round((subtotal * REFERRAL_PERCENT) / 100) : 0;
  return { lines, subtotal, discount, total: subtotal - discount };
}

export const countItems = (items: Items) => Object.values(items).reduce((sum, n) => sum + n, 0);

/** Like "2 x Deep Cleaning, 1 x Normal Cleaning". */
export const itemsText = (items: Items) =>
  quote(items, false).lines.map((l) => `${l.quantity} x ${l.service.name}`).join(', ');

export const rand = (amount: number) => `R${amount}`;
