import { Router } from 'express';
import { requireAuth } from '../../middlewares/auth';
import { validateRequest } from '../../middlewares/validate';
import * as controller from './bookings.controller';
import { createBookingSchema } from './bookings.schema';

const router = Router();
router.use(requireAuth);

router.post('/', validateRequest({ body: createBookingSchema }), controller.create);
router.get('/', controller.list);
router.get('/:bookingId', controller.details);
router.get('/:bookingId/ticket', controller.ticket);

export default router;
