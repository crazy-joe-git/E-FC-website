import { Loader2, MessageCircle, Minus, Plus } from 'lucide-react';
import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { BUSINESS, HALF_DAY_END, MATERIALS, MAX_PAIRS, PICKUP_NOTE, REFERRAL_PERCENT } from '@/config/business';
import { ApiError, errorText, getApi, type BookingInput, type CodeResult, type Confirmation, type Method } from '@/lib/api';
import { useBasket } from '@/lib/basket';
import { bookableDates, dayParts, formatDate } from '@/lib/dates';
import { opening } from '@/lib/holidays';
import { normalizePhone } from '@/lib/phone';
import { quote, rand } from '@/lib/pricing';
import { serviceNames, whatsappBooking, whatsappShareCode, whatsappUs } from '@/lib/whatsapp';

const codeFromLink = () => new URLSearchParams(window.location.search).get('code')?.toUpperCase().slice(0, 20) ?? '';

type Done = { input: BookingInput; result: Confirmation };

export default function Booking() {
  const [done, setDone] = useState<Done | null>(null);
  return (
    <section id="book" className="bg-ice py-16 text-navy-900 sm:py-24">
      <div className="wrap">
        {done ? <Confirmed {...done} onAgain={() => setDone(null)} /> : <BookingForm onDone={setDone} />}
      </div>
    </section>
  );
}

