import { Menu, X } from 'lucide-react';
import { useState } from 'react';
import Logo from './Logo';

const LINKS = [
  { href: '#services', label: 'Prices' },
  { href: '#track', label: 'Track my order' },
  { href: '#tiktok', label: 'TikTok' },
  { href: '#referral', label: 'Refer a friend' },
  { href: '#faq', label: 'Questions' },
  { href: '#contact', label: 'Contact' },
];

export default function Header() {
  const [open, setOpen] = useState(false);
  return (
    <header className="sticky top-0 z-40 border-b border-white/10 bg-navy-900">
      <div className="wrap flex items-center justify-between gap-4 py-3">
        <a href="#top" aria-label="E-FC, back to top"><Logo /></a>
        <nav aria-label="Main" className="hidden items-center gap-6 lg:flex">
          {LINKS.map((l) => (
            <a key={l.href} href={l.href} className="font-medium text-ice/85 hover:text-electric-300">{l.label}</a>
          ))}
        </nav>
        <div className="flex items-center gap-2">
          <a href="#book" className="btn-main hidden px-5 sm:inline-flex">Book now</a>
          <button
            type="button"
            className="grid h-12 w-12 place-items-center rounded-lg hover:bg-white/10 lg:hidden"
            aria-label={open ? 'Close menu' : 'Open menu'}
            aria-expanded={open}
            aria-controls="mobile-menu"
            onClick={() => setOpen(!open)}
          >
            {open ? <X /> : <Menu />}
          </button>
        </div>
      </div>
      {open && (
        <nav id="mobile-menu" aria-label="Main" className="border-t border-white/10 pb-4 lg:hidden">
          {[...LINKS, { href: '#book', label: 'Book now' }].map((l) => (
            <a key={l.href} href={l.href} onClick={() => setOpen(false)} className="wrap block py-3 text-lg font-semibold">
              {l.label}
            </a>
          ))}
        </nav>
      )}
    </header>
  );
}
