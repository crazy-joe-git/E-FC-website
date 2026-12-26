import type { Items } from '@/lib/pricing';

export const STATUSES = ['booked', 'received', 'cleaning', 'ready', 'collected'] as const;
export type ActiveStatus = (typeof STATUSES)[number];
export type Status = ActiveStatus | 'cancelled';

export type Method = 'dropoff' | 'pickup';

export type BookingInput = {
  name: string;
  phone: string;
  date: string;
  slot: string;
  method: Method;
  address: string;
  items: Items;
  notes: string;
  code: string;
};

export type Confirmation = {
  reference: string;
  total: number;
  discount: number;
  personalCode: string;
};

export type Tracking = {
  reference: string;
  status: Status;
  date: string;
  slot: string;
  method: Method;
  items: Items;
  total: number;
  personalCode: string;
  rewards: number;
};

export type Booking = {
  id: string;
  reference: string;
  status: Status;
  name: string;
  phone: string;
  date: string;
  slot: string;
  method: Method;
  address: string;
  items: Items;
  notes: string;
  subtotal: number;
  discount: number;
  total: number;
  createdAt: string;
};

/** friend: first-booking discount. reward: the customer's own earned discount. */
export type CodeResult = 'friend' | 'reward' | 'invalid';

export type ErrorCode =
  | 'invalid_details' | 'closed' | 'slot_full' | 'bad_code' | 'too_many' | 'not_allowed' | 'network';

export class ApiError extends Error {
  constructor(public code: ErrorCode) {
    super(code);
  }
}

export const ERROR_TEXT: Record<ErrorCode, string> = {
  invalid_details: 'Something in the form is missing or not valid. Check your details and try again.',
  closed: 'That time is no longer available. Please choose another one.',
  slot_full: 'That time slot has just filled up. Please choose another one.',
  bad_code: "That code doesn't work for this number. Friend codes are for a first booking. Your own code works once you've earned a reward.",
  too_many: 'This number already has several open bookings. Message us on WhatsApp and we will help.',
  not_allowed: "You don't have access to do that.",
  network: "We couldn't reach the booking system. Check your connection and try again, or book on WhatsApp.",
};

export const errorText = (e: unknown) => ERROR_TEXT[e instanceof ApiError ? e.code : 'network'];

export interface PublicApi {
  getAvailability(date: string): Promise<string[]>;
  checkCode(code: string, phone: string): Promise<CodeResult>;
  createBooking(input: BookingInput): Promise<Confirmation>;
  /** Returns null when the reference and phone don't match a booking. */
  track(reference: string, phone: string): Promise<Tracking | null>;
}

export interface AdminApi {
  needsLogin: boolean;
  /** True when a signed-in person is on the admin list. */
  isAdmin(): Promise<boolean>;
  signIn(email: string, password: string): Promise<boolean>;
  signOut(): Promise<void>;
  listBookings(): Promise<Booking[]>;
  setStatus(id: string, status: Status): Promise<void>;
  /** Removes an order for good, such as a test. */
  deleteBooking(id: string): Promise<void>;
}

export type Api = PublicApi & AdminApi;
