import { Router, NextFunction, Request, Response } from 'express';
import { IncidentStatus } from '@prisma/client';
import { prisma } from '../../config/prisma';
import { redisCache } from '../../config/redis';
import {
  getScopedOperatorId,
  requireAdmin,
  requireAuth,
} from '../../middlewares/auth';
import { sendSuccess, NotFoundError } from '../../utils/apiResponse';
import { storageService } from '../../config/r2';
import * as adminService from './admin.service';
import * as pricingService from '../pricing/pricing.service';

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

router.get('/buses', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const scopedOp = getScopedOperatorId(req.user);
    const data = await prisma.bus.findMany({
      where: { deletedAt: null, ...(scopedOp ? { operatorId: scopedOp } : {}) },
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
        stops: { include: { station: true }, orderBy: { stopOrder: 'asc' } },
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

router.get('/stations', async (_req: Request, res: Response, next: NextFunction) => {
  try {
    const data = await prisma.busStation.findMany({
      include: { city: true },
      orderBy: { name: 'asc' },
    });
    sendSuccess(res, data, 'Bus stations retrieved');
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

router.get('/schedules', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const scopedOp = getScopedOperatorId(req.user);
    const data = await prisma.busSchedule.findMany({
      where: scopedOp ? { bus: { operatorId: scopedOp } } : undefined,
      include: {
        bus: { include: { operator: true } },
        route: { include: { originCity: true, destinationCity: true } },
        assignments: {
          where: { isActive: true },
          include: {
            conductor: {
              select: {
                id: true,
                phone: true,
                email: true,
                profile: { select: { fullName: true } },
                staffProfile: { select: { staffCode: true } },
              },
            },
            driver: {
              select: {
                id: true,
                phone: true,
                email: true,
                profile: { select: { fullName: true } },
                staffProfile: { select: { staffCode: true, licenseNumber: true } },
              },
            },
          },
        },
        seatBlocks: { where: { status: 'ACTIVE' } },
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
    const data = await adminService.saveVisualSeatLayout(req.body);
    sendSuccess(res, data, 'Seat layout saved', 201);
  } catch (err) {
    next(err);
  }
});

router.put('/seat-layouts/:layoutId', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const data = await adminService.saveVisualSeatLayout({
      ...req.body,
      id: String(req.params.layoutId),
    });
    sendSuccess(res, data, 'Seat layout updated');
  } catch (err) {
    next(err);
  }
});

router.put('/routes/:routeId/stops', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const data = await adminService.updateRouteStops(String(req.params.routeId), req.body);
    await Promise.all([redisCache.delByPrefix('locations:'), redisCache.delByPrefix('search:')]);
    sendSuccess(res, data, 'Route stops updated');
  } catch (err) {
    next(err);
  }
});

router.post('/schedules/:scheduleId/seat-blocks', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const data = await adminService.blockScheduleSeats(
      String(req.params.scheduleId),
      req.body,
      req.user!.sub
    );
    sendSuccess(res, data, 'Seats blocked by admin', 201);
  } catch (err) {
    next(err);
  }
});

router.delete('/seat-blocks/:blockId', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const data = await adminService.releaseSeatBlock(String(req.params.blockId));
    sendSuccess(res, data, 'Seat block released');
  } catch (err) {
    next(err);
  }
});

router.post('/schedules/:scheduleId/replace-bus', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const data = await adminService.replaceScheduleBus(
      String(req.params.scheduleId),
      String(req.body.newBusId),
      String(req.body.reason ?? 'Operational reassignment'),
      req.user!.sub
    );
    sendSuccess(res, data, 'Schedule bus replaced cleanly');
  } catch (err) {
    next(err);
  }
});

router.patch('/buses/:busId/photos', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const data = await adminService.updateBusPhotoManifest(
      String(req.params.busId),
      Array.isArray(req.body.photos) ? req.body.photos : []
    );
    await Promise.all([redisCache.delByPrefix('bus:'), redisCache.delByPrefix('search:')]);
    sendSuccess(res, data, 'Bus photo gallery updated');
  } catch (err) {
    next(err);
  }
});

