import { BUSINESS, HOURS, MAP_URL } from '@/config/business';
import { whatsappUs } from '@/lib/whatsapp';
import Logo from './Logo';

const link = 'underline decoration-electric-400 decoration-2 underline-offset-4 hover:text-electric-300';

export default function Contact() {
  return (
    <footer id="contact" className="bg-navy-950 pb-28 pt-16 sm:pt-24">
      <div className="wrap">
        <div className="grid items-center gap-8 md:grid-cols-[1fr_auto]">
          <h2 className="display text-4xl sm:text-5xl">Come see us</h2>
          <Logo large />
        </div>
        <div className="mt-10 grid gap-10 text-lg md:grid-cols-3">
          <address className="not-italic">
            <p>{BUSINESS.address}</p>
            <a href={MAP_URL} target="_blank" rel="noreferrer" className={`${link} mt-3 inline-block`}>Get directions</a>
          </address>
          <div>
            <p><a href={`tel:+${BUSINESS.phoneIntl}`} className={link}>Call {BUSINESS.phoneDisplay}</a></p>
            <p className="mt-3"><a href={whatsappUs()} target="_blank" rel="noreferrer" className={link}>Chat on WhatsApp</a></p>
            <p className="mt-3"><a href={BUSINESS.tiktokUrl} target="_blank" rel="noreferrer" className={link}>Follow on TikTok</a></p>
          </div>
          <dl className="space-y-3">
            {HOURS.map((h) => (
              <div key={h.day}><dt className="font-semibold">{h.day}</dt><dd className="text-ice/85">{h.time}</dd></div>
            ))}
          </dl>
        </div>
        <div className="mt-14 flex flex-wrap items-center justify-between gap-x-8 gap-y-2 border-t border-white/20 pt-6 text-ice/85">
          <p>© {new Date().getFullYear()} {BUSINESS.name}</p>
          <a href="./admin/" className="py-3 underline underline-offset-4 hover:text-white">Owner login</a>
        </div>
      </div>
    </footer>
  );
}
