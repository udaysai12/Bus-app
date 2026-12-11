import { Router, NextFunction, Request, Response } from 'express';
import { prisma } from '../../config/prisma';
import { redisCache } from '../../config/redis';
import { requireAdmin, requireAuth } from '../../middlewares/auth';
import { sendSuccess, NotFoundError } from '../../utils/apiResponse';
import { storageService } from '../../config/r2';
import * as adminService from './admin.service';

const router = Router();
router.use(requireAuth, requireAdmin);

router.get('/dashboard', async (_req: Request, res: Response, next: NextFunction) => {
  try {
    const data = await adminService.getDashboardSummary();
    sendSuccess(res, data, 'Admin dashboard summary');
  } catch (err) {
    next(err);
  }
});

router.get('/reports', async (_req: Request, res: Response, next: NextFunction) => {
  try {
    const data = await adminService.getReports();
    sendSuccess(res, data, 'Admin reports retrieved');
  } catch (err) {
    next(err);
  }
});

router.get('/operators', async (_req: Request, res: Response, next: NextFunction) => {
  try {
    const data = await prisma.busOperator.findMany({ orderBy: { name: 'asc' } });
    sendSuccess(res, data, 'Operators retrieved');
  } catch (err) {
    next(err);
  }
});

router.post('/operators', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const data = await prisma.busOperator.create({ data: req.body });
    sendSuccess(res, data, 'Operator created', 201);
  } catch (err) {
    next(err);
  }
});

router.get('/buses', async (_req: Request, res: Response, next: NextFunction) => {
  try {
    const data = await prisma.bus.findMany({
      where: { deletedAt: null },
      include: { operator: true, seatLayout: true, amenities: true },
      orderBy: { createdAt: 'desc' },
    });
    sendSuccess(res, data, 'Buses retrieved');
  } catch (err) {
    next(err);
  }
});

router.post('/buses', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { amenities, ...busData } = req.body;
    const data = await prisma.bus.create({
      data: {
        ...busData,
        ...(Array.isArray(amenities)
          ? { amenities: { create: amenities } }
          : {}),
      },
      include: { operator: true, amenities: true },
    });
    const adminId = await adminService.resolveAdminId(req.user!.sub);
    if (adminId) await adminService.logAdminAction(adminId, 'CREATE_BUS', 'Bus', data.id);
    await Promise.all([redisCache.delByPrefix('bus:'), redisCache.delByPrefix('search:')]);
    sendSuccess(res, data, 'Bus created', 201);
  } catch (err) {
    next(err);
  }
});

router.patch('/buses/:busId', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const data = await prisma.bus.update({
      where: { id: String(req.params.busId) },
      data: req.body,
    });
    await Promise.all([
      redisCache.del(`bus:details:${req.params.busId}`),
      redisCache.delByPrefix('search:'),
      redisCache.delByPrefix('schedule:'),
    ]);
    sendSuccess(res, data, 'Bus updated');
  } catch (err) {
    next(err);
  }
});

router.delete('/buses/:busId', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const data = await prisma.bus.update({
      where: { id: String(req.params.busId) },
      data: { isActive: false, deletedAt: new Date() },
    });
    await Promise.all([
      redisCache.del(`bus:details:${req.params.busId}`),
      redisCache.delByPrefix('search:'),
      redisCache.delByPrefix('schedule:'),
    ]);
    sendSuccess(res, data, 'Bus deactivated');
  } catch (err) {
    next(err);
  }
});

router.get('/routes', async (_req: Request, res: Response, next: NextFunction) => {
  try {
    const data = await prisma.busRoute.findMany({
      include: {
        originCity: true,
        destinationCity: true,
        boardingPoints: true,
        droppingPoints: true,
      },
      orderBy: { createdAt: 'desc' },
    });
    sendSuccess(res, data, 'Routes retrieved');
  } catch (err) {
    next(err);
  }
});

router.post('/routes', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { boardingPoints, droppingPoints, ...routeData } = req.body;
    const data = await prisma.busRoute.create({
      data: {
        ...routeData,
        ...(Array.isArray(boardingPoints) ? { boardingPoints: { create: boardingPoints } } : {}),
        ...(Array.isArray(droppingPoints) ? { droppingPoints: { create: droppingPoints } } : {}),
      },
      include: { originCity: true, destinationCity: true, boardingPoints: true, droppingPoints: true },
    });
    await Promise.all([redisCache.delByPrefix('locations:'), redisCache.delByPrefix('search:')]);
    sendSuccess(res, data, 'Route created', 201);
  } catch (err) {
    next(err);
  }
});

router.get('/schedules', async (_req: Request, res: Response, next: NextFunction) => {
  try {
    const data = await prisma.busSchedule.findMany({
      include: {
        bus: { include: { operator: true } },
        route: { include: { originCity: true, destinationCity: true } },
      },
      orderBy: { departureTime: 'asc' },
    });
    sendSuccess(res, data, 'Schedules retrieved');
  } catch (err) {
    next(err);
  }
});

router.post('/schedules', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const data = await prisma.busSchedule.create({
      data: {
        ...req.body,
        departureTime: new Date(req.body.departureTime),
        arrivalTime: new Date(req.body.arrivalTime),
      },
    });
    await redisCache.delByPrefix('search:');
    sendSuccess(res, data, 'Schedule created', 201);
  } catch (err) {
    next(err);
  }
});

