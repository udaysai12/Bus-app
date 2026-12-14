import { Router, NextFunction, Request, Response } from 'express';
import { Gender } from '@prisma/client';
import { z } from 'zod';
import {
  getScopedOperatorId,
  requireAuth,
  requireCounterStaff,
} from '../../middlewares/auth';
import { validateRequest } from '../../middlewares/validate';
import { sendSuccess } from '../../utils/apiResponse';
import * as counterService from './counter.service';

const router = Router();
router.use(requireAuth, requireCounterStaff);

const counterBookingSchema = z.object({
  scheduleId: z.string().uuid(),
  counterId: z.string().uuid().optional(),
  boardingPointId: z.string().uuid(),
  droppingPointId: z.string().uuid(),
  contactPhone: z.string().trim().min(8).max(20),
  contactEmail: z.string().trim().email().optional(),
  paymentMethod: z.enum(['CASH', 'UPI', 'CARD']).default('CASH'),
  fromStopOrder: z.coerce.number().int().min(1).optional(),
  toStopOrder: z.coerce.number().int().min(2).optional(),
  passengers: z
    .array(
      z.object({
        seatId: z.string().uuid(),
        fullName: z.string().trim().min(2).max(100),
        age: z.coerce.number().int().min(1).max(120),
        gender: z.nativeEnum(Gender),
        passengerType: z.enum(['ADULT', 'CHILD', 'SENIOR']).optional(),
      })
    )
    .min(1)
    .max(6),
});

router.post(
  '/bookings',
  validateRequest({ body: counterBookingSchema }),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const data = await counterService.createCounterBooking(
        req.user!.sub,
        getScopedOperatorId(req.user),
        req.body
      );
      sendSuccess(res, data, 'Counter ticket issued & confirmed', 201);
    } catch (err) {
      next(err);
    }
  }
);

router.get('/shift-summary', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const data = await counterService.getCounterShiftSummary(
      req.user!.sub,
      getScopedOperatorId(req.user)
    );
    sendSuccess(res, data, 'Counter shift summary retrieved');
  } catch (err) {
    next(err);
  }
});

export default router;
