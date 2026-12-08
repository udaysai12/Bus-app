import { Router, NextFunction, Request, Response } from 'express';
import { requireAuth } from '../../middlewares/auth';
import { validateRequest } from '../../middlewares/validate';
import { sendSuccess } from '../../utils/apiResponse';
import * as couponsService from './coupons.service';

const router = Router();

router.get('/coupons', async (_req: Request, res: Response, next: NextFunction) => {
  try {
    const data = await couponsService.listActiveCoupons();
    sendSuccess(res, data, 'Active coupons retrieved');
  } catch (err) {
    next(err);
  }
});

router.get('/offers', async (_req: Request, res: Response, next: NextFunction) => {
  try {
    const coupons = await couponsService.listActiveCoupons();
    sendSuccess(res, coupons, 'Offers retrieved');
  } catch (err) {
    next(err);
  }
});

router.post(
  '/coupons/validate',
  requireAuth,
  validateRequest({ body: couponsService.validateCouponSchema }),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const data = await couponsService.validateCouponForUser(
        req.body.code,
        req.body.baseFare,
        req.user!.sub
      );
      sendSuccess(res, data, 'Coupon applied successfully');
    } catch (err) {
      next(err);
    }
  }
);

export default router;