router.get('/fare-rules', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const data = await pricingService.listFareRules(getScopedOperatorId(req.user));
    sendSuccess(res, data, 'Fare rules retrieved');
  } catch (err) {
    next(err);
  }
});

router.post('/fare-rules', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const scopedOp = getScopedOperatorId(req.user);
    const data = await pricingService.createFareRule({
      ...req.body,
      operatorId: scopedOp ?? req.body.operatorId,
    });
    sendSuccess(res, data, 'Fare rule created', 201);
  } catch (err) {
    next(err);
  }
});

router.delete('/fare-rules/:ruleId', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const data = await pricingService.deleteFareRule(String(req.params.ruleId));
    sendSuccess(res, data, 'Fare rule deleted');
  } catch (err) {
    next(err);
  }
});

router.get('/festivals', async (_req: Request, res: Response, next: NextFunction) => {
  try {
    const data = await pricingService.listFestivals();
    sendSuccess(res, data, 'Festival calendars retrieved');
  } catch (err) {
    next(err);
  }
});

router.post('/festivals', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const data = await pricingService.createFestival(req.body);
    sendSuccess(res, data, 'Festival pricing rule created', 201);
  } catch (err) {
    next(err);
  }
});

router.delete('/festivals/:id', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const data = await pricingService.deleteFestival(String(req.params.id));
    sendSuccess(res, data, 'Festival rule deleted');
  } catch (err) {
    next(err);
  }
});

router.post('/schedules/:scheduleId/assign-crew', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const data = await adminService.assignScheduleCrew(
      String(req.params.scheduleId),
      {
        conductorId: req.body.conductorId,
        driverId: req.body.driverId,
      },
      req.user!.sub
    );
    sendSuccess(res, data, 'Schedule crew assigned');
  } catch (err) {
    next(err);
  }
});

router.get('/drivers', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const data = await adminService.listStaffByRole('DRIVER', getScopedOperatorId(req.user));
    sendSuccess(res, data, 'Drivers retrieved');
  } catch (err) {
    next(err);
  }
});

router.post('/drivers', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const data = await adminService.createStaffMember(
      { ...req.body, role: 'DRIVER', operatorId: getScopedOperatorId(req.user) ?? req.body.operatorId },
      req.user!.sub
    );
    sendSuccess(res, data, 'Driver login created', 201);
  } catch (err) {
    next(err);
  }
});

router.get('/counter-staff', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const data = await adminService.listStaffByRole('COUNTER_STAFF', getScopedOperatorId(req.user));
    sendSuccess(res, data, 'Counter staff retrieved');
  } catch (err) {
    next(err);
  }
});

router.post('/counter-staff', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const data = await adminService.createStaffMember(
      { ...req.body, role: 'COUNTER_STAFF', operatorId: getScopedOperatorId(req.user) ?? req.body.operatorId },
      req.user!.sub
    );
    sendSuccess(res, data, 'Counter staff login created', 201);
  } catch (err) {
    next(err);
  }
});

router.get('/incidents', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const data = await adminService.listTripIncidents(getScopedOperatorId(req.user));
    sendSuccess(res, data, 'Trip incidents retrieved');
  } catch (err) {
    next(err);
  }
});

router.patch('/incidents/:incidentId', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const data = await adminService.resolveTripIncident(
      String(req.params.incidentId),
      req.body.status as IncidentStatus
    );
    sendSuccess(res, data, 'Incident updated');
  } catch (err) {
    next(err);
  }
});

router.get('/fleet-telemetry', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const data = await adminService.listLiveFleetTelemetry(getScopedOperatorId(req.user));
    sendSuccess(res, data, 'Fleet telemetry retrieved');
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

router.get('/coupons', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const scopedOp = getScopedOperatorId(req.user);
    const data = await prisma.coupon.findMany({
      where: scopedOp ? { OR: [{ operatorId: scopedOp }, { operatorId: null }] } : undefined,
      include: { operator: { select: { id: true, name: true } } },
      orderBy: { createdAt: 'desc' },
    });
    sendSuccess(res, data, 'All coupons retrieved');
  } catch (err) {
    next(err);
  }
});

