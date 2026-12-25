import { useId, useRef, useState, type PointerEvent } from 'react';

const VIEW = { x: 46, y: 44, w: 590, h: 306 };

const UPPER =
  'M86 268 C66 222 70 158 88 112 C93 98 108 95 119 104 C150 130 196 136 230 112 L262 82 C272 73 287 76 294 88 C318 132 366 168 424 184 C500 204 578 204 594 268 Z';

type Palette = Record<'upper' | 'panel' | 'accent' | 'line' | 'sole' | 'tread' | 'lace' | 'lining', string>;

const CLEAN: Palette = {
  upper: '#ffffff', panel: '#dff1ff', accent: '#00a8ff', line: '#9dbbe0', sole: '#ffffff', tread: '#0084e6', lace: '#ffffff', lining: '#0066b8',
};
const DIRTY: Palette = {
  upper: '#a98d69', panel: '#8d7150', accent: '#5f6158', line: '#5b452c', sole: '#b39658', tread: '#54422c', lace: '#947a58', lining: '#4a3a28',
};

const LACES = [
  [292, 100, 254, 128], [312, 124, 274, 152], [337, 146, 300, 174], [366, 164, 331, 192], [398, 178, 366, 206],
];

function Shoe({ c }: { c: Palette }) {
  return (
    <g strokeLinejoin="round" strokeLinecap="round">
      {/* tongue and lining */}
      <path d="M236 116 L268 64 C274 55 288 56 294 66 L312 112 L262 140 Z" fill={c.panel} stroke={c.line} strokeWidth="3" />
      <path d="M100 104 C140 140 206 142 246 104 L230 134 C196 158 140 154 108 130 Z" fill={c.lining} />
      <path d={UPPER} fill={c.upper} stroke={c.line} strokeWidth="3" />
      {/* heel, toe and side panels */}
      <path d="M84 262 C68 218 72 160 88 114 C92 101 104 97 114 104 C124 150 132 214 164 266 Z" fill={c.panel} stroke={c.line} strokeWidth="3" />
      <path d="M592 262 C582 214 530 206 478 197 C452 222 446 244 448 266 Z" fill={c.panel} stroke={c.line} strokeWidth="3" />
      <path d="M230 114 L262 84 C300 150 360 186 430 188 C410 214 392 220 368 218 C304 212 254 170 230 114 Z" fill={c.panel} stroke={c.line} strokeWidth="3" />
      {/* the E-FC drip stripe */}
      <path d="M150 196 C214 206 270 214 332 244 C338 247 337 262 330 262 C322 262 324 250 314 247 C306 245 308 268 299 268 C290 268 294 242 282 238 C274 236 276 256 267 256 C258 256 262 232 250 228 C222 219 186 214 156 214 C148 214 144 196 150 196 Z" fill={c.accent} />
      <g fill={c.line}>
        {[0, 1, 2, 3, 4, 5].map((i) => <circle key={i} cx={492 + (i % 3) * 20 + (i > 2 ? 8 : 0)} cy={i > 2 ? 236 : 220} r="3" />)}
      </g>
      {LACES.map(([x1, y1, x2, y2]) => (
        <g key={x1}>
          <line x1={x1} y1={y1} x2={x2} y2={y2} stroke={c.line} strokeWidth="13" />
          <line x1={x1} y1={y1} x2={x2} y2={y2} stroke={c.lace} strokeWidth="8" />
        </g>
      ))}
      {/* sole */}
      <path d="M78 256 C200 272 420 272 596 254 C612 256 616 292 600 306 C584 314 110 314 90 308 C66 302 62 262 78 256 Z" fill={c.sole} stroke={c.line} strokeWidth="3" />
      <path d="M74 284 C200 294 460 294 608 280" fill="none" stroke={c.line} strokeWidth="3" />
      <path d="M86 306 C200 313 500 313 602 304 C598 320 584 324 566 324 L120 324 C102 324 90 320 86 306 Z" fill={c.tread} />
    </g>
  );
}

const MUD = [
  [140, 250, 40, 20], [236, 262, 58, 17], [350, 266, 70, 16], [470, 256, 56, 22], [560, 260, 40, 24], [120, 170, 20, 28],
  [190, 180, 24, 13], [420, 206, 26, 11], [530, 224, 28, 13], [310, 210, 18, 10], [100, 292, 36, 13], [400, 296, 70, 11], [560, 296, 36, 12],
];
const SPECKS = [
  [160, 150, 5], [178, 142, 3], [214, 196, 4], [262, 200, 5], [340, 200, 4], [388, 232, 6], [446, 224, 4], [508, 208, 4],
  [96, 140, 4], [132, 206, 6], [288, 238, 4], [206, 232, 5], [476, 214, 3], [566, 232, 5], [270, 74, 5], [284, 90, 3],
];

