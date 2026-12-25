import { createClient } from '@supabase/supabase-js';
import { ApiError, ERROR_TEXT, type Api, type Booking, type ErrorCode } from './types';

const PUBLIC_ERRORS = Object.keys(ERROR_TEXT);

const toApiError = (e: { message: string }) =>
  new ApiError(PUBLIC_ERRORS.includes(e.message) ? (e.message as ErrorCode) : 'network');

export function createSupabaseApi(): Api {
  const url = import.meta.env.VITE_SUPABASE_URL as string | undefined;
  const key = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;
  if (!url || !key) throw new Error('VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY are not set. See SETUP.md.');
  const db = createClient(url, key);

  const call = async <T>(fn: string, args: Record<string, unknown>): Promise<T> => {
    const { data, error } = await db.rpc(fn, args);
    if (error) throw toApiError(error);
    return data as T;
  };

  const isAdmin = async () => {
    const { data } = await db.auth.getSession();
    return data.session ? call<boolean>('is_admin', {}) : false;
  };

  return {
    needsLogin: true,
    getAvailability: (date) => call('get_availability', { p_date: date }),
    checkCode: (code, phone) => call('check_code', { p_code: code, p_phone: phone }),
    createBooking: (b) =>
      call('create_booking', {
        p_name: b.name, p_phone: b.phone, p_date: b.date, p_slot: b.slot, p_method: b.method,
        p_address: b.address, p_pairs: b.pairs, p_materials: b.materials, p_services: b.services,
        p_notes: b.notes, p_code: b.code,
      }),
    track: (reference, phone) => call('track_booking', { p_reference: reference, p_phone: phone }),

    isAdmin,
    async signIn(email, password) {
      const { error } = await db.auth.signInWithPassword({ email, password });
      if (error) {
        if (error.status === undefined || error.status === 0 || error.status >= 500) throw new ApiError('network');
        return false;
      }
      if (await isAdmin()) return true;
      await db.auth.signOut();
      return false;
    },
    async signOut() {
      await db.auth.signOut();
    },
    async listBookings() {
      const { data, error } = await db
        .from('bookings')
        .select(
          'id, reference, status, name:client_name, phone, date:booking_date, slot, method, address, pairs, materials, services, notes, subtotal, discount, total, createdAt:created_at',
        )
        .order('booking_date', { ascending: false })
        .limit(1000);
      if (error) throw toApiError(error);
      return data as Booking[];
    },
    setStatus: (id, status) => call('set_booking_status', { p_id: id, p_status: status }),
  };
}
