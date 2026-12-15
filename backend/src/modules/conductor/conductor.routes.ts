import { Router, NextFunction, Request, Response } from 'express';
import { requireAuth, requireConductor } from '../../middlewares/auth';
import { validateRequest } from '../../middlewares/validate';
import { sendSuccess } from '../../utils/apiResponse';
import {
  destinationAlertSchema,
  updateBoardingSchema,
  updateLuggageStatusSchema,
  verifyLuggageQrSchema,
  verifyQrSchema,
} from './conductor.schema';
import * as conductorService from './conductor.service';

const router = Router();
router.use(requireAuth, requireConductor);

router.get('/trips', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const data = await conductorService.listAssignedTrips(req.user!.sub);
    sendSuccess(res, data, 'Assigned conductor trips retrieved');
  } catch (err) {
    next(err);
  }
});

router.get('/trips/:scheduleId/overview', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const data = await conductorService.getTripOverview(
      req.user!.sub,
      String(req.params.scheduleId)
    );
    sendSuccess(res, data, 'Conductor trip overview retrieved');
  } catch (err) {
    next(err);
  }
});

router.post(
  '/tickets/verify-qr',
  validateRequest({ body: verifyQrSchema }),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const data = await conductorService.verifyTicketQr(req.user!.sub, req.body);
      sendSuccess(res, data, 'Ticket verification completed');
    } catch (err) {
      next(err);
    }
  }
);

router.post(
  '/boarding',
  validateRequest({ body: updateBoardingSchema }),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const data = await conductorService.updateBoardingStatus(req.user!.sub, req.body);
      sendSuccess(res, data, 'Boarding status updated');
    } catch (err) {
      next(err);
    }
  }
);

router.post('/trips/:scheduleId/onboard-booking', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const data = await conductorService.createOnboardBooking(
      req.user!.sub,
      String(req.params.scheduleId),
      req.body
    );
    sendSuccess(res, data, 'Onboard passenger booked & checked in', 201);
  } catch (err) {
    next(err);
  }
});

router.get('/trips/:scheduleId/shift-close', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const data = await conductorService.getConductorShiftClose(
      req.user!.sub,
      String(req.params.scheduleId)
    );
    sendSuccess(res, data, 'Conductor shift close summary retrieved');
  } catch (err) {
    next(err);
  }
});

router.post(
  '/luggage/verify-qr',
  validateRequest({ body: verifyLuggageQrSchema }),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const data = await conductorService.verifyLuggageQr(req.user!.sub, req.body);
      sendSuccess(res, data, 'Luggage tag verification completed');
    } catch (err) {
      next(err);
    }
  }
);

router.post(
  '/luggage/status',
  validateRequest({ body: updateLuggageStatusSchema }),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const data = await conductorService.updateLuggageStatus(req.user!.sub, req.body);
      sendSuccess(res, data, 'Luggage status updated');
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
      const data = await conductorService.triggerDestinationAlert(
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

router.post('/sync-events', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const data = await conductorService.syncOfflineEvents(
      req.user!.sub,
      Array.isArray(req.body.events) ? req.body.events : []
    );
    sendSuccess(res, data, 'Offline sync queue processed');
  } catch (err) {
    next(err);
  }
});

export default router;
