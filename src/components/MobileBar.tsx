import { MessageCircle } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useBasket } from '@/lib/basket';
import { countItems, quote, rand } from '@/lib/pricing';
import { whatsappUs } from '@/lib/whatsapp';

/** The running order, on screen until the order summary itself is. Before that, a WhatsApp button. */
export default function MobileBar() {
  const { items, summaryInView } = useBasket();
  const count = countItems(items);
  const [atServices, setAtServices] = useState(false);
  const [atBooking, setAtBooking] = useState(false);

  useEffect(() => {
    const seen = new IntersectionObserver((entries) => {
      for (const e of entries) (e.target.id === 'book' ? setAtBooking : setAtServices)(e.isIntersecting);
    });
    for (const id of ['services', 'book']) {
      const section = document.getElementById(id);
      if (section) seen.observe(section);
    }
    return () => seen.disconnect();
  }, []);

  if (count > 0) {
    if (summaryInView) return null;
    return (
      <div className="fixed inset-x-0 bottom-0 z-30 border-t-2 border-electric-400 bg-navy-950">
        <div className="wrap flex items-center justify-between gap-4 py-3">
          <p>
            <span className="display text-2xl">{rand(quote(items, false).total)}</span>
            <span className="ml-2 text-sm text-ice/85">{count} {count === 1 ? 'item' : 'items'}</span>
          </p>
          <a href={atBooking ? '#order' : '#book'} className="btn-main">{atBooking ? 'View order' : 'Pick a time'}</a>
        </div>
      </div>
    );
  }
  // It would cover the + buttons on a phone.
  if (atServices || atBooking) return null;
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
