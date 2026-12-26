import { Contrast, Feather, Minus, Plus, ShieldCheck, Sparkles, Sun, Wind, type LucideIcon } from 'lucide-react';
import { MAX_QUANTITY, SERVICE_GROUPS, type Service, type ServiceId } from '@/config/business';
import { useBasket } from '@/lib/basket';
import { rand } from '@/lib/pricing';

/** Shown until a service has its own photo. */
const ICONS: Record<ServiceId, LucideIcon> = {
  deep: Sparkles, normal: Sparkles, protector: ShieldCheck, suede: Feather, unyellowing: Sun, whiten: Contrast, fragrance: Wind,
};

export default function Services() {
  return (
    <section id="services" className="bg-navy-800 py-16 sm:py-24">
      <div className="wrap">
        <p className="mb-2 font-semibold text-electric-300">Step 1 of 2</p>
        <h2 className="display text-4xl sm:text-5xl">Choose your clean</h2>
        <p className="mt-4 max-w-xl text-lg text-ice/85">Press + for each pair. Two deep cleans and a normal one? Add 2 and 1.</p>
        {SERVICE_GROUPS.map((g) => (
          <div key={g.title} className="mt-10">
            <h3 className="wide text-xl sm:text-2xl">{g.title}</h3>
            <ul className="mt-3 border-t border-ice/25">
              {g.services.map((s) => <Row key={s.id} s={s} />)}
            </ul>
          </div>
        ))}
      </div>
    </section>
  );
}

function Row({ s }: { s: Service }) {
  const Icon = ICONS[s.id];
  return (
    <li className="flex gap-4 border-b border-ice/25 py-4 sm:gap-6">
      {s.photo ? (
        <img src={`./services/${s.photo}`} alt="" width={290} height={290} loading="lazy" className="h-24 w-24 shrink-0 rounded-xl object-cover sm:h-28 sm:w-28" />
      ) : (
        <span className="grid h-24 w-24 shrink-0 place-items-center rounded-xl bg-navy-600 text-electric-200 sm:h-28 sm:w-28">
          <Icon className="h-9 w-9" strokeWidth={1.5} aria-hidden />
        </span>
      )}
      <div className="flex min-w-0 flex-1 flex-col justify-between gap-2 sm:flex-row sm:items-center sm:gap-6">
        <div>
          <h4 className="text-lg font-bold leading-tight sm:text-xl">{s.name}</h4>
          <p className="mt-1 text-ice/80">{s.blurb}</p>
          <p className="wide mt-2 hidden text-xl tabular-nums sm:block">{rand(s.price)}</p>
        </div>
        <div className="flex items-center justify-between gap-3">
          <p className="wide text-xl tabular-nums sm:hidden">{rand(s.price)}</p>
          <Quantity s={s} />
        </div>
      </div>
    </li>
  );
}

const button = 'grid h-11 w-11 place-items-center rounded-lg';

function Quantity({ s }: { s: Service }) {
  const { items, setQuantity } = useBasket();
  const n = items[s.id] ?? 0;
  return (
    <div className="flex items-center gap-1" role="group" aria-label={`How many: ${s.name}`}>
      {n > 0 && (
        <button type="button" className={`${button} border-2 border-ice/40 hover:bg-white/10`} aria-label={`One less ${s.name}`} onClick={() => setQuantity(s.id, n - 1)}>
          <Minus className="h-5 w-5" aria-hidden />
        </button>
      )}
      <span className={n > 0 ? 'wide w-9 text-center text-xl tabular-nums' : 'sr-only'} aria-live="polite">{n}</span>
      <button
        type="button"
        className={`${button} bg-electric-400 text-navy-950 hover:bg-electric-300 disabled:opacity-40`}
        aria-label={`Add ${s.name}`}
        disabled={n >= MAX_QUANTITY}
        onClick={() => setQuantity(s.id, n + 1)}
      >
        <Plus className="h-5 w-5" aria-hidden />
      </button>
    </div>
  );
}
