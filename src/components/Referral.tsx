import { Check, Copy } from 'lucide-react';
import { useState } from 'react';
import { REFERRAL_PERCENT } from '@/config/business';
import { useBasket } from '@/lib/basket';
import { whatsappShareCode } from '@/lib/whatsapp';

export default function Referral() {
  const { myCode } = useBasket();
  const [copied, setCopied] = useState(false);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(myCode!);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Copying is blocked: the code is on screen to copy by hand.
    }
  };

  return (
    <section id="referral" className="bg-navy-800 py-16 sm:py-24">
      <div className="wrap grid gap-10 lg:grid-cols-[1.3fr_1fr] lg:items-center">
        <div>
          <h2 className="display text-4xl sm:text-6xl">
            Bring a friend. <span className="text-electric-400">You both get {REFERRAL_PERCENT}% off.</span>
          </h2>
          <p className="mt-6 max-w-xl text-lg leading-relaxed text-ice/85">
            Your friend saves on their first booking. Once they have collected their shoes, you save on your next clean.
            There's no limit on how many friends you bring.
          </p>
        </div>
        {myCode ? (
          <div className="rounded-2xl bg-electric-400 p-6 text-navy-950 sm:p-8">
            <p className="font-semibold">Your code</p>
            <p className="display mt-2 text-3xl sm:text-4xl">{myCode}</p>
            <div className="mt-5 flex flex-wrap gap-3">
              <a className="btn bg-navy-950 text-ice hover:bg-navy-800" href={whatsappShareCode(myCode, REFERRAL_PERCENT)} target="_blank" rel="noreferrer">Share on WhatsApp</a>
              <button type="button" className="btn-line" onClick={copy}>
                {copied ? <Check className="h-5 w-5" aria-hidden /> : <Copy className="h-5 w-5" aria-hidden />}
                {copied ? 'Copied' : 'Copy code'}
              </button>
            </div>
          </div>
        ) : (
          <div className="rounded-2xl border-2 border-electric-400 p-6 sm:p-8">
            <p className="text-lg">You get your own code as soon as you book. Booked before? Track your order and it shows here.</p>
            <a href="#services" className="btn-main mt-5">Book to get your code</a>
          </div>
        )}
      </div>
    </section>
  );
}
