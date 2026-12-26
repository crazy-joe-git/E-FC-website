import { createContext, useContext, useMemo, useState, type ReactNode } from 'react';
import { MAX_QUANTITY, type ServiceId } from '@/config/business';
import type { Items } from './pricing';

type Basket = {
  items: Items;
  setQuantity: (id: ServiceId, n: number) => void;
  clear: () => void;
  /** True while the order summary in the booking form is on screen. */
  summaryInView: boolean;
  setSummaryInView: (visible: boolean) => void;
  /** This customer's own referral code, once they have booked or tracked an order. */
  myCode: string | null;
  setMyCode: (code: string) => void;
};

const BasketContext = createContext<Basket | null>(null);
const CODE_KEY = 'efc.my-code';

const readCode = () => {
  try {
    return localStorage.getItem(CODE_KEY);
  } catch {
    return null;
  }
};

export function BasketProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<Items>({});
  const [summaryInView, setSummaryInView] = useState(false);
  const [myCode, setMyCode] = useState(readCode);

  const value = useMemo<Basket>(
    () => ({
      items,
      setQuantity: (id, n) =>
        setItems((old) => {
          const next = { ...old, [id]: Math.min(MAX_QUANTITY, n) };
          if (n < 1) delete next[id];
          return next;
        }),
      clear: () => setItems({}),
      summaryInView,
      setSummaryInView,
      myCode,
      setMyCode: (code) => {
        setMyCode(code);
        try {
          localStorage.setItem(CODE_KEY, code);
        } catch {
          // Private browsing: the code still shows until the page is closed.
        }
      },
    }),
    [items, summaryInView, myCode],
  );
  return <BasketContext.Provider value={value}>{children}</BasketContext.Provider>;
}

export function useBasket() {
  const basket = useContext(BasketContext);
  if (!basket) throw new Error('useBasket must be used inside BasketProvider');
  return basket;
}
