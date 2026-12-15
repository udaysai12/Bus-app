import { Router, NextFunction, Request, Response } from 'express';
import { IncidentType, ScheduleStatus } from '@prisma/client';
import { z } from 'zod';
import { requireAuth, requireDriver } from '../../middlewares/auth';
import { validateRequest } from '../../middlewares/validate';
import { sendSuccess } from '../../utils/apiResponse';
import * as driverService from './driver.service';

const router = Router();
router.use(requireAuth, requireDriver);

const inspectionSchema = z.object({
  odometerKm: z.coerce.number().int().min(0).optional(),
  checklist: z.record(z.boolean()),
  photoUrls: z.array(z.string()).optional(),
  notes: z.string().max(400).optional(),
  passed: z.boolean().optional(),
});

const gpsSchema = z.object({
  latitude: z.coerce.number().min(-90).max(90),
  longitude: z.coerce.number().min(-180).max(180),
  speedKmh: z.coerce.number().min(0).max(200).optional(),
  heading: z.coerce.number().min(0).max(360).optional(),
  stopName: z.string().max(120).optional(),
});

const incidentSchema = z.object({
  type: z.nativeEnum(IncidentType),
  severity: z.enum(['LOW', 'MEDIUM', 'HIGH', 'CRITICAL']).optional(),
  description: z.string().trim().min(3).max(500),
  delayMinutes: z.coerce.number().int().min(0).max(1440).optional(),
});

const destinationAlertSchema = z.object({
  mode: z.enum(['APPROACHING', 'REACHED']).optional().default('REACHED'),
  stopName: z.string().trim().max(120).optional(),
  message: z.string().trim().max(400).optional(),
});

router.get('/trips', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const data = await driverService.listDriverTrips(req.user!.sub);
    sendSuccess(res, data, 'Driver trips retrieved');
  } catch (err) {
    next(err);
  }
});

router.post(
  '/trips/:scheduleId/inspection',
  validateRequest({ body: inspectionSchema }),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const data = await driverService.submitInspection(
        req.user!.sub,
        String(req.params.scheduleId),
        req.body
      );
      sendSuccess(res, data, 'Pre-trip vehicle inspection recorded', 201);
    } catch (err) {
      next(err);
    }
  }
);

router.post('/trips/:scheduleId/status', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const status = req.body.status as ScheduleStatus;
    const data = await driverService.updateTripStatus(
      req.user!.sub,
      String(req.params.scheduleId),
      status
    );
    sendSuccess(res, data, 'Trip status updated');
  } catch (err) {
    next(err);
  }
});

router.post(
  '/trips/:scheduleId/gps',
  validateRequest({ body: gpsSchema }),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const data = await driverService.publishGpsPing(
        req.user!.sub,
        String(req.params.scheduleId),
        req.body
      );
      sendSuccess(res, data, 'GPS location updated', 201);
    } catch (err) {
      next(err);
    }
  }
);

router.post(
  '/trips/:scheduleId/incidents',
  validateRequest({ body: incidentSchema }),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const data = await driverService.reportTripIncident(
        req.user!.sub,
        String(req.params.scheduleId),
        req.body
      );
      sendSuccess(res, data, 'Trip incident reported', 201);
    } catch (err) {
      next(err);
    }
  }
);

router.post(
  '/trips/:scheduleId/destination-alert',
  validateRequest({ body: destinationAlertSchema }),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const data = await driverService.sendDestinationAlert(
        req.user!.sub,
        String(req.params.scheduleId),
        req.body
      );
      sendSuccess(res, data, 'Destination reach alert sent to passengers', 201);
    } catch (err) {
      next(err);
    }
  }
);

export default router;
