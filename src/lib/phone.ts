/** Returns a South African number as 0XXXXXXXXX, or null if it isn't one. */
export function normalizePhone(input: string): string | null {
  let digits = input.replace(/\D/g, '');
  if (digits.startsWith('27') && digits.length === 11) digits = `0${digits.slice(2)}`;
  return /^0[1-8]\d{8}$/.test(digits) ? digits : null;
}

export const toInternational = (phone: string) => `27${phone.slice(1)}`;

export const formatPhone = (phone: string) => phone.replace(/^(\d{3})(\d{3})(\d{4})$/, '$1 $2 $3');
