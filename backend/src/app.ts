import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import rateLimit from 'express-rate-limit';
import swaggerUi from 'swagger-ui-express';
import { env } from './config/env';
import { storageService } from './config/r2';
import { createRedisRateLimitStore, pingRedis } from './config/redis';
import { swaggerSpec } from './config/swagger';
import { errorHandler, notFoundHandler } from './middlewares/errorHandler';
import authRoutes from './modules/auth/auth.routes';
import usersRoutes from './modules/users/users.routes';
import passengersRoutes from './modules/passengers/passengers.routes';
import locationsRoutes from './modules/locations/locations.routes';
import searchRoutes from './modules/search/search.routes';
import seatReservationsRoutes from './modules/seat-reservations/seatReservations.routes';
import boardingDroppingRoutes from './modules/boarding-points/boardingDropping.routes';
import couponsRoutes from './modules/coupons/coupons.routes';
import bookingsRoutes from './modules/bookings/bookings.routes';
import paymentsRoutes from './modules/payments/payments.routes';
import cancellationsRoutes from './modules/cancellations/cancellations.routes';
import notificationsRoutes from './modules/notifications/notifications.routes';
import reviewsRoutes from './modules/reviews/reviews.routes';
import supportRoutes from './modules/support/support.routes';
import adminRoutes from './modules/admin/admin.routes';
import conductorRoutes from './modules/conductor/conductor.routes';
import counterRoutes from './modules/counter/counter.routes';
import driverRoutes from './modules/driver/driver.routes';
import financeRoutes from './modules/finance/finance.routes';
import pricingRoutes from './modules/pricing/pricing.routes';
import tripChatRoutes from './modules/trip-chat/tripChat.routes';
import * as bookingsService from './modules/bookings/bookings.service';
import { sendSuccess } from './utils/apiResponse';

export function createApp() {
  const app = express();
  app.set('trust proxy', 1);

  app.use(helmet());
  app.use(
    cors({
      origin: env.CORS_ORIGIN === '*' ? true : env.CORS_ORIGIN.split(','),
      credentials: true,
    })
  );
  app.use(express.json({ limit: '10mb' }));
  if (env.NODE_ENV !== 'test') {
    app.use(morgan('dev'));
  }

  const limiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 500,
    standardHeaders: true,
    legacyHeaders: false,
    passOnStoreError: true,
    ...(env.REDIS_URL && env.NODE_ENV !== 'test'
      ? { store: createRedisRateLimitStore('rl:api:') }
      : {}),
    handler: (_req, res) => {
      res.status(429).json({
        success: false,
        code: 'RATE_LIMIT_EXCEEDED',
        message: 'Too many requests. Please wait a moment and try again.',
      });
    },
  });
  app.use('/api', limiter);

  app.use(
    '/api/docs',
    swaggerUi.serve,
    swaggerUi.setup(swaggerSpec, {
      explorer: true,
      customSiteTitle: 'LSD Travels API Docs',
      swaggerOptions: {
        persistAuthorization: true,
        displayRequestDuration: true,
      },
    })
  );
  app.get('/api/docs.json', (_req, res) => res.json(swaggerSpec));

  app.get('/health', async (_req, res) => {
    res.json({
      success: true,
      service: 'lsd-travels-backend',
      redis: await pingRedis(),
      storage: storageService.provider,
      timestamp: new Date().toISOString(),
    });
  });

  const prefix = env.API_PREFIX;
  app.use(`${prefix}/auth`, authRoutes);
  app.use(`${prefix}/users`, usersRoutes);
  app.use(`${prefix}/passengers`, passengersRoutes);
  app.use(`${prefix}/locations`, locationsRoutes);
  app.use(prefix, searchRoutes);
  app.use(prefix, seatReservationsRoutes);
  app.use(prefix, boardingDroppingRoutes);
  app.use(prefix, couponsRoutes);
  app.use(`${prefix}/bookings`, bookingsRoutes);
  app.use(`${prefix}/bookings`, tripChatRoutes);
  app.use(`${prefix}/payments`, paymentsRoutes);
  app.use(prefix, cancellationsRoutes);
  app.use(`${prefix}/notifications`, notificationsRoutes);
  app.use(`${prefix}/reviews`, reviewsRoutes);
  app.use(`${prefix}/support`, supportRoutes);
  app.use(`${prefix}/pricing`, pricingRoutes);
  app.use(`${prefix}/counter`, counterRoutes);
  app.use(`${prefix}/driver`, driverRoutes);
  app.use(`${prefix}/admin`, financeRoutes);
  app.use(`${prefix}/admin`, adminRoutes);
  app.use(`${prefix}/conductor`, conductorRoutes);

  app.get(`${prefix}/journey-share/:token`, async (req, res, next) => {
    try {
      const data = await bookingsService.getPublicJourneyShare(String(req.params.token));
      sendSuccess(res, data, 'Journey share telemetry retrieved');
    } catch (err) {
      next(err);
    }
  });

  app.use(notFoundHandler);
  app.use(errorHandler);
  return app;
}