// A first swipe is already done, so the toe hints at what's underneath.
const FIRST_WIPE = 'M610 190 L520 330 M560 180 L468 330 M520 190 L430 330';

export default function DirtySneaker() {
  const id = useId().replace(/:/g, '');
  const svg = useRef<SVGSVGElement>(null);
  const [wipe, setWipe] = useState(FIRST_WIPE);
  const [allClean, setAllClean] = useState(false);
  const last = useRef<[number, number] | null>(null);
  const cells = useRef(new Set<string>());

  const point = (e: PointerEvent): [number, number] => {
    const box = svg.current!.getBoundingClientRect();
    return [VIEW.x + ((e.clientX - box.left) / box.width) * VIEW.w, VIEW.y + ((e.clientY - box.top) / box.height) * VIEW.h];
  };

  const move = (e: PointerEvent) => {
    // A mouse cleans on hover. A finger cleans while it is down.
    const [x, y] = point(e);
    const from = last.current ?? [x, y];
    last.current = [x, y];
    if (allClean) return;
    setWipe((w) => `${w} M${from[0].toFixed()} ${from[1].toFixed()} L${x.toFixed()} ${(y + 0.1).toFixed(1)}`);
    if (x > 70 && x < 450 && y > 70 && y < 330) cells.current.add(`${Math.floor(x / 48)}:${Math.floor(y / 52)}`);
    if (cells.current.size >= 24) setAllClean(true);
  };

  const reset = () => {
    cells.current.clear();
    last.current = null;
    setWipe(FIRST_WIPE);
    setAllClean(false);
  };

  return (
    <div>
      <svg
        ref={svg}
        viewBox={`${VIEW.x} ${VIEW.y} ${VIEW.w} ${VIEW.h}`}
        className="w-full cursor-grab touch-pan-y select-none"
        role="img"
        aria-label={allClean ? 'Drawing of a spotless white sneaker with a blue drip stripe' : 'Drawing of a muddy sneaker, partly wiped clean'}
        onPointerDown={(e) => { last.current = null; move(e); }}
        onPointerMove={move}
        onPointerLeave={() => { last.current = null; }}
      >
        <defs>
          <mask id={`${id}-dirt`} maskUnits="userSpaceOnUse" x="0" y="0" width="680" height="370">
            <rect width="680" height="370" fill="#fff" />
            <path d={wipe} stroke="#000" strokeWidth="64" strokeLinecap="round" strokeLinejoin="round" fill="none" />
          </mask>
          <clipPath id={`${id}-shape`}>
            <path d={UPPER} />
            <path d="M236 116 L268 64 C274 55 288 56 294 66 L312 112 L262 140 Z" />
            <path d="M78 256 C200 272 420 272 596 254 C612 256 616 292 600 306 L566 324 H120 L90 308 C66 302 62 262 78 256 Z" />
          </clipPath>
        </defs>
        <ellipse cx="340" cy="330" rx="290" ry="13" fill="#03051a" />
        <Shoe c={CLEAN} />
        <g style={{ opacity: allClean ? 0 : 1, transition: 'opacity 500ms' }}>
          <g mask={`url(#${id}-dirt)`}>
            <Shoe c={DIRTY} />
            <g clipPath={`url(#${id}-shape)`} fill="#4d3820">
              {MUD.map(([cx, cy, rx, ry]) => <ellipse key={`${cx}-${cy}`} cx={cx} cy={cy} rx={rx} ry={ry} opacity="0.75" />)}
              {SPECKS.map(([cx, cy, r]) => <circle key={`${cx}-${cy}`} cx={cx} cy={cy} r={r} />)}
            </g>
          </g>
        </g>
      </svg>
      <div className="mt-3 flex min-h-[48px] flex-wrap items-center justify-center gap-x-4 gap-y-1 text-ice/85">
        <p aria-live="polite">{allClean ? 'Spotless. Now let us do yours.' : 'Go on, wipe the dirt off.'}</p>
        <button
          type="button"
          className="min-h-[44px] font-semibold text-electric-300 underline underline-offset-4"
          onClick={() => (allClean ? reset() : setAllClean(true))}
        >
          {allClean ? 'Get it dirty again' : 'Clean it for me'}
        </button>
      </div>
    </div>
  );
}
