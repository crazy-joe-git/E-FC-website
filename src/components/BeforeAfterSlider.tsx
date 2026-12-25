import { useState } from 'react';

type Props = { before: string; after: string; caption: string };

export default function BeforeAfterSlider({ before, after, caption }: Props) {
  const [pos, setPos] = useState(50);
  return (
    <figure>
      <div className="relative aspect-[4/3] overflow-hidden rounded-xl has-[:focus-visible]:outline has-[:focus-visible]:outline-4 has-[:focus-visible]:outline-electric-400">
        <img src={after} alt={`After: ${caption}`} loading="lazy" className="absolute inset-0 h-full w-full object-cover" />
        <img src={before} alt={`Before: ${caption}`} loading="lazy" className="absolute inset-0 h-full w-full object-cover" style={{ clipPath: `inset(0 ${100 - pos}% 0 0)` }} />
        <span className="absolute left-3 top-3 rounded bg-navy-950 px-2 py-1 text-sm font-semibold">Before</span>
        <span className="absolute right-3 top-3 rounded bg-electric-400 px-2 py-1 text-sm font-semibold text-navy-950">After</span>
        <span className="pointer-events-none absolute inset-y-0 w-1 -translate-x-1/2 bg-ice" style={{ left: `${pos}%` }} />
        <input
          type="range" min={0} max={100} value={pos}
          aria-label={`Compare before and after: ${caption}`}
          onChange={(e) => setPos(Number(e.target.value))}
          className="absolute inset-0 h-full w-full cursor-ew-resize touch-pan-y opacity-0"
        />
      </div>
      <figcaption className="mt-3 text-ice/85">{caption}</figcaption>
    </figure>
  );
}
