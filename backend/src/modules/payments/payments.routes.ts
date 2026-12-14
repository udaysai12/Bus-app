import { Router, NextFunction, Request, Response } from 'express';
import { requireAuth } from '../../middlewares/auth';
import { validateRequest } from '../../middlewares/validate';
import { sendSuccess } from '../../utils/apiResponse';
import { createPaymentSchema, verifyPaymentSchema } from './payments.schema';
import * as paymentsService from './payments.service';

const router = Router();

router.post('/webhook', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const signature = req.header('x-razorpay-signature') ?? undefined;
    const rawBody = JSON.stringify(req.body ?? {});
    const data = await paymentsService.handlePaymentWebhook({
      rawBody,
      signature,
      body: req.body ?? {},
    });
    sendSuccess(res, data, 'Webhook processed');
  } catch (err) {
    next(err);
  }
});

router.use(requireAuth);

router.post(
  '/create',
  validateRequest({ body: createPaymentSchema }),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const data = await paymentsService.createPaymentOrder(
        req.user!.sub,
        req.body.bookingId,
        req.body.provider
      );
      sendSuccess(res, data, 'Payment order created', 201);
    } catch (err) {
      next(err);
    }
  }
);

router.post(
  '/verify',
  validateRequest({ body: verifyPaymentSchema }),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const data = await paymentsService.verifyPayment(req.user!.sub, req.body);
      sendSuccess(res, data, 'Payment verification processed');
    } catch (err) {
      next(err);
    }
  }
);

router.get('/:paymentId', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const data = await paymentsService.getPaymentById(
      String(req.params.paymentId),
      req.user!.sub
    );
    sendSuccess(res, data, 'Payment details retrieved');
  } catch (err) {
    next(err);
  }
});

export default router;
