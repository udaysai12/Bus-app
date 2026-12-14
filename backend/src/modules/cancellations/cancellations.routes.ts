import { Router, NextFunction, Request, Response } from 'express';
import { UserRole } from '@prisma/client';
import { requireAuth } from '../../middlewares/auth';
import { validateRequest } from '../../middlewares/validate';
import { sendSuccess } from '../../utils/apiResponse';
import {
  cancelBooking,
  cancelBookingSchema,
  getRefundStatus,
} from './cancellations.service';

const router = Router();

router.post(
  '/bookings/:bookingId/cancel',
  requireAuth,
  validateRequest({ body: cancelBookingSchema }),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const isAdmin =
        req.user!.role === UserRole.ADMIN || req.user!.role === UserRole.SUPER_ADMIN;
      const data = await cancelBooking(
        String(req.params.bookingId),
        req.user!.sub,
        req.body,
        isAdmin
      );
      sendSuccess(res, data, 'Booking cancellation processed');
    } catch (err) {
      next(err);
    }
  }
);

router.get(
  '/bookings/:bookingId/refund',
  requireAuth,
  async (req: Request, res: Response, next: NextFunction) => {
  try {
    const isAdmin =
      req.user!.role === UserRole.ADMIN || req.user!.role === UserRole.SUPER_ADMIN;
    const data = await getRefundStatus(String(req.params.bookingId), req.user!.sub, isAdmin);
    sendSuccess(res, data, 'Refund status retrieved');
  } catch (err) {
    next(err);
  }
});

export default router;
