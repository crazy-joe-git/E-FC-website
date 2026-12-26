import full from '/logo.webp?url';
import small from '/logo-small.webp?url';

/** The E-FC logo. It has a see-through background, so keep it on dark blue. */
export default function Logo({ large = false }: { large?: boolean }) {
  if (large) {
    return <img src={full} width={890} height={640} loading="lazy" alt="E-FC, Eman's Footwear Cleaning" className="h-auto w-full max-w-md" />;
  }
  return (
    <span className="flex items-center gap-2">
      <img src={small} width={267} height={192} alt="E-FC" className="-my-2 h-[4.5rem] w-auto" />
      <span className="wide text-sm leading-tight sm:text-base">Eman's Footwear<br />Cleaning</span>
    </span>
  );
}
