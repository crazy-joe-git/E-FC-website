import { Plus } from 'lucide-react';
import { FAQ } from '@/config/content';

export default function Faq() {
  return (
    <section id="faq" className="bg-ice py-16 text-navy-900 sm:py-24">
      <div className="wrap grid gap-8 lg:grid-cols-[1fr_2fr]">
        <h2 className="display text-4xl sm:text-5xl">Good to know</h2>
        <div className="border-t-2 border-navy-900">
          {FAQ.map((f) => (
            <details key={f.q} className="group border-b-2 border-navy-900">
              <summary className="wide flex min-h-[60px] cursor-pointer list-none items-center justify-between gap-4 py-4 text-lg sm:text-xl [&::-webkit-details-marker]:hidden">
                {f.q}
                <Plus className="h-6 w-6 shrink-0 text-electric-600 transition-transform group-open:rotate-45" aria-hidden />
              </summary>
              <p className="max-w-2xl pb-5 text-lg leading-relaxed">{f.a}</p>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}
