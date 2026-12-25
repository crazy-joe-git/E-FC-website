import { createContext, useContext, useMemo, useState, type ReactNode } from 'react';
import { MAX_PAIRS, type ServiceId } from '@/config/business';

type Basket = {
  services: ServiceId[];
  toggle: (id: ServiceId) => void;
  pairs: number;
  setPairs: (n: number) => void;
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
  const [services, setServices] = useState<ServiceId[]>([]);
  const [pairs, setPairs] = useState(1);
  const [myCode, setMyCode] = useState(readCode);

  const value = useMemo<Basket>(
    () => ({
      services,
      toggle: (id) => setServices((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id])),
      pairs,
      setPairs: (n) => setPairs(Math.min(MAX_PAIRS, Math.max(1, n))),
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
    [services, pairs, myCode],
  );
  return <BasketContext.Provider value={value}>{children}</BasketContext.Provider>;
}

export function useBasket() {
  const basket = useContext(BasketContext);
  if (!basket) throw new Error('useBasket must be used inside BasketProvider');
  return basket;
}
