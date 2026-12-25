import { BUSINESS, SERVICES } from '@/config/business';
import { rand } from '@/lib/pricing';
import DirtySneaker from './DirtySneaker';

const normal = SERVICES.find((s) => s.id === 'normal')!;

export default function Hero() {
  return (
    <section id="top" className="scroll-mt-40 overflow-hidden bg-navy-900">
      <div className="wrap grid items-center gap-8 pb-14 pt-10 sm:pt-16 lg:grid-cols-[1fr_1.1fr] lg:gap-6 lg:pb-24">
        <div>
          <h1 className="display text-[clamp(2.5rem,10.5vw,4.25rem)] lg:text-[clamp(3.25rem,5.2vw,4.5rem)]">
            Where <br />dirt ends, <br /><span className="text-electric-400">drip begins.</span>
          </h1>
          <p className="mt-6 max-w-md text-lg leading-relaxed text-ice/85">
            Sneaker cleaning and restoration in the heart of {BUSINESS.city}, from {rand(normal.price)} a pair. Pick what
            you need, see your price, book your slot.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <a href="#services" className="btn-main">See prices and book</a>
            <a href="#track" className="btn-line">Track my order</a>
          </div>
        </div>
        <DirtySneaker />
      </div>
    </section>
  );
}
