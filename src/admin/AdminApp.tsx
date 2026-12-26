import { Loader2, MessageCircle, RefreshCw, Trash2 } from 'lucide-react';
import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import Logo from '@/components/Logo';
import { DEMO, errorText, getApi, STATUSES, type Booking, type Status } from '@/lib/api';
import { formatDate, todaySA } from '@/lib/dates';
import { formatPhone, toInternational } from '@/lib/phone';
import { quote, rand } from '@/lib/pricing';
import { whatsappCustomer } from '@/lib/whatsapp';

const LABEL: Record<Status, string> = {
  booked: 'Booked', received: 'Received', cleaning: 'Cleaning', ready: 'Ready', collected: 'Collected', cancelled: 'Cancelled',
};
const COLOUR: Record<Status, string> = {
  booked: 'bg-navy-100', received: 'bg-electric-200', cleaning: 'bg-electric-400', ready: 'bg-emerald-300',
  collected: 'bg-navy-900 text-white', cancelled: 'bg-red-200',
};
const NEXT: Partial<Record<Status, Status>> = { booked: 'received', received: 'cleaning', cleaning: 'ready', ready: 'collected' };

const finished = (b: Booking) => b.status === 'collected' || b.status === 'cancelled';

const TABS = {
  today: { label: 'Today', test: (b: Booking, today: string) => b.date === today && b.status !== 'cancelled' },
  open: { label: 'To do', test: (b: Booking) => !finished(b) },
  ready: { label: 'Ready', test: (b: Booking) => b.status === 'ready' },
  all: { label: 'All', test: () => true },
};
type Tab = keyof typeof TABS;

export default function AdminApp() {
  const [access, setAccess] = useState<'checking' | 'login' | 'in' | 'failed'>('checking');
  useEffect(() => {
    getApi().then((api) => api.isAdmin()).then((ok) => setAccess(ok ? 'in' : 'login'), () => setAccess('failed'));
  }, []);

  if (access === 'checking') return <p className="grid min-h-screen place-items-center"><Loader2 className="animate-spin" aria-label="Loading" /></p>;
  if (access === 'failed') return <p className="wrap py-20 text-lg">We couldn't reach the booking system. Check your connection and reload the page.</p>;
  if (access === 'login') return <Login onIn={() => setAccess('in')} />;
  return <Orders onOut={() => setAccess('login')} />;
}

function Login({ onIn }: { onIn: () => void }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      if (await (await getApi()).signIn(email, password)) onIn();
      else setError("That email and password don't match an owner account.");
    } catch (err) {
      setError(errorText(err));
    } finally {
      setBusy(false);
    }
  };
  return (
    <main className="mx-auto max-w-sm px-5 py-16">
      <Logo />
      <h1 className="display mt-10 text-3xl">Owner sign in</h1>
      <form onSubmit={submit} className="mt-6 space-y-4">
        <label className="block font-semibold">Email
          <input className="field mt-2" type="email" autoComplete="username" required value={email} onChange={(e) => setEmail(e.target.value)} />
        </label>
        <label className="block font-semibold">Password
          <input className="field mt-2" type="password" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} />
        </label>
        {error && <p role="alert" className="font-semibold text-amber-300">{error}</p>}
        <button className="btn-main w-full" disabled={busy}>Sign in</button>
      </form>
    </main>
  );
}

