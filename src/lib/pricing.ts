import { REFERRAL_PERCENT, SERVICES, type Service } from '@/config/business';

export type Quote = {
  lines: { service: Service; quantity: number; amount: number }[];
  subtotal: number;
  discount: number;
  total: number;
};

/** The only price calculation in the site. The database repeats it and has the final say. */
export function quote(serviceIds: readonly string[], pairs: number, discounted: boolean): Quote {
  const lines = SERVICES.filter((s) => serviceIds.includes(s.id)).map((service) => {
    const quantity = service.perPair ? pairs : 1;
    return { service, quantity, amount: service.price * quantity };
  });
  const subtotal = lines.reduce((sum, l) => sum + l.amount, 0);
  const discount = discounted ? Math.round((subtotal * REFERRAL_PERCENT) / 100) : 0;
  return { lines, subtotal, discount, total: subtotal - discount };
}

export const rand = (amount: number) => `R${amount}`;
