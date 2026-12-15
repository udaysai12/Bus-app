import { Router, NextFunction, Request, Response } from 'express';
import { z } from 'zod';
import { env } from '../../config/env';
import { prisma } from '../../config/prisma';
import { requireAuth } from '../../middlewares/auth';
import { validateRequest } from '../../middlewares/validate';
import { NotFoundError, sendSuccess } from '../../utils/apiResponse';
import { sendTestDestinationAlertToUser } from './destinationAlert.service';
import { isFcmConfigured } from './fcm.service';
import {
  checkAndNotifyMultiBookingDiscount,
  sendRecommendedTripNotification,
} from './promoNotification.service';

const testAlertSchema = z.object({
  mode: z.enum(['APPROACHING', 'REACHED']).optional().default('REACHED'),
  stopName: z.string().trim().max(120).optional(),
  message: z.string().trim().max(400).optional(),
});

const router = Router();
router.use(requireAuth);

router.get('/push-status', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const user = await prisma.user.findUnique({
      where: { id: req.user!.sub },
      select: { fcmToken: true, notificationPref: true },
    });
    sendSuccess(
      res,
      {
        fcmEnabled: env.FCM_ENABLED,
        fcmConfigured: isFcmConfigured(),
        projectId: env.FCM_PROJECT_ID || null,
        hasDeviceToken: Boolean(user?.fcmToken),
        pushEnabled: user?.notificationPref?.pushEnabled ?? true,
        journeyReminders: user?.notificationPref?.journeyReminders ?? true,
      },
      'Push notification status retrieved'
    );
  } catch (err) {
    next(err);
  }
});

router.post(
  '/test-destination-alert',
  validateRequest({ body: testAlertSchema }),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const data = await sendTestDestinationAlertToUser(req.user!.sub, req.body);
      sendSuccess(res, data, 'Test destination alert triggered', 201);
    } catch (err) {
      next(err);
    }
  }
);

router.post('/recommendations/refresh', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const [loyalty, recommended] = await Promise.all([
      checkAndNotifyMultiBookingDiscount(req.user!.sub),
      sendRecommendedTripNotification(req.user!.sub, { force: true }),
    ]);
    sendSuccess(
      res,
      { loyalty, recommended },
      'Personalized offers and recommendations refreshed',
      201
    );
  } catch (err) {
    next(err);
  }
});

router.get('/', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const items = await prisma.notification.findMany({
      where: { userId: req.user!.sub },
      orderBy: { createdAt: 'desc' },
      take: 50,
    });
    const unreadCount = items.filter((n) => !n.isRead).length;
    sendSuccess(res, { items, unreadCount }, 'Notifications retrieved');
  } catch (err) {
    next(err);
  }
});

router.patch('/:notificationId/read', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const existing = await prisma.notification.findFirst({
      where: { id: String(req.params.notificationId), userId: req.user!.sub },
    });
    if (!existing) throw new NotFoundError('Notification not found');

    const updated = await prisma.notification.update({
      where: { id: existing.id },
      data: { isRead: true, readAt: new Date() },
    });
    sendSuccess(res, updated, 'Notification marked as read');
  } catch (err) {
    next(err);
  }
});

router.patch('/read-all', async (req: Request, res: Response, next: NextFunction) => {
  try {
    await prisma.notification.updateMany({
      where: { userId: req.user!.sub, isRead: false },
      data: { isRead: true, readAt: new Date() },
    });
    sendSuccess(res, { markedAll: true }, 'All notifications marked as read');
  } catch (err) {
    next(err);
  }
});

export default router;
