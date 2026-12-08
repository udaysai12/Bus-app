import { Router, NextFunction, Request, Response } from 'express';
import { z } from 'zod';
import { prisma } from '../../config/prisma';
import { requireAuth } from '../../middlewares/auth';
import { validateRequest } from '../../middlewares/validate';
import { sendSuccess } from '../../utils/apiResponse';

const createReviewSchema = z.object({
  busId: z.string().uuid(),
  rating: z.coerce.number().int().min(1).max(5),
  comment: z.string().trim().max(500).optional(),
});

const router = Router();

router.get('/bus/:busId', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const reviews = await prisma.review.findMany({
      where: { busId: String(req.params.busId) },
      include: {
        user: { select: { profile: { select: { fullName: true, avatarUrl: true } } } },
      },
      orderBy: { createdAt: 'desc' },
      take: 30,
    });
    sendSuccess(res, reviews, 'Reviews retrieved');
  } catch (err) {
    next(err);
  }
});

router.post(
  '/',
  requireAuth,
  validateRequest({ body: createReviewSchema }),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const review = await prisma.$transaction(async (tx) => {
        const created = await tx.review.create({
          data: {
            userId: req.user!.sub,
            busId: req.body.busId,
            rating: req.body.rating,
            comment: req.body.comment,
          },
        });
        const agg = await tx.review.aggregate({
          where: { busId: req.body.busId },
          _avg: { rating: true },
          _count: { rating: true },
        });
        await tx.bus.update({
          where: { id: req.body.busId },
          data: {
            rating: Math.round((agg._avg.rating ?? 4.5) * 10) / 10,
            totalReviews: agg._count.rating,
          },
        });
        return created;
      });
      sendSuccess(res, review, 'Review submitted', 201);
    } catch (err) {
      next(err);
    }
  }
);

export default router;
