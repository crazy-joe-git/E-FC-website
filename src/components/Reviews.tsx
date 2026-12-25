import { REVIEWS } from '@/config/content';

export default function Reviews() {
  if (REVIEWS.length === 0) return null;
  return (
    <section id="reviews" className="bg-navy-800 py-16 sm:py-24">
      <div className="wrap">
        <h2 className="display text-4xl sm:text-5xl">What customers say</h2>
        <div className="mt-10 grid gap-10 md:grid-cols-2">
          {REVIEWS.map((r) => (
            <figure key={r.name + r.text}>
              <blockquote className="text-xl leading-relaxed">{r.text}</blockquote>
              <figcaption className="mt-3 font-semibold text-electric-300">{r.name}{r.service && `, ${r.service}`}</figcaption>
            </figure>
          ))}
        </div>
      </div>
    </section>
  );
}
