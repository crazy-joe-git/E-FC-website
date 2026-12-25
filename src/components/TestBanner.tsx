import { DEMO } from '@/lib/api';

export default function TestBanner() {
  if (!DEMO) return null;
  return (
    <p className="bg-amber-300 px-4 py-2 text-center text-sm font-semibold text-navy-950">
      Test version. Bookings are saved in this browser only and don't reach the shop.{' '}
      <a href="./admin/" className="underline">Open the owner dashboard</a>
    </p>
  );
}
