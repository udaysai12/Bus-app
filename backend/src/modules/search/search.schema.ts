import { z } from 'zod';

export const busSearchQuerySchema = z.object({
  originCityId: z.string().optional(),
  destinationCityId: z.string().optional(),
  origin: z.string().optional(),
  destination: z.string().optional(),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Date must be YYYY-MM-DD').optional(),
  isAc: z.enum(['true', 'false']).optional(),
  sleeper: z.enum(['true', 'false']).optional(),
  seater: z.enum(['true', 'false']).optional(),
  berthType: z.enum(['SINGLE', 'DOUBLE']).optional(),
  category: z.string().optional(),
  operatorId: z.string().optional(),
  minFare: z.coerce.number().nonnegative().optional(),
  maxFare: z.coerce.number().positive().optional(),
  minRating: z.coerce.number().min(0).max(5).optional(),
  minSeats: z.coerce.number().int().min(1).optional(),
  womenFriendly: z.enum(['true', 'false']).optional(),
  amenities: z.string().optional(),
  departureSlot: z.enum(['MORNING', 'AFTERNOON', 'EVENING', 'NIGHT']).optional(),
  arrivalSlot: z.enum(['MORNING', 'AFTERNOON', 'EVENING', 'NIGHT']).optional(),
  sortBy: z
    .enum([
      'recommended',
      'price_asc',
      'price_desc',
      'departure_asc',
      'departure_desc',
      'arrival_asc',
      'duration_asc',
      'rating_desc',
    ])
    .default('recommended'),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(20),
});
