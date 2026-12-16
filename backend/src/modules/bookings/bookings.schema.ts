import { z } from 'zod';
import { Gender } from '@prisma/client';

const passengerInputSchema = z.object({
  seatId: z.string().uuid(),
  fullName: z.string().trim().min(2).max(100),
  age: z.coerce.number().int().min(1).max(120),
  gender: z.nativeEnum(Gender),
  passengerType: z.enum(['ADULT', 'CHILD', 'SENIOR']).default('ADULT'),
});

export const createBookingSchema = z.object({
  reservationId: z.string().uuid(),
  boardingPointId: z.string().uuid(),
  droppingPointId: z.string().uuid(),
  contactPhone: z.string().trim().min(8).max(20),
  contactEmail: z.string().trim().email(),
  couponCode: z.string().trim().optional(),
  gstNumber: z.string().trim().max(30).optional(),
  gstCompanyName: z.string().trim().max(120).optional(),
  assistanceNotes: z.string().trim().max(400).optional(),
  insuranceOpted: z.boolean().optional().default(false),
  fareQuoteId: z.string().uuid().optional(),
  roundTripGroupId: z.string().uuid().optional(),
  idempotencyKey: z.string().min(6).max(128).optional(),
  safetyPreference: z
    .enum(['PREFER_NEAR_FEMALE', 'PREFER_WOMEN_RESERVED', 'NO_PREFERENCE'])
    .optional(),
  isCompanionBooking: z.boolean().optional(),
  passengers: z.array(passengerInputSchema).min(1).max(6),
});

export const createRoundTripSchema = z.object({
  outbound: createBookingSchema.omit({ roundTripGroupId: true }),
  returnLeg: createBookingSchema.omit({ roundTripGroupId: true }),
});

export const rescheduleBookingSchema = z.object({
  newScheduleId: z.string().uuid(),
  seatIds: z.array(z.string().uuid()).min(1).max(6),
  boardingPointId: z.string().uuid().optional(),
  droppingPointId: z.string().uuid().optional(),
});

export const createLuggageSchema = z.object({
  description: z.string().trim().max(200).optional(),
});
