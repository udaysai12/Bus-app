import { Router } from 'express';
import { requireAuth } from '../../middlewares/auth';
import { validateRequest } from '../../middlewares/validate';
import * as controller from './passengers.controller';
import { createPassengerSchema, updatePassengerSchema } from './passengers.schema';

const router = Router();

router.use(requireAuth);
router.get('/', controller.list);
router.post('/', validateRequest({ body: createPassengerSchema }), controller.create);
router.patch('/:passengerId', validateRequest({ body: updatePassengerSchema }), controller.update);
router.delete('/:passengerId', controller.remove);

export default router;
