import { Play } from 'lucide-react';
import { BUSINESS } from '@/config/business';
import { TIKTOK_VIDEOS } from '@/config/content';

const VIDEOS = TIKTOK_VIDEOS.flatMap((v) => {
  const id = /\/video\/(\d+)/.exec(v.url)?.[1];
  return id ? [{ ...v, id }] : [];
});

// TikTok's official player, for videos without a cover picture.
const playerUrl = (id: string) =>
  `https://www.tiktok.com/player/v1/${id}?controls=0&description=0&music_info=0&rel=0`;

export default function TikTok() {
  return (
    <section id="tiktok" className="bg-navy-900 py-16 sm:py-24">
      <div className="wrap grid items-start gap-10 lg:grid-cols-[1fr_1.7fr]">
        <div>
          <h2 className="display text-4xl sm:text-5xl">Watch us work</h2>
          <p className="mt-5 max-w-md text-lg text-ice/85">
            Real pairs from our shop.{VIDEOS.length > 0 && ' Press one to watch it on TikTok.'}
          </p>
          {VIDEOS.length > 0 && (
            <a href={BUSINESS.tiktokUrl} target="_blank" rel="noreferrer" className="btn-line mt-7">Follow on TikTok</a>
          )}
        </div>
        {VIDEOS.length > 0 ? (
          <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4">
            {VIDEOS.map((v) => (
              <li key={v.id} className="group relative aspect-[3/4] overflow-hidden rounded-xl bg-navy-700">
                {v.cover ? (
                  <img src={v.cover} alt="" loading="lazy" className="absolute inset-0 h-full w-full object-cover" />
                ) : (
                  <iframe
                    src={playerUrl(v.id)}
                    title={v.about}
                    loading="lazy"
                    tabIndex={-1}
                    aria-hidden
                    className="pointer-events-none absolute inset-0 h-full w-full border-0"
                  />
                )}
                <a
                  href={v.url}
                  target="_blank"
                  rel="noreferrer"
                  className="absolute inset-0 flex items-end gap-2 rounded-xl border-4 border-transparent p-2 transition-colors hover:border-electric-400 focus-visible:-outline-offset-4 sm:p-3"
                >
                  <span className="flex items-center gap-1.5 rounded-md bg-navy-950 px-2 py-1.5 text-sm font-semibold leading-tight">
                    <Play className="h-4 w-4 shrink-0 fill-current text-electric-400" aria-hidden />
                    {v.about}<span className="sr-only">, watch on TikTok</span>
                  </span>
                </a>
              </li>
            ))}
          </ul>
        ) : (
          <a
            href={BUSINESS.tiktokUrl}
            target="_blank"
            rel="noreferrer"
            className="grid min-h-[16rem] place-items-center rounded-2xl border-2 border-electric-400 bg-navy-800 p-8 text-center hover:bg-navy-700"
          >
            <span>
              <Play className="mx-auto h-14 w-14 fill-current text-electric-400" aria-hidden />
              <span className="wide mt-4 block text-2xl">Watch on TikTok</span>
              <span className="mt-1 block break-all text-ice/85">@{BUSINESS.tiktokHandle}</span>
            </span>
          </a>
        )}
      </div>
    </section>
  );
}
