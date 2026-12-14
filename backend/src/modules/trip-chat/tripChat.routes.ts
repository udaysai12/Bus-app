import { Router, NextFunction, Request, Response } from 'express';
import { z } from 'zod';
import { requireAuth } from '../../middlewares/auth';
import { validateRequest } from '../../middlewares/validate';
import { sendSuccess } from '../../utils/apiResponse';
import * as chatService from './tripChat.service';

const sendMessageSchema = z.object({
  message: z.string().trim().min(1).max(1000),
});

const router = Router();
router.use(requireAuth);

router.get('/:bookingId/chat', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const data = await chatService.listBookingChatMessages(
      req.user!.sub,
      req.user!.role,
      String(req.params.bookingId)
    );
    sendSuccess(res, data, 'Trip chat retrieved');
  } catch (err) {
    next(err);
  }
});

router.post(
  '/:bookingId/chat',
  validateRequest({ body: sendMessageSchema }),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const data = await chatService.sendBookingChatMessage(
        req.user!.sub,
        req.user!.role,
        String(req.params.bookingId),
        req.body.message
      );
      sendSuccess(res, data, 'Message sent', 201);
    } catch (err) {
      next(err);
    }
  }
);

export default router;
