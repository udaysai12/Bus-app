import { z } from 'zod';

export const reserveSeatsSchema = z.object({
  seatIds: z.array(z.string().uuid()).min(1).max(6),
  idempotencyKey: z.string().min(6).max(128).optional(),
  fromStopOrder: z.coerce.number().int().min(1).optional(),
  toStopOrder: z.coerce.number().int().min(2).optional(),
});
