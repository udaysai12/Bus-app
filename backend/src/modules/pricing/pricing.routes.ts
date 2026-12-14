import { Router, NextFunction, Request, Response } from 'express';
import { z } from 'zod';
import { optionalAuth } from '../../middlewares/auth';
import { validateRequest } from '../../middlewares/validate';
import { sendSuccess } from '../../utils/apiResponse';
import * as pricingService from './pricing.service';

const router = Router();

const quoteSchema = z.object({
  scheduleId: z.string().uuid(),
  seatIds: z.array(z.string().uuid()).min(1).max(6),
});

router.post(
  '/quote',
  optionalAuth,
  validateRequest({ body: quoteSchema }),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const data = await pricingService.createFareQuote({
        scheduleId: req.body.scheduleId,
        seatIds: req.body.seatIds,
        userId: req.user?.sub,
      });
      sendSuccess(res, data, 'Fare quote generated', 201);
    } catch (err) {
      next(err);
    }
  }
);

router.get('/festivals', async (_req: Request, res: Response, next: NextFunction) => {
  try {
    const data = await pricingService.listFestivals();
    sendSuccess(res, data, 'Festival pricing calendars retrieved');
  } catch (err) {
    next(err);
  }
});

export default router;
