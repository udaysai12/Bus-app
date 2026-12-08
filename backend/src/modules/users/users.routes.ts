import { Router } from 'express';
import { requireAuth } from '../../middlewares/auth';
import { validateRequest } from '../../middlewares/validate';
import * as controller from './users.controller';
import { updateMeSchema, uploadAvatarSchema } from './users.schema';

const router = Router();

router.use(requireAuth);
router.get('/me', controller.getMe);
router.patch('/me', validateRequest({ body: updateMeSchema }), controller.updateMe);
router.post('/me/avatar', validateRequest({ body: uploadAvatarSchema }), controller.uploadAvatar);
router.delete('/me/avatar', controller.removeAvatar);
router.delete('/me', controller.deleteMe);

export default router;
