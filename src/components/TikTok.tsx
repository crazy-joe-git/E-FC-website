import { useEffect, useRef } from 'react';
import { BUSINESS } from '@/config/business';

/**
 * TikTok's own profile embed: shows the channel's latest videos and opens TikTok
 * when pressed. TikTok's script swaps the blockquote for the videos. If it can't
 * load, the "Watch on TikTok" card inside the blockquote stays.
 */
export default function TikTok() {
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const seen = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      seen.disconnect();
      const script = document.createElement('script');
      script.src = 'https://www.tiktok.com/embed.js';
      script.async = true;
      document.body.appendChild(script);
    }, { rootMargin: '400px' });
    seen.observe(el);
    return () => seen.disconnect();
  }, []);

  return (
    <section id="tiktok" className="bg-navy-900 py-16 sm:py-24">
      <div className="wrap grid items-start gap-10 lg:grid-cols-[1fr_1.5fr]">
        <div>
          <h2 className="display text-4xl sm:text-5xl">Watch us work</h2>
          <p className="mt-5 max-w-md text-lg text-ice/85">Our latest cleans are on TikTok. Press a video to open it there.</p>
          <a href={BUSINESS.tiktokUrl} target="_blank" rel="noreferrer" className="btn-line mt-7">Follow on TikTok</a>
        </div>
        <div ref={box} dangerouslySetInnerHTML={EMBED} />
      </div>
    </section>
  );
}

// Raw HTML on purpose: TikTok's script replaces it, which React must not track.
const EMBED = {
  __html: `<blockquote class="tiktok-embed" cite="${BUSINESS.tiktokUrl}" data-unique-id="${BUSINESS.tiktokHandle}" data-embed-type="creator" style="max-width:780px;min-width:288px;margin:0;padding:0;border:0">
  <section><a target="_blank" rel="noreferrer" href="${BUSINESS.tiktokUrl}?refer=creator_embed" class="grid min-h-[16rem] place-items-center rounded-2xl border-2 border-electric-400 bg-navy-800 p-8 text-center hover:bg-navy-700">
    <span><svg viewBox="0 0 24 24" class="mx-auto h-14 w-14 text-electric-400" fill="currentColor" aria-hidden="true"><path d="M7 4.5v15a1 1 0 0 0 1.5.9l12-7.5a1 1 0 0 0 0-1.8l-12-7.5A1 1 0 0 0 7 4.5Z"/></svg>
    <span class="wide mt-4 block text-2xl">Watch on TikTok</span><span class="mt-1 block break-all text-ice/85">@${BUSINESS.tiktokHandle}</span></span>
  </a></section></blockquote>`,
};