function Orders({ onOut }: { onOut: () => void }) {
  const [bookings, setBookings] = useState<Booking[] | null>(null);
  const [tab, setTab] = useState<Tab>('open');
  const [search, setSearch] = useState('');
  const [error, setError] = useState('');
  const today = todaySA();

  const refresh = useCallback(async () => {
    try {
      setBookings(await (await getApi()).listBookings());
      setError('');
    } catch (e) {
      setError(errorText(e));
    }
  }, []);
  useEffect(() => {
    void refresh();
    const onFocus = () => void refresh();
    window.addEventListener('focus', onFocus);
    return () => window.removeEventListener('focus', onFocus);
  }, [refresh]);

  const setStatus = async (b: Booking, status: Status) => {
    if (status === 'cancelled' && !window.confirm(`Cancel ${b.name}'s booking ${b.reference}? This can't be undone.`)) return;
    try {
      await (await getApi()).setStatus(b.id, status);
    } catch (e) {
      setError(errorText(e));
      return;
    }
    await refresh();
  };

  const remove = async (b: Booking) => {
    if (!window.confirm(`Delete ${b.name}'s order ${b.reference} for good?\n\nUse this for tests and mistakes. The record and any referral reward it earned are lost, and the customer can't track it. If a real customer changed their mind, choose Cancelled instead.`)) return;
    try {
      await (await getApi()).deleteBooking(b.id);
    } catch (e) {
      setError(errorText(e));
      return;
    }
    await refresh();
  };

  const shown = useMemo(() => {
    const q = search.trim().toLowerCase();
    const digits = q.replace(/\D/g, '').replace(/^27(?=\d{4})/, '0');
    const list = (bookings ?? []).filter((b) =>
      q
        ? b.name.toLowerCase().includes(q) || b.reference.toLowerCase().includes(q) || (digits.length > 2 && b.phone.includes(digits))
        : TABS[tab].test(b, today),
    );
    const order = (a: Booking, b: Booking) => a.date.localeCompare(b.date) || a.slot.localeCompare(b.slot);
    return list.sort(q || tab === 'all' ? (a, b) => order(b, a) : order);
  }, [bookings, search, tab, today]);

  return (
    <div className="min-h-screen bg-ice text-navy-900">
      {DEMO && <p className="bg-amber-300 px-4 py-2 text-center text-sm font-semibold text-navy-950">Test version. You only see bookings made in this browser. The real dashboard will ask for a password.</p>}
      <header className="bg-navy-900 text-ice">
        <div className="wrap flex flex-wrap items-center justify-between gap-3 py-3">
          <Logo />
          <div className="flex items-center gap-5">
            <a href="../" className="py-3 underline">Website</a>
            {!DEMO && (
              <button type="button" className="py-3 underline" onClick={async () => { await (await getApi()).signOut(); onOut(); }}>Sign out</button>
            )}
          </div>
        </div>
      </header>
      <main className="wrap py-8">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <h1 className="display text-4xl">Orders</h1>
          <button type="button" className="btn-line" onClick={() => void refresh()}><RefreshCw className="h-5 w-5" aria-hidden /> Refresh</button>
        </div>
        <div className="mt-6 grid gap-3 md:grid-cols-[auto_1fr]">
          <div className="grid grid-cols-4 gap-2" role="group" aria-label="Show orders">
            {(Object.keys(TABS) as Tab[]).map((t) => {
              const count = bookings?.filter((b) => TABS[t].test(b, today)).length ?? 0;
              return (
                <button key={t} type="button" aria-pressed={!search && tab === t} onClick={() => { setTab(t); setSearch(''); }}
                  className={`choice whitespace-nowrap px-2 sm:px-4 ${!search && tab === t ? '!border-navy-900 !bg-navy-900 !text-white' : ''}`}>
                  {TABS[t].label}&nbsp;<span className="tabular-nums">{count}</span>
                </button>
              );
            })}
          </div>
          <input className="field" type="search" aria-label="Search by name, phone or reference" placeholder="Search name, phone or reference" value={search} onChange={(e) => setSearch(e.target.value)} />
        </div>
        {error && <p role="alert" className="mt-5 rounded-lg bg-red-100 p-4 font-semibold text-red-900">{error}</p>}
        {bookings === null ? (
          !error && <p className="mt-10">Loading orders</p>
        ) : shown.length === 0 ? (
          <p className="mt-10 text-lg">
            {search ? 'No orders match that search.' : bookings.length === 0 ? 'No bookings yet. They appear here as soon as a customer books.' : 'Nothing here right now.'}
          </p>
        ) : (
          <ul className="mt-6 space-y-4">
            {shown.map((b) => <Order key={b.id} b={b} today={today} onStatus={setStatus} onDelete={remove} />)}
          </ul>
        )}
      </main>
    </div>
  );
}

