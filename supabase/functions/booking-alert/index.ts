// Emails the owner about a new booking. Called by the database with a one-time
// token (see the booking_alerts migration), so it needs no other login check.
// Needs one secret, set in Supabase under Edge Functions > Secrets: RESEND_API_KEY.

type Booking = {
  to: string[] | null; reference: string; name: string; phone: string; date: string; slot: string;
  method: 'dropoff' | 'pickup'; address: string; pairs: number; materials: string[]; notes: string;
  services: string[]; discount: number; total: number;
};

const DASHBOARD = 'https://crazy-joe-git.github.io/E-FC-website/admin/';
const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

const reply = (status: number, result: string) => Response.json({ result }, { status });

function secretKey(): string {
  const keys = Deno.env.get('SUPABASE_SECRET_KEYS');
  return (keys && JSON.parse(keys).default) || Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') || '';
}

async function callDatabase(name: string, token: string) {
  const key = secretKey();
  const headers: Record<string, string> = { apikey: key, 'content-type': 'application/json' };
  if (!key.startsWith('sb_')) headers.authorization = `Bearer ${key}`;
  const res = await fetch(`${Deno.env.get('SUPABASE_URL')}/rest/v1/rpc/${name}`, {
    method: 'POST', headers, body: JSON.stringify({ p_token: token }),
  });
  if (!res.ok) throw new Error(`${name} failed: ${res.status}`);
  const text = await res.text();
  return text ? JSON.parse(text) : null;
}

function emailFor(b: Booking) {
  const day = new Intl.DateTimeFormat('en-ZA', {
    weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC',
  }).format(new Date(`${b.date}T00:00:00Z`));
  const how = b.method === 'pickup' ? 'Pickup' : 'Drop-off';
  const lines = [
    `${how}: ${day}, ${b.slot}`,
    ...(b.method === 'pickup' ? [`Address: ${b.address}`] : []),
    '',
    `Name: ${b.name}`,
    `Phone: ${b.phone}`,
    `WhatsApp: https://wa.me/27${b.phone.slice(1)}`,
    '',
    `Services: ${b.services.join(', ')}`,
    `Pairs: ${b.pairs} (${b.materials.join(', ')})`,
    `Total: R${b.total}${b.discount ? ` after R${b.discount} referral discount` : ''}${b.method === 'pickup' ? ', plus the pickup fee' : ''}`,
    ...(b.notes ? ['', `Customer's notes: ${b.notes}`] : []),
    '',
    `Reference: ${b.reference}`,
    `Open the dashboard: ${DASHBOARD}`,
  ];
  return { subject: `New booking ${b.reference}: ${how.toLowerCase()} ${day}, ${b.slot}`, text: lines.join('\n') };
}

Deno.serve(async (req) => {
  if (req.method !== 'POST') return reply(405, 'not allowed');
  const token = (await req.json().catch(() => null))?.token;
  if (typeof token !== 'string' || !UUID.test(token)) return reply(400, 'bad token');

  // Checked before the token is claimed, so waiting alerts go out once the key is added.
  const resendKey = Deno.env.get('RESEND_API_KEY')?.trim();
  if (!resendKey) return reply(503, 'RESEND_API_KEY is not set');

  try {
    const booking = (await callDatabase('claim_booking_alert', token)) as Booking | null;
    if (!booking?.to?.length) return reply(200, 'nothing to send');

    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        authorization: `Bearer ${resendKey}`,
        'content-type': 'application/json',
        'idempotency-key': token, // a retry can never send the same email twice
      },
      body: JSON.stringify({ from: 'E-FC bookings <onboarding@resend.dev>', to: booking.to, ...emailFor(booking) }),
    });
    if (!res.ok) {
      const problem = (await res.json().catch(() => null))?.name ?? 'unknown';
      console.error(`Resend refused the email: ${res.status} ${problem}`);
      return reply(502, 'email not sent');
    }
    await callDatabase('finish_booking_alert', token);
    return reply(200, 'sent');
  } catch (e) {
    console.error(e instanceof Error ? e.message : 'unknown error');
    return reply(500, 'email not sent');
  }
});
