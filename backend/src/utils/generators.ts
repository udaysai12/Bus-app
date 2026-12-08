import crypto from 'crypto';

const ALPHANUM = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

function randomToken(length: number): string {
  const bytes = crypto.randomBytes(length);
  let out = '';
  for (let i = 0; i < length; i++) {
    out += ALPHANUM[bytes[i] % ALPHANUM.length];
  }
  return out;
}

export function generatePnr(): string {
  return `LSD${randomToken(7)}`;
}

export function generateBookingRef(): string {
  return `BK-${Date.now().toString(36).toUpperCase()}-${randomToken(4)}`;
}

export function generateCancellationRef(): string {
  return `CN-${Date.now().toString(36).toUpperCase()}-${randomToken(4)}`;
}

export function generateRefundRef(): string {
  return `RF-${Date.now().toString(36).toUpperCase()}-${randomToken(4)}`;
}

export function generateNumericOtp(digits = 6): string {
  const min = Math.pow(10, digits - 1);
  const max = Math.pow(10, digits) - 1;
  return String(crypto.randomInt(min, max + 1));
}

export function sha256(value: string): string {
  return crypto.createHash('sha256').update(value).digest('hex');
}