type OrderProps = {
  b: Booking;
  today: string;
  onStatus: (b: Booking, s: Status) => Promise<void>;
  onDelete: (b: Booking) => Promise<void>;
};

function Order({ b, today, onStatus, onDelete }: OrderProps) {
  const [busy, setBusy] = useState(false);
  const run = async (action: Promise<void>) => {
    setBusy(true);
    await action;
    setBusy(false);
  };
  const change = (s: Status) => run(onStatus(b, s));
  const next = NEXT[b.status];
  const late = b.status === 'booked' && b.date < today;
  return (
    <li className="rounded-xl border-2 border-navy-200/70 bg-white p-5" data-testid="order">
      <div className="flex flex-wrap items-start justify-between gap-x-6 gap-y-3">
        <div>
          <p className="wide text-xl">{b.name}</p>
          <p><a className="underline" href={`tel:+${toInternational(b.phone)}`}>{formatPhone(b.phone)}</a>, {b.reference}</p>
        </div>
        <span className={`rounded px-3 py-1 font-semibold ${COLOUR[b.status]}`}>{LABEL[b.status]}</span>
      </div>
      <div className="mt-4 grid gap-4 md:grid-cols-[1fr_1.4fr_auto]">
        <div>
          <p className="font-semibold">{b.method === 'pickup' ? 'Pickup' : 'Drop-off'} {b.date === today ? 'today' : formatDate(b.date)}, {b.slot}</p>
          {late && <p className="font-semibold text-red-700">Hasn't arrived yet</p>}
          {b.address && <p>{b.address}</p>}
        </div>
        <div>
          <ul>
            {quote(b.items, false).lines.map((l) => (
              <li key={l.service.id}><span className="font-semibold tabular-nums">{l.quantity} x</span> {l.service.name}</li>
            ))}
          </ul>
          {b.notes && <p className="mt-1 whitespace-pre-line border-l-4 border-electric-400 pl-3">{b.notes}</p>}
        </div>
        <div className="md:text-right">
          <p className="display text-2xl tabular-nums">{rand(b.total)}</p>
          {b.discount > 0 && <p className="text-sm">after {rand(b.discount)} referral discount</p>}
          {b.method === 'pickup' && <p className="text-sm">plus pickup fee</p>}
        </div>
      </div>
      <div className="mt-5 flex flex-wrap items-center gap-3 border-t border-navy-100 pt-4">
        {next && (
          <button type="button" disabled={busy} className="btn bg-navy-900 text-white hover:bg-navy-700" onClick={() => change(next)}>
            Mark as {LABEL[next].toLowerCase()}
          </button>
        )}
        <a className="btn-whatsapp" href={whatsappCustomer(b)} target="_blank" rel="noreferrer">
          <MessageCircle className="h-5 w-5" aria-hidden /> Message
        </a>
        {b.status !== 'cancelled' && (
          <label className="flex items-center gap-2 text-sm sm:ml-auto">Change to
            <select className="field w-auto py-2" value={b.status} disabled={busy} onChange={(e) => change(e.target.value as Status)}>
              {[...STATUSES, ...(b.status === 'collected' ? [] : (['cancelled'] as const))].map((s) => <option key={s} value={s}>{LABEL[s]}</option>)}
            </select>
          </label>
        )}
        <button type="button" disabled={busy} className={`flex items-center gap-2 px-2 py-3 font-semibold text-red-700 hover:underline ${b.status === 'cancelled' ? 'ml-auto' : 'ml-auto sm:ml-0'}`} onClick={() => run(onDelete(b))}>
          <Trash2 className="h-5 w-5" aria-hidden /> Delete
        </button>
      </div>
    </li>
  );
}
