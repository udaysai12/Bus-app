import { Router } from 'express';
import { requireAuth } from '../../middlewares/auth';
import { validateRequest } from '../../middlewares/validate';
import * as controller from './bookings.controller';
import {
  createBookingSchema,
  createLuggageSchema,
  createRoundTripSchema,
  rescheduleBookingSchema,
} from './bookings.schema';

const router = Router();
router.use(requireAuth);

router.post('/', validateRequest({ body: createBookingSchema }), controller.create);
router.post('/round-trip', validateRequest({ body: createRoundTripSchema }), controller.createRoundTrip);
router.get('/', controller.list);
router.get('/:bookingId', controller.details);
router.get('/:bookingId/ticket', controller.ticket);
router.post('/:bookingId/reschedule', validateRequest({ body: rescheduleBookingSchema }), controller.reschedule);
router.post('/:bookingId/share', controller.shareJourney);
router.post('/:bookingId/luggage-tags', validateRequest({ body: createLuggageSchema }), controller.createLuggage);
router.get('/:bookingId/luggage-tags', controller.listLuggage);
router.get('/:bookingId/crew', controller.getCrew);
router.post('/:bookingId/masked-call', controller.maskedCall);
router.post('/:bookingId/resend-ticket', controller.resendTicket);

export default router;
