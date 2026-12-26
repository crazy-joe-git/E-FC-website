import { useEffect, useRef, useState } from 'react';
import { BUSINESS } from '@/config/business';

const TIKTOK = 'https://www.tiktok.com';

/**
 * TikTok's own live card for the channel: followers, likes and the newest videos.
 * It updates itself when a new video is posted.
 *
 * The page is framed directly. TikTok's usual embed.js script is avoided on purpose:
 * it removes the card again a moment after showing it.
 */
export default function TikTok() {
  const frame = useRef<HTMLIFrameElement>(null);
  const [height, setHeight] = useState(455);

  useEffect(() => {
    // The card tells us how tall it is, so there is never a gap or a scrollbar.
    const onMessage = (e: MessageEvent) => {
      if (e.origin !== TIKTOK || e.source !== frame.current?.contentWindow || typeof e.data !== 'string') return;
      try {
        const reported = Number(JSON.parse(e.data).height);
        if (reported >= 200 && reported <= 1200) setHeight(Math.ceil(reported));
      } catch {
        // Some other message from TikTok.
      }
    };
    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, []);

  return (
    <section id="tiktok" className="bg-navy-900 pb-16 pt-6 sm:pb-24">
      <div className="wrap grid items-center gap-10 lg:grid-cols-[1fr_1.6fr]">
        <div>
          <h2 className="display text-4xl sm:text-5xl">Watch us work</h2>
          <p className="mt-5 max-w-md text-lg text-ice/85">Real pairs, really cleaned. Swipe through our newest videos and press one to watch it.</p>
          <a href={BUSINESS.tiktokUrl} target="_blank" rel="noreferrer" className="btn-line mt-7">Follow us on TikTok</a>
        </div>
        <iframe
          ref={frame}
          src={`${TIKTOK}/embed/@${BUSINESS.tiktokHandle}`}
          title={`${BUSINESS.name} on TikTok: newest videos`}
          loading="lazy"
          allow="fullscreen"
          style={{ height }}
          className="w-full max-w-[780px] rounded-xl border-0 bg-white"
        />
      </div>
    </section>
  );
}
