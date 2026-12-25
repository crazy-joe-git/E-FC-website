import { BOOKINGS_PER_SLOT, MATERIALS, MAX_OPEN_BOOKINGS, MAX_PAIRS, SERVICES } from '@/config/business';
import { openSlots } from '@/lib/dates';
import { normalizePhone } from '@/lib/phone';
import { quote } from '@/lib/pricing';
import { ApiError, type Api, type Booking, type CodeResult } from './types';

/** Test mode: the same rules as the database, stored in this browser only. */

type Reward = { ownerPhone: string; earnedBy: string; usedBy: string | null };
type StoredBooking = Booking & { usedCode: string | null };
type Data = {
  bookings: StoredBooking[];
  codes: Record<string, string>; // phone -> personal code
  rewards: Reward[];
};

const KEY = 'efc.demo.v1';
const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

const randomCode = (prefix: string, length: number) => {
  const bytes = crypto.getRandomValues(new Uint8Array(length));
  return prefix + Array.from(bytes, (b) => ALPHABET[b % ALPHABET.length]).join('');
};

const clean = (code: string) => code.trim().toUpperCase();

export function createDemoApi(storage: Pick<Storage, 'getItem' | 'setItem'>, now = () => new Date()): Api {
  const load = (): Data => {
    try {
      const raw = storage.getItem(KEY);
      if (raw) return JSON.parse(raw) as Data;
    } catch {
      // Unreadable test data: start again.
    }
    return { bookings: [], codes: {}, rewards: [] };
  };
  const save = (data: Data) => storage.setItem(KEY, JSON.stringify(data));

  const isFull = (data: Data, date: string, slot: string) =>
    data.bookings.filter((b) => b.date === date && b.slot === slot && b.status !== 'cancelled').length >=
    BOOKINGS_PER_SLOT;

  const resolveCode = (data: Data, code: string, phone: string): CodeResult => {
    const owner = Object.keys(data.codes).find((p) => data.codes[p] === clean(code));
    if (!owner) return 'invalid';
    if (owner === phone) {
      return data.rewards.some((r) => r.ownerPhone === phone && !r.usedBy) ? 'reward' : 'invalid';
    }
    return data.bookings.some((b) => b.phone === phone && b.status !== 'cancelled') ? 'invalid' : 'friend';
  };

  return {
    needsLogin: false,

    async getAvailability(date) {
      const data = load();
      return openSlots(date, now()).filter((slot) => !isFull(data, date, slot));
    },

    async checkCode(code, phoneInput) {
      const phone = normalizePhone(phoneInput);
      return phone ? resolveCode(load(), code, phone) : 'invalid';
    },

    async createBooking(input) {
      const data = load();
      const phone = normalizePhone(input.phone);
      const name = input.name.trim();
      const address = input.address.trim();
      const services = SERVICES.filter((s) => input.services.includes(s.id)).map((s) => s.id as string);
      const materials = MATERIALS.filter((m) => input.materials.includes(m)) as string[];
      if (
        !phone || name.length < 2 || !services.length || !materials.length ||
        !Number.isInteger(input.pairs) || input.pairs < 1 || input.pairs > MAX_PAIRS ||
        (input.method === 'pickup' && address.length < 5)
      ) {
        throw new ApiError('invalid_details');
      }
      if (!openSlots(input.date, now()).includes(input.slot)) throw new ApiError('closed');
      if (isFull(data, input.date, input.slot)) throw new ApiError('slot_full');
      const open = data.bookings.filter(
        (b) => b.phone === phone && b.status !== 'cancelled' && b.status !== 'collected',
      );
      if (open.length >= MAX_OPEN_BOOKINGS) throw new ApiError('too_many');

      const code = clean(input.code);
      const kind = code ? resolveCode(data, code, phone) : null;
      if (kind === 'invalid') throw new ApiError('bad_code');

      const price = quote(services, input.pairs, kind !== null);
      const booking: StoredBooking = {
        id: crypto.randomUUID(),
        reference: randomCode('EFC-', 6),
        status: 'booked',
        name, phone, services, materials,
        date: input.date,
        slot: input.slot,
        method: input.method,
        address: input.method === 'pickup' ? address : '',
        pairs: input.pairs,
        notes: input.notes.trim(),
        subtotal: price.subtotal,
        discount: price.discount,
        total: price.total,
        createdAt: now().toISOString(),
        usedCode: code || null,
      };
      if (kind === 'reward') {
        data.rewards.find((r) => r.ownerPhone === phone && !r.usedBy)!.usedBy = booking.id;
      }
      data.codes[phone] ??= randomCode('DRIP-', 5);
      data.bookings.push(booking);
      save(data);
      return {
        reference: booking.reference,
        total: booking.total,
        discount: booking.discount,
        personalCode: data.codes[phone],
      };
    },

    async track(reference, phoneInput) {
      const data = load();
      const phone = normalizePhone(phoneInput);
      const b = data.bookings.find((x) => x.reference === clean(reference) && x.phone === phone);
      if (!b) return null;
      return {
        reference: b.reference, status: b.status, date: b.date, slot: b.slot, method: b.method,
        pairs: b.pairs, services: b.services, total: b.total,
        personalCode: data.codes[b.phone],
        rewards: data.rewards.filter((r) => r.ownerPhone === b.phone && !r.usedBy).length,
      };
    },

    async isAdmin() { return true; },
    async signIn() { return true; },
    async signOut() {},

    async listBookings() {
      return load().bookings.sort((a, b) => b.date.localeCompare(a.date));
    },

    async setStatus(id, status) {
      const data = load();
      const b = data.bookings.find((x) => x.id === id);
      if (!b) throw new ApiError('invalid_details');
      if (b.status === status) return;
      if (b.status === 'cancelled' || (b.status === 'collected' && status === 'cancelled')) {
        throw new ApiError('not_allowed');
      }
      if (status === 'collected' && b.usedCode) {
        const owner = Object.keys(data.codes).find((p) => data.codes[p] === b.usedCode);
        if (owner && owner !== b.phone && !data.rewards.some((r) => r.earnedBy === b.id)) {
          data.rewards.push({ ownerPhone: owner, earnedBy: b.id, usedBy: null });
        }
      }
      // Undoing "collected" takes back a reward that hasn't been spent.
      if (b.status === 'collected') {
        data.rewards = data.rewards.filter((r) => r.earnedBy !== b.id || r.usedBy);
      }
      // Cancelling gives back a reward spent on this booking.
      if (status === 'cancelled') {
        for (const r of data.rewards) if (r.usedBy === b.id) r.usedBy = null;
      }
      b.status = status;
      save(data);
    },
  };
}
