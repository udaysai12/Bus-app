import { Router } from 'express';
import { optionalAuth, requireAuth } from '../../middlewares/auth';
import * as controller from './locations.controller';

const router = Router();

router.get('/search', controller.search);
router.get('/popular', controller.popular);
router.get('/recent', optionalAuth, controller.recent);
router.post('/recent', requireAuth, controller.saveRecent);

export default router;
