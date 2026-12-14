import { z } from 'zod';

const safetyGenderEnum = z.enum(['FEMALE', 'MALE', 'OTHER', 'PREFER_NOT_TO_SAY']);
const safetyPreferenceEnum = z.enum([
  'PREFER_NEAR_FEMALE',
  'PREFER_WOMEN_RESERVED',
  'NO_PREFERENCE',
]);

export const reserveSeatsSchema = z.object({
  seatIds: z.array(z.string().uuid()).min(1).max(6),
  idempotencyKey: z.string().min(6).max(128).optional(),
  fromStopOrder: z.coerce.number().int().min(1).optional(),
  toStopOrder: z.coerce.number().int().min(2).optional(),
  passengerGender: safetyGenderEnum.optional(),
  passengerGenders: z.array(safetyGenderEnum).min(1).max(6).optional(),
  safetyPreference: safetyPreferenceEnum.optional(),
  isCompanionBooking: z.boolean().optional(),
});
