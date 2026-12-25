import { BEFORE_AFTER } from '@/config/content';
import BeforeAfterSlider from './BeforeAfterSlider';

export default function BeforeAfter() {
  if (BEFORE_AFTER.length === 0) return null;
  return (
    <section id="before-after" className="bg-navy-900 py-16 sm:py-24">
      <div className="wrap">
        <h2 className="display text-4xl sm:text-5xl">Before and after</h2>
        <div className="mt-10 grid gap-8 md:grid-cols-2">
          {BEFORE_AFTER.map((p) => <BeforeAfterSlider key={p.before} {...p} />)}
        </div>
      </div>
    </section>
  );
}
