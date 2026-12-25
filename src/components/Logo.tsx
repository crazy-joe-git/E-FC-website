export default function Logo() {
  return (
    <span className="flex items-center gap-2.5">
      <svg viewBox="0 0 64 64" className="h-10 w-10 shrink-0" aria-hidden>
        <rect width="64" height="64" rx="14" fill="#00a8ff" />
        <path d="M32 9c9 12 16 20 16 29a16 16 0 0 1-32 0c0-9 7-17 16-29Z" fill="#03051a" />
        <path d="M24 39a8 8 0 0 0 8 8" fill="none" stroke="#f4fbff" strokeWidth="4" strokeLinecap="round" />
      </svg>
      <span className="leading-tight">
        <span className="display block text-xl">E-FC</span>
        <span className="block text-xs text-electric-100">Eman's Footwear Cleaning</span>
      </span>
    </span>
  );
}
