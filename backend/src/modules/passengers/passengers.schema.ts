import { z } from 'zod';
import { Gender } from '@prisma/client';

export const createPassengerSchema = z.object({
  fullName: z.string().trim().min(2).max(100),
  age: z.coerce.number().int().min(1).max(120),
  gender: z.nativeEnum(Gender),
  passengerType: z.enum(['ADULT', 'CHILD', 'SENIOR']).default('ADULT'),
  isDefault: z.boolean().default(false),
});

export const updatePassengerSchema = createPassengerSchema.partial();
