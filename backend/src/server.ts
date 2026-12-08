import http from 'http';
import { createApp } from './app';
import { env } from './config/env';
import { disconnectPrisma } from './config/prisma';
import { disconnectRedis, initRedis } from './config/redis';
import { initSocket } from './realtime/socket';
import {
  startReservationExpiryWorker,
  stopReservationExpiryWorker,
} from './workers/reservationExpiry.worker';

const app = createApp();
const server = http.createServer(app);

initSocket(server);
initRedis();
startReservationExpiryWorker();

server.listen(env.PORT, () => {
  console.log(`LSD Travels API running on http://localhost:${env.PORT}${env.API_PREFIX}`);
  console.log(`Swagger docs available at http://localhost:${env.PORT}/api/docs`);
});

async function shutdown(signal: string) {
  console.log(`Received ${signal}, shutting down gracefully...`);
  stopReservationExpiryWorker();
  server.close(async () => {
    await Promise.all([disconnectPrisma(), disconnectRedis()]);
    process.exit(0);
  });
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));

process.on('unhandledRejection', (reason) => {
  console.error('[UnhandledRejection]', reason);
});

process.on('uncaughtException', (err) => {
  console.error('[UncaughtException]', err);
  shutdown('UNCAUGHT_EXCEPTION').catch(() => process.exit(1));
});
