import { Check, Plus } from 'lucide-react';
import { SERVICES } from '@/config/business';
import { useBasket } from '@/lib/basket';
import { rand } from '@/lib/pricing';

export default function Services() {
  const { services, toggle } = useBasket();
  return (
    <section id="services" className="bg-navy-800 py-16 sm:py-24">
      <div className="wrap">
        <h2 className="display text-4xl sm:text-5xl">Prices</h2>
        <p className="mt-4 max-w-xl text-lg text-ice/85">Tap everything your shoes need. Prices are per pair.</p>
        <ul className="mt-8 border-t-2 border-ice/25">
          {SERVICES.map((s) => {
            const on = services.includes(s.id);
            return (
              <li key={s.id} className="border-b-2 border-ice/25">
                <button
                  type="button"
                  aria-pressed={on}
                  onClick={() => toggle(s.id)}
                  className={`grid w-full grid-cols-[1fr_auto_auto] items-center gap-x-4 px-3 py-4 text-left transition-colors sm:gap-x-8 sm:px-5 sm:py-5 ${
                    on ? 'bg-electric-400 text-navy-950' : 'hover:bg-white/5'
                  }`}
                >
                  <span className="sm:grid sm:grid-cols-2 sm:items-center sm:gap-6">
                    <span className="wide block text-lg leading-tight sm:text-2xl">{s.name}</span>
                    <span className={`mt-1 block text-sm sm:mt-0 sm:text-base ${on ? 'text-navy-950' : 'text-ice/75'}`}>{s.blurb}</span>
                  </span>
                  <span className="display text-right text-2xl tabular-nums sm:w-28 sm:text-4xl">{rand(s.price)}</span>
                  <span className={`grid h-9 w-9 place-items-center rounded-full border-2 ${on ? 'border-navy-950 bg-navy-950 text-ice' : 'border-electric-400 text-electric-300'}`}>
                    {on ? <Check className="h-5 w-5" aria-hidden /> : <Plus className="h-5 w-5" aria-hidden />}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}