function BookingForm({ onDone }: { onDone: (d: Done) => void }) {
  const { services, toggle, pairs, setPairs, setMyCode } = useBasket();
  const [dates] = useState(() => bookableDates());

  const [materials, setMaterials] = useState<string[]>([]);
  const [method, setMethod] = useState<Method>('dropoff');
  const [address, setAddress] = useState('');
  const [date, setDate] = useState('');
  const [slot, setSlot] = useState('');
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [notes, setNotes] = useState('');
  const [code, setCode] = useState(codeFromLink);

  const [slots, setSlots] = useState<string[] | 'loading' | 'failed'>([]);
  const [slotsVersion, setSlotsVersion] = useState(0);
  const [codeResult, setCodeResult] = useState<CodeResult | null>(null);
  const [tried, setTried] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const form = useRef<HTMLFormElement>(null);

  const validPhone = normalizePhone(phone);
  const trimmedCode = code.trim();

  useEffect(() => {
    if (!date) return;
    let current = true;
    setSlots('loading');
    getApi()
      .then((api) => api.getAvailability(date))
      .then(
        (free) => {
          if (!current) return;
          setSlots(free);
          setSlot((s) => (free.includes(s) ? s : ''));
        },
        () => current && setSlots('failed'),
      );
    return () => { current = false; };
  }, [date, slotsVersion]);

  useEffect(() => {
    setCodeResult(null);
    if (trimmedCode.length < 6 || !validPhone) return;
    let current = true;
    const timer = setTimeout(() => {
      getApi()
        .then((api) => api.checkCode(trimmedCode, validPhone))
        .then((r) => current && setCodeResult(r), () => {});
    }, 400);
    return () => { current = false; clearTimeout(timer); };
  }, [trimmedCode, validPhone]);

  const discounted = codeResult === 'friend' || codeResult === 'reward';
  const price = quote(services, pairs, discounted);

  const problems = {
    services: services.length ? '' : 'Choose at least one service.',
    materials: materials.length ? '' : 'Choose what your shoes are made of, or "Not sure".',
    address: method === 'pickup' && address.trim().length < 5 ? 'Enter the address we should collect from.' : '',
    date: date ? '' : 'Choose a day.',
    slot: slot ? '' : 'Choose a time.',
    name: name.trim().length > 1 ? '' : 'Enter your name.',
    phone: validPhone ? '' : 'Enter a 10-digit South African number, like 082 123 4567.',
  };
  const show = (key: keyof typeof problems) => (tried ? problems[key] : '');

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setTried(true);
    setError('');
    const firstProblem = (Object.keys(problems) as (keyof typeof problems)[]).find((k) => problems[k]);
    if (firstProblem) {
      const el = form.current?.querySelector<HTMLElement>(`[data-field="${firstProblem}"]`);
      el?.scrollIntoView({ block: 'center' });
      el?.querySelector<HTMLElement>('input, textarea, a')?.focus({ preventScroll: true });
      return;
    }
    const input: BookingInput = { name: name.trim(), phone, date, slot, method, address, pairs, materials, services, notes, code: trimmedCode };
    setSending(true);
    try {
      const result = await (await getApi()).createBooking(input);
      setMyCode(result.personalCode);
      services.forEach(toggle);
      setPairs(1);
      onDone({ input, result });
    } catch (err) {
      setError(errorText(err));
      if (err instanceof ApiError && (err.code === 'slot_full' || err.code === 'closed')) setSlotsVersion((v) => v + 1);
    } finally {
      setSending(false);
    }
  };

  return (
    <>
      <h2 className="display text-4xl sm:text-5xl">Book your slot</h2>
      <form ref={form} onSubmit={submit} noValidate className="mt-10 grid gap-12 lg:grid-cols-[1.5fr_1fr]">
        <div className="min-w-0 space-y-12">
          <Group title="Your shoes">
            <div>
              <p className="mb-2 font-semibold" id="pairs-label">How many pairs?</p>
              <div className="flex items-center gap-4" role="group" aria-labelledby="pairs-label">
                <button type="button" className="choice w-12 px-0 disabled:opacity-40" aria-label="One pair less" disabled={pairs <= 1} onClick={() => setPairs(pairs - 1)}>
                  <Minus className="h-5 w-5" aria-hidden />
                </button>
                <span className="display w-10 text-center text-3xl tabular-nums" aria-live="polite">{pairs}</span>
                <button type="button" className="choice w-12 px-0 disabled:opacity-40" aria-label="One pair more" disabled={pairs >= MAX_PAIRS} onClick={() => setPairs(pairs + 1)}>
                  <Plus className="h-5 w-5" aria-hidden />
                </button>
              </div>
            </div>
            <Choices legend="What are they made of?" field="materials" error={show('materials')}>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
                {MATERIALS.map((m) => (
                  <label key={m} className="choice">
                    <input
                      type="checkbox"
                      className="sr-only"
                      checked={materials.includes(m)}
                      onChange={() => setMaterials((x) => (x.includes(m) ? x.filter((y) => y !== m) : [...x, m]))}
                    />
                    {m}
                  </label>
                ))}
              </div>
            </Choices>
          </Group>

          <Group title="When and how">
            <Choices legend="How will we get your shoes?">
              <div className="grid gap-2 sm:grid-cols-2">
                <label className="choice">
                  <input type="radio" name="method" className="sr-only" checked={method === 'dropoff'} onChange={() => setMethod('dropoff')} />
                  I'll drop them off
                </label>
                <label className="choice">
                  <input type="radio" name="method" className="sr-only" checked={method === 'pickup'} onChange={() => setMethod('pickup')} />
                  Please pick them up
                </label>
              </div>
              {method === 'dropoff' && <p className="mt-2 text-navy-900/80">Bring them to {BUSINESS.address}.</p>}
            </Choices>
            {method === 'pickup' && (
              <Input label="Pickup address" field="address" error={show('address')} hint={PICKUP_NOTE}>
                {(p) => <input {...p} className="field" autoComplete="street-address" maxLength={200} value={address} onChange={(e) => setAddress(e.target.value)} />}
              </Input>
            )}
            <Choices legend={method === 'pickup' ? 'Pickup day' : 'Drop-off day'} field="date" error={show('date')}>
              <div className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-3 pt-1">
                {dates.map((d) => {
                  const p = dayParts(d);
                  return (
                    <label key={d} className="choice relative min-w-[4.5rem] shrink-0 flex-col py-2 leading-tight">
                      <input type="radio" name="date" className="sr-only" checked={date === d} onChange={() => setDate(d)} />
                      <span className="text-sm font-medium">{p.weekday}</span>
                      <span className="wide text-xl">{p.day}</span>
                      <span className="text-sm font-medium">{p.month}</span>
                    </label>
                  );
                })}
              </div>
            </Choices>
            {date && (
              <Choices legend="Time" field="slot" error={show('slot')}>
                {opening(date) === 'half' && <p className="mb-3">Public holiday: we close at {HALF_DAY_END}.</p>}
                {slots === 'loading' ? (
                  <p className="flex min-h-[48px] items-center gap-2"><Loader2 className="h-5 w-5 animate-spin" aria-hidden /> Checking free times</p>
                ) : slots === 'failed' ? (
                  <p>
                    We couldn't load the free times.{' '}
                    <button type="button" className="font-semibold underline" onClick={() => setSlotsVersion((v) => v + 1)}>Try again</button>
                  </p>
                ) : slots.length === 0 ? (
                  <p>This day is fully booked. Please choose another one.</p>
                ) : (
                  <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                    {slots.map((s) => (
                      <label key={s} className="choice tabular-nums">
                        <input type="radio" name="slot" className="sr-only" checked={slot === s} onChange={() => setSlot(s)} />
                        {s}
                      </label>
                    ))}
                  </div>
                )}
              </Choices>
            )}
          </Group>

          <Group title="Your details">
            <div className="grid gap-5 sm:grid-cols-2">
              <Input label="Name" field="name" error={show('name')}>
                {(p) => <input {...p} className="field" autoComplete="name" maxLength={80} value={name} onChange={(e) => setName(e.target.value)} />}
              </Input>
              <Input label="Phone number" field="phone" error={show('phone')}>
                {(p) => <input {...p} className="field" type="tel" autoComplete="tel" maxLength={20} placeholder="082 123 4567" value={phone} onChange={(e) => setPhone(e.target.value)} />}
              </Input>
            </div>
            <Input label="Anything we should know? (optional)">
              {(p) => <textarea {...p} className="field" rows={3} maxLength={500} placeholder="Stains, loose stitching, or pairs that need different things" value={notes} onChange={(e) => setNotes(e.target.value)} />}
            </Input>
            <p className="text-sm text-navy-900/80">We use your details only to handle your order and contact you about it.</p>
          </Group>
        </div>

        <aside className="h-fit rounded-2xl bg-navy-900 p-6 text-ice sm:p-7 lg:sticky lg:top-24">
          <h3 className="wide text-2xl">Your order</h3>
          <div data-field="services">
            {price.lines.length === 0 ? (
              <p className="mt-4">
                Nothing chosen yet. <a href="#services" className="font-semibold text-electric-300 underline">Choose services</a>
                {show('services') && <span className="mt-2 block font-semibold text-amber-300" role="alert">{problems.services}</span>}
              </p>
            ) : (
              <ul className="mt-4 space-y-2">
                {price.lines.map((l) => (
                  <li key={l.service.id} className="flex justify-between gap-4">
                    <span>{l.service.name}{l.quantity > 1 && ` x ${l.quantity}`}</span>
                    <span className="tabular-nums">{rand(l.amount)}</span>
                  </li>
                ))}
                {price.discount > 0 && (
                  <li className="flex justify-between gap-4 text-electric-300">
                    <span>{codeResult === 'reward' ? 'Your referral reward' : 'Friend discount'} ({REFERRAL_PERCENT}%)</span>
                    <span className="tabular-nums">-{rand(price.discount)}</span>
                  </li>
                )}
              </ul>
            )}
          </div>
          {price.lines.length > 0 && <a href="#services" className="mt-3 inline-block text-electric-300 underline">Change services</a>}

          <label className="mt-6 block font-semibold" htmlFor="code">Referral code (optional)</label>
          <input
            id="code"
            className="field mt-2 uppercase"
            autoComplete="off"
            maxLength={20}
            aria-describedby="code-note"
            value={code}
            onChange={(e) => setCode(e.target.value)}
          />
          <p id="code-note" aria-live="polite" className={`mt-2 text-sm ${codeResult === 'invalid' ? 'text-amber-300' : 'text-ice/85'}`}>
            {codeResult === 'friend' && `Nice, ${REFERRAL_PERCENT}% off your first booking.`}
            {codeResult === 'reward' && `Your reward is applied: ${REFERRAL_PERCENT}% off.`}
            {codeResult === 'invalid' && errorText(new ApiError('bad_code'))}
            {!codeResult && trimmedCode && !validPhone && 'Fill in your phone number and we will check the code.'}
          </p>

          <div className="mt-6 flex items-end justify-between border-t-2 border-ice/25 pt-5">
            <span className="font-semibold">Total</span>
            <span className="display text-4xl tabular-nums" aria-live="polite">{rand(price.total)}</span>
          </div>
          {method === 'pickup' && <p className="mt-2 text-sm text-ice/85">Plus the pickup fee, confirmed on WhatsApp.</p>}
          {date && slot && <p className="mt-3 text-ice/85">{method === 'pickup' ? 'Pickup' : 'Drop-off'}: {formatDate(date)}, {slot}</p>}

          {tried && Object.values(problems).some(Boolean) && <p className="mt-4 font-semibold text-amber-300">Some details are still missing.</p>}
          {error && (
            <p role="alert" className="mt-4 rounded-lg bg-red-100 p-3 text-red-900">
              {error} <a className="font-semibold underline" href={whatsappUs()} target="_blank" rel="noreferrer">WhatsApp us</a>
            </p>
          )}
          <button type="submit" disabled={sending} className="btn-main mt-5 w-full">
            {sending ? <><Loader2 className="h-5 w-5 animate-spin" aria-hidden /> Booking</> : 'Book now'}
          </button>
        </aside>
      </form>
    </>
  );
}

