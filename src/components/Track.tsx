import { Check, Loader2 } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { REFERRAL_PERCENT } from '@/config/business';
import { errorText, getApi, STATUSES, type ActiveStatus, type Tracking } from '@/lib/api';
import { useBasket } from '@/lib/basket';
import { formatDate } from '@/lib/dates';
import { rand } from '@/lib/pricing';
import { serviceNames } from '@/lib/whatsapp';

const STEP: Record<ActiveStatus, string> = {
  booked: 'Booked', received: 'With us', cleaning: 'Being cleaned', ready: 'Ready', collected: 'Back with you',
};

export default function Track() {
  const { setMyCode } = useBasket();
  const [reference, setReference] = useState('');
  const [phone, setPhone] = useState('');
  const [result, setResult] = useState<Tracking | null>(null);
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setMessage('');
    setResult(null);
    try {
      const found = await (await getApi()).track(reference, phone);
      if (found) {
        setResult(found);
        setMyCode(found.personalCode);
      } else {
        setMessage("We can't find a booking with that reference and phone number. Check both and try again.");
      }
    } catch (err) {
      setMessage(errorText(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <section id="track" className="bg-electric-400 py-16 text-navy-950 sm:py-20">
      <div className="wrap">
        <h2 className="display text-4xl sm:text-5xl">Are they ready yet?</h2>
        <form onSubmit={submit} className="mt-8 grid items-end gap-4 sm:grid-cols-[1fr_1fr_auto]">
          <div>
            <label htmlFor="t-ref" className="mb-2 block font-semibold">Booking reference</label>
            <input id="t-ref" required className="field uppercase placeholder:normal-case" placeholder="EFC-XXXXXX" autoComplete="off" value={reference} onChange={(e) => setReference(e.target.value)} />
          </div>
          <div>
            <label htmlFor="t-phone" className="mb-2 block font-semibold">Phone number you booked with</label>
            <input id="t-phone" required type="tel" autoComplete="tel" className="field" value={phone} onChange={(e) => setPhone(e.target.value)} />
          </div>
          <button type="submit" disabled={busy} className="btn bg-navy-950 text-ice hover:bg-navy-800">
            {busy && <Loader2 className="h-5 w-5 animate-spin" aria-hidden />} Track my order
          </button>
        </form>
        <div aria-live="polite">
          {message && <p className="mt-5 text-lg font-semibold">{message}</p>}
          {result && <Result t={result} />}
        </div>
      </div>
    </section>
  );
}

function Result({ t }: { t: Tracking }) {
  const at = STATUSES.indexOf(t.status as ActiveStatus);
  return (
    <div className="mt-8 rounded-2xl bg-navy-950 p-6 text-ice sm:p-8">
      {t.status === 'cancelled' ? (
        <p className="wide text-2xl">This booking was cancelled.</p>
      ) : (
        <ol className="grid gap-3 sm:grid-cols-5">
          {STATUSES.map((s, i) => (
            <li key={s} aria-current={i === at ? 'step' : undefined} className={`flex items-center gap-3 border-l-4 pl-3 sm:block sm:border-l-0 sm:border-t-4 sm:pl-0 sm:pt-3 ${i <= at ? 'border-electric-400' : 'border-ice/25 text-ice/70'}`}>
              <span className={i === at ? 'wide text-xl text-electric-300' : 'font-medium'}>{STEP[s]}</span>
              {i < at && <Check className="h-4 w-4 text-electric-300 sm:mt-1" aria-label="done" />}
            </li>
          ))}
        </ol>
      )}
      <p className="mt-6">
        {t.reference}: {serviceNames(t.services)}, {t.pairs} {t.pairs === 1 ? 'pair' : 'pairs'}. {t.method === 'pickup' ? 'Pickup' : 'Drop-off'} {formatDate(t.date)}, {t.slot}. Total {rand(t.total)}{t.method === 'pickup' && ' plus pickup fee'}.
      </p>
      {t.rewards > 0 && (
        <p className="mt-3 font-semibold text-electric-300">
          You have {t.rewards} referral {t.rewards === 1 ? 'reward' : 'rewards'}. Enter your code {t.personalCode} on your next booking for {REFERRAL_PERCENT}% off.
        </p>
      )}
    </div>
  );
}
