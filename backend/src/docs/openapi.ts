import { env } from '../config/env';
import { swaggerComponents, swaggerTags } from './components';
import { publicPaths } from './pathsPublic';
import { bookingPaths } from './pathsBooking';
import { adminPaths } from './pathsAdmin';

const API_DESCRIPTION = [
  'Production REST & Real-Time API for **LSD Travels** (Flutter Mobile App & Next.js Admin Console).',
  '',
  '### Key Features',
  '- **Authentication:** Email/phone + password or 6-digit OTP login, JWT rotation, password reset',
  '- **Search & Seat Selection:** Multi-filter coach search, 2D/3D seat layout schemas, 10-minute concurrency-safe PostgreSQL row locks',
  '- **Checkout & Payments:** Coupon validation, idempotent booking creation, Mock & Razorpay HMAC verification, PDF e-ticket generation',
  '- **Cancellations & Admin:** Slab-based full/partial refunds, fleet & schedule CRUD, offer management, broadcasts & analytics',
  '',
  '### Real-Time Socket.IO Events',
  '- **Client -> Server:** `schedule:join` (`scheduleId`), `schedule:leave` (`scheduleId`)',
  '- **Server -> Room (`schedule:<id>`):** `seat:locked` (`{ scheduleId, seatIds, expiresAt, lockedByUserId }`), `seat:booked` (`{ scheduleId, seatIds, bookingId }`), `seat:released` (`{ scheduleId, seatIds, reason }`)',
  '- **Server -> User (`user:<id>`):** `notification:new`',
].join('\n');

export const openApiDocument = {
  openapi: '3.0.3',
  info: {
    title: 'LSD Travels Bus Booking API',
    version: '1.0.0',
    description: API_DESCRIPTION,
  },
  servers: [
    {
      url: env.API_PREFIX,
      description: 'Current Server (relative)',
    },
    {
      url: `http://localhost:${env.PORT}${env.API_PREFIX}`,
      description: 'Local Development Server',
    },
    {
      url: `https://bus-app-8xz6.onrender.com${env.API_PREFIX}`,
      description: 'Production Render Server',
    },
  ],
  tags: swaggerTags,
  components: swaggerComponents,
  paths: {
    ...publicPaths,
    ...bookingPaths,
    ...adminPaths,
  },
};
