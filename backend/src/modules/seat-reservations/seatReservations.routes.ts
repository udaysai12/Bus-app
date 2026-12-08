import { Router } from 'express';
import { optionalAuth, requireAuth } from '../../middlewares/auth';
import { validateRequest } from '../../middlewares/validate';
import * as controller from './seatReservations.controller';
import { reserveSeatsSchema } from './seatReservations.schema';

const router = Router();

router.get('/schedules/:scheduleId/seats', optionalAuth, controller.getSeats);
router.post(
  '/schedules/:scheduleId/reservations',
  requireAuth,
  validateRequest({ body: reserveSeatsSchema }),
  controller.reserve
);
router.get('/reservations/:reservationId', requireAuth, controller.getOne);
router.delete('/reservations/:reservationId', requireAuth, controller.remove);

export default router;
