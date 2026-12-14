import crypto from 'crypto';
import { env } from '../config/env';

export interface QrTokenPayload {
  bookingId: string;
  pnr: string;
  scheduleId: string;
}

const TOKEN_PREFIX = 'lsdqr';

function signDigest(encodedPayload: string): string {
  return crypto
    .createHmac('sha256', env.JWT_ACCESS_SECRET)
    .update(encodedPayload)
    .digest('hex');
}

export function signBookingQrToken(payload: QrTokenPayload): string {
  const encoded = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const signature = signDigest(encoded);
  return `${TOKEN_PREFIX}.${encoded}.${signature}`;
}

export function verifyBookingQrToken(token: string): QrTokenPayload | null {
  const trimmed = token.trim();
  const parts = trimmed.split('.');
  if (parts.length !== 3 || parts[0] !== TOKEN_PREFIX) {
    return null;
  }

  const [, encoded, providedSig] = parts;
  if (!encoded || !providedSig) return null;

  const expectedSig = signDigest(encoded);
  const a = Buffer.from(providedSig, 'utf8');
  const b = Buffer.from(expectedSig, 'utf8');
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    return null;
  }

  try {
    const parsed = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8')) as Partial<QrTokenPayload>;
    if (
      typeof parsed.bookingId === 'string' &&
      typeof parsed.pnr === 'string' &&
      typeof parsed.scheduleId === 'string'
    ) {
      return {
        bookingId: parsed.bookingId,
        pnr: parsed.pnr,
        scheduleId: parsed.scheduleId,
      };
    }
    return null;
  } catch {
    return null;
  }
}
