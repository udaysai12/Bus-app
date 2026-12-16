import { Router } from 'express';
import { validateRequest } from '../../middlewares/validate';
import * as controller from './search.controller';
import { busSearchQuerySchema } from './search.schema';

const router = Router();

router.get('/buses/search', validateRequest({ query: busSearchQuerySchema }), controller.search);
router.get('/search/return-options', controller.roundTripOptions);
router.get('/buses/:busId', controller.busDetails);
router.get('/buses/:busId/reliability', controller.busReliability);
router.get('/schedules/:scheduleId', controller.scheduleDetails);
router.get('/schedules/:scheduleId/tracking', controller.liveTracking);

export default router;
