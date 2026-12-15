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

export const verifyLuggageQrSchema = z.object({
  scheduleId: z.string().uuid(),
  tagCode: z.string().trim().min(4),
});

export const updateLuggageStatusSchema = z.object({
  scheduleId: z.string().uuid(),
  luggageTagId: z.string().uuid(),
  status: z.enum(['CHECKED_IN', 'LOADED', 'CLAIMED', 'LOST_FOUND']),
  notes: z.string().trim().max(300).optional(),
});

export const destinationAlertSchema = z.object({
  mode: z.enum(['APPROACHING', 'REACHED']).optional().default('REACHED'),
  stopName: z.string().trim().max(120).optional(),
  message: z.string().trim().max(400).optional(),
});