function Confirmed({ input, result, onAgain }: Done & { onAgain: () => void }) {
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    document.getElementById('book')?.scrollIntoView();
    heading.current?.focus({ preventScroll: true });
  }, []);
  const pickup = input.method === 'pickup';
  return (
    <div className="grid gap-10 lg:grid-cols-[1.4fr_1fr]">
      <div>
        <h2 ref={heading} tabIndex={-1} className="display text-4xl outline-none sm:text-5xl">You're booked, {input.name.split(' ')[0]}.</h2>
        <p className="mt-5 max-w-lg text-lg">
          {pickup
            ? `You asked us to pick up from ${input.address.trim()} on ${formatDate(input.date)}, ${input.slot}.`
            : `Bring your shoes to ${BUSINESS.address} on ${formatDate(input.date)}, ${input.slot}.`}
        </p>
        <dl className="mt-6 grid max-w-lg grid-cols-[auto_1fr] gap-x-6 gap-y-2 text-lg">
          <dt>Reference</dt><dd className="wide" data-testid="reference">{result.reference}</dd>
          <dt>Services</dt><dd>{serviceNames(input.services)}</dd>
          <dt>Pairs</dt><dd>{input.pairs}</dd>
          <dt>Total</dt><dd className="wide">{rand(result.total)}{pickup && ' plus pickup fee'}</dd>
        </dl>
        <p className="mt-6 max-w-lg">Send us the details on WhatsApp so we can reach each other. Keep your reference to track your order.</p>
        <div className="mt-6 flex flex-wrap gap-3">
          <a className="btn-whatsapp" href={whatsappBooking(input, result)} target="_blank" rel="noreferrer">
            <MessageCircle className="h-5 w-5" aria-hidden /> Send on WhatsApp
          </a>
          <button type="button" className="btn-line" onClick={onAgain}>Make another booking</button>
        </div>
      </div>
      <div className="h-fit rounded-2xl bg-electric-400 p-6 text-navy-950 sm:p-7">
        <h3 className="wide text-2xl">Your code</h3>
        <p className="display mt-3 text-3xl" data-testid="personal-code">{result.personalCode}</p>
        <p className="mt-3">Friends get {REFERRAL_PERCENT}% off their first booking. When their order is collected, you get {REFERRAL_PERCENT}% off your next clean.</p>
        <a className="btn mt-5 bg-navy-950 text-ice hover:bg-navy-800" href={whatsappShareCode(result.personalCode, REFERRAL_PERCENT)} target="_blank" rel="noreferrer">
          Share on WhatsApp
        </a>
      </div>
    </div>
  );
}

