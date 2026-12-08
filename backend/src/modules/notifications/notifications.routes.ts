import { Router, NextFunction, Request, Response } from 'express';
import { prisma } from '../../config/prisma';
import { requireAuth } from '../../middlewares/auth';
import { NotFoundError, sendSuccess } from '../../utils/apiResponse';

const router = Router();
router.use(requireAuth);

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