router.get('/seat-layouts', async (_req: Request, res: Response, next: NextFunction) => {
  try {
    const data = await prisma.seatLayout.findMany({
      include: { seats: true },
      orderBy: { name: 'asc' },
    });
    sendSuccess(res, data, 'Seat layouts retrieved');
  } catch (err) {
    next(err);
  }
});

router.post('/seat-layouts', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { seats, ...layoutData } = req.body;
    const data = await prisma.seatLayout.create({
      data: {
        ...layoutData,
        ...(Array.isArray(seats) ? { seats: { create: seats } } : {}),
      },
      include: { seats: true },
    });
    sendSuccess(res, data, 'Seat layout created', 201);
  } catch (err) {
    next(err);
  }
});

router.get('/bookings', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const pnr = req.query.pnr ? String(req.query.pnr).trim() : undefined;
    const data = await prisma.booking.findMany({
      where: pnr ? { pnr: { contains: pnr, mode: 'insensitive' } } : undefined,
      include: {
        user: { select: { email: true, phone: true, profile: { select: { fullName: true } } } },
        passengers: true,
        seats: { include: { seat: true } },
        payments: true,
        cancellations: { include: { refund: true } },
        schedule: {
          include: {
            bus: { include: { operator: true } },
            route: { include: { originCity: true, destinationCity: true } },
          },
        },
      },
      orderBy: { createdAt: 'desc' },
      take: 100,
    });
    sendSuccess(res, data, 'Admin bookings retrieved');
  } catch (err) {
    next(err);
  }
});

router.get('/coupons', async (_req: Request, res: Response, next: NextFunction) => {
  try {
    const data = await prisma.coupon.findMany({ orderBy: { createdAt: 'desc' } });
    sendSuccess(res, data, 'All coupons retrieved');
  } catch (err) {
    next(err);
  }
});

router.post('/coupons', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const data = await prisma.coupon.create({
      data: {
        ...req.body,
        code: String(req.body.code).toUpperCase(),
        validFrom: new Date(req.body.validFrom),
        validUntil: new Date(req.body.validUntil),
      },
    });
    await redisCache.del('coupons:active');
    sendSuccess(res, data, 'Coupon created', 201);
  } catch (err) {
    next(err);
  }
});

router.delete('/coupons/:couponId', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const couponId = String(req.params.couponId);
    const deleted = await prisma.$transaction(async (tx) => {
      const existing = await tx.coupon.findUnique({ where: { id: couponId } });
      if (!existing) {
        throw new NotFoundError('Coupon not found', 'COUPON_NOT_FOUND');
      }
      await tx.couponRedemption.deleteMany({ where: { couponId } });
      return tx.coupon.delete({ where: { id: couponId } });
    });
    const adminId = await adminService.resolveAdminId(req.user!.sub);
    if (adminId) {
      await adminService.logAdminAction(adminId, 'DELETE_COUPON', 'Coupon', couponId, {
        code: deleted.code,
      });
    }
    await redisCache.del('coupons:active');
    sendSuccess(res, deleted, 'Coupon deleted');
  } catch (err) {
    next(err);
  }
});

router.get('/users', async (_req: Request, res: Response, next: NextFunction) => {
  try {
    const data = await prisma.user.findMany({
      where: { deletedAt: null },
      select: {
        id: true,
        email: true,
        phone: true,
        role: true,
        isVerified: true,
        isActive: true,
        createdAt: true,
        profile: true,
        _count: { select: { bookings: true } },
      },
      orderBy: { createdAt: 'desc' },
      take: 100,
    });
    sendSuccess(res, data, 'Users retrieved');
  } catch (err) {
    next(err);
  }
});

router.post('/notifications/broadcast', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const data = await adminService.broadcastNotification(
      req.body.title,
      req.body.body,
      req.body.type ?? 'PROMO'
    );
    sendSuccess(res, data, 'Broadcast notification sent');
  } catch (err) {
    next(err);
  }
});

router.get('/support/tickets', async (_req: Request, res: Response, next: NextFunction) => {
  try {
    const data = await prisma.supportTicket.findMany({
      include: { user: { select: { email: true, phone: true, profile: { select: { fullName: true } } } } },
      orderBy: { createdAt: 'desc' },
    });
    sendSuccess(res, data, 'All support tickets retrieved');
  } catch (err) {
    next(err);
  }
});

router.patch('/support/tickets/:ticketId', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const data = await adminService.updateSupportTicketStatus(
      String(req.params.ticketId),
      req.body.status
    );
    sendSuccess(res, data, 'Ticket updated');
  } catch (err) {
    next(err);
  }
});

router.post('/assets/upload', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { filename, base64, contentType } = req.body;
    const buffer = Buffer.from(base64, 'base64');
    const uploaded = await storageService.uploadBuffer(
      `assets/${Date.now()}-${filename}`,
      buffer,
      contentType || 'image/png'
    );
    sendSuccess(res, uploaded, 'Asset uploaded', 201);
  } catch (err) {
    next(err);
  }
});

export default router;
