import { z } from 'zod';
import { BoardingStatus } from '@prisma/client';

export const verifyQrSchema = z.object({
  scheduleId: z.string().uuid(),
  code: z.string().min(3),
  markBoarded: z.boolean().optional().default(true),
});

export const updateBoardingSchema = z.object({
  scheduleId: z.string().uuid(),
  bookingSeatIds: z.array(z.string().uuid()).min(1).max(6),
  status: z.nativeEnum(BoardingStatus),
});
