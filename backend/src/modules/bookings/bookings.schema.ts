import { z } from 'zod';
import { Gender } from '@prisma/client';

export const createBookingSchema = z.object({
  reservationId: z.string().uuid(),
  boardingPointId: z.string().uuid(),
  droppingPointId: z.string().uuid(),
  contactPhone: z.string().trim().min(8).max(20),
  contactEmail: z.string().trim().email(),
  couponCode: z.string().trim().optional(),
  idempotencyKey: z.string().min(6).max(128).optional(),
  passengers: z
    .array(
      z.object({
        seatId: z.string().uuid(),
        fullName: z.string().trim().min(2).max(100),
        age: z.coerce.number().int().min(1).max(120),
        gender: z.nativeEnum(Gender),
        passengerType: z.enum(['ADULT', 'CHILD', 'SENIOR']).default('ADULT'),
      })
    )
    .min(1)
    .max(6),
});
