import { MessageCircle } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useBasket } from '@/lib/basket';
import { quote, rand } from '@/lib/pricing';
import { whatsappUs } from '@/lib/whatsapp';

/** WhatsApp button, plus a running total on phones until the booking form is on screen. */
export default function MobileBar() {
  const { services, pairs } = useBasket();
  const [atBooking, setAtBooking] = useState(false);

  useEffect(() => {
    const target = document.getElementById('book');
    if (!target) return;
    const seen = new IntersectionObserver(([e]) => setAtBooking(e.isIntersecting));
    seen.observe(target);
    return () => seen.disconnect();
  }, []);

  if (atBooking) return null;
  if (services.length > 0) {
    return (
      <div className="fixed inset-x-0 bottom-0 z-30 border-t-2 border-electric-400 bg-navy-950">
        <div className="wrap flex items-center justify-between gap-4 py-3">
          <p>
            <span className="display text-2xl">{rand(quote(services, pairs, false).total)}</span>
            <span className="ml-2 text-sm text-ice/85">{services.length} {services.length === 1 ? 'service' : 'services'}</span>
          </p>
          <a href="#book" className="btn-main">Continue</a>
        </div>
      </div>
    );
  }
  return (
    <a
      href={whatsappUs()}
      target="_blank"
      rel="noreferrer"
      aria-label="Chat with us on WhatsApp"
      className="fixed bottom-5 right-5 z-30 grid h-14 w-14 place-items-center rounded-full bg-whatsapp text-navy-950 shadow-lg shadow-navy-950/50 hover:bg-[#4be07f]"
    >
      <MessageCircle className="h-7 w-7" aria-hidden />
    </a>
  );
}