router.post('/coupons', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const scopedOp = getScopedOperatorId(req.user);
    const data = await prisma.coupon.create({
      data: {
        code: String(req.body.code).trim().toUpperCase(),
        title: String(req.body.title).trim(),
        description: String(req.body.description ?? req.body.title).trim(),
        discountType: req.body.discountType === 'PERCENTAGE' ? 'PERCENTAGE' : 'FLAT',
        discountValue: Number(req.body.discountValue) || 100,
        minBookingAmount: Number(req.body.minBookingAmount ?? 0),
        maxDiscount: req.body.maxDiscount ? Number(req.body.maxDiscount) : null,
        validFrom: new Date(req.body.validFrom),
        validUntil: new Date(req.body.validUntil),
        usageLimit: Math.max(1, Number(req.body.usageLimit) || 1000),
        perUserLimit: Math.max(0, Number(req.body.perUserLimit ?? 1)),
        maxTotalBudget: req.body.maxTotalBudget ? Number(req.body.maxTotalBudget) : null,
        firstBookingOnly: Boolean(req.body.firstBookingOnly),
        operatorId: scopedOp ?? (req.body.operatorId ? String(req.body.operatorId) : null),
        routeId: req.body.routeId ? String(req.body.routeId) : null,
        channel: req.body.channel ? req.body.channel : null,
        seatType: req.body.seatType ? req.body.seatType : null,
        isActive: req.body.isActive !== false,
      },
      include: { operator: { select: { id: true, name: true } } },
    });
    await Promise.all([redisCache.del('coupons:active'), redisCache.del('coupons:active:v2')]);
    sendSuccess(res, data, 'Coupon created', 201);
  } catch (err) {
    next(err);
  }
});

router.patch('/coupons/:couponId', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const couponId = String(req.params.couponId);
    const data = await prisma.coupon.update({
      where: { id: couponId },
      data: {
        ...(req.body.isActive !== undefined ? { isActive: Boolean(req.body.isActive) } : {}),
        ...(req.body.usageLimit !== undefined
          ? { usageLimit: Math.max(1, Number(req.body.usageLimit)) }
          : {}),
        ...(req.body.perUserLimit !== undefined
          ? { perUserLimit: Math.max(0, Number(req.body.perUserLimit)) }
          : {}),
        ...(req.body.maxTotalBudget !== undefined
          ? {
              maxTotalBudget: req.body.maxTotalBudget
                ? Number(req.body.maxTotalBudget)
                : null,
            }
          : {}),
      },
      include: { operator: { select: { id: true, name: true } } },
    });
    await Promise.all([redisCache.del('coupons:active'), redisCache.del('coupons:active:v2')]);
    sendSuccess(res, data, 'Coupon updated');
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
    await Promise.all([redisCache.del('coupons:active'), redisCache.del('coupons:active:v2')]);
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

router.post(
  '/schedules/:scheduleId/assign-conductor',
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const data = await adminService.assignConductorToSchedule(
        String(req.params.scheduleId),
        req.body?.conductorId ? String(req.body.conductorId) : null,
        req.user!.sub
      );
      sendSuccess(res, data, 'Schedule conductor assignment updated');
    } catch (err) {
      next(err);
    }
  }
);

router.get('/conductors', async (_req: Request, res: Response, next: NextFunction) => {
  try {
    const data = await adminService.listConductors();
    sendSuccess(res, data, 'Conductors retrieved');
  } catch (err) {
    next(err);
  }
});

router.post('/conductors', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const data = await adminService.createConductor(req.body, req.user!.sub);
    sendSuccess(res, data, 'Conductor login created', 201);
  } catch (err) {
    next(err);
  }
});

router.patch('/conductors/:userId', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const data = await adminService.updateConductor(
      String(req.params.userId),
      req.body,
      req.user!.sub
    );
    sendSuccess(res, data, 'Conductor account updated');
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