function Group({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section>
      <h3 className="wide border-b-2 border-navy-900 pb-2 text-2xl">{title}</h3>
      <div className="mt-6 space-y-6">{children}</div>
    </section>
  );
}

const ErrorNote = ({ id, text }: { id?: string; text?: string }) =>
  text ? <p id={id} className="mt-2 font-semibold text-red-700">{text}</p> : null;

function Choices({ legend, field, error, children }: { legend: string; field?: string; error?: string; children: ReactNode }) {
  return (
    <fieldset data-field={field} className="min-w-0">
      <legend className="mb-2 font-semibold">{legend}</legend>
      {children}
      <ErrorNote text={error} />
    </fieldset>
  );
}

type InputProps = { id: string; 'aria-invalid': boolean; 'aria-describedby'?: string };
function Input({ label, field, error, hint, children }: {
  label: string; field?: string; error?: string; hint?: string; children: (p: InputProps) => ReactNode;
}) {
  const id = `f-${field ?? 'notes'}`;
  return (
    <div data-field={field}>
      <label htmlFor={id} className="mb-2 block font-semibold">{label}</label>
      {children({ id, 'aria-invalid': !!error, 'aria-describedby': error ? `${id}-error` : hint ? `${id}-hint` : undefined })}
      <ErrorNote id={`${id}-error`} text={error} />
      {hint && <p id={`${id}-hint`} className="mt-2 text-navy-900/80">{hint}</p>}
    </div>
  );
}
