import { ReservationStatus } from '@prisma/client';
import { prisma, getDatabaseErrorCode, isDatabaseConnectivityError } from '../config/prisma';
import { redisCache } from '../config/redis';
import { env } from '../config/env';
import { emitSeatEvent } from '../realtime/socket';

const MAX_BACKOFF_MS = 120_000;

let timer: NodeJS.Timeout | null = null;
let stopped = true;
let inFlight = false;
let consecutiveDbFailures = 0;

export async function releaseExpiredReservations(): Promise<number> {
  const now = new Date();
  const expired = await prisma.seatReservation.findMany({
    where: {
      status: ReservationStatus.ACTIVE,
      expiresAt: { lte: now },
    },
    select: {
      id: true,
      scheduleId: true,
      seatId: true,
    },
  });

  if (expired.length === 0) {
    return 0;
  }

  const ids = expired.map((r) => r.id);
  await prisma.seatReservation.updateMany({
    where: {
      id: { in: ids },
      status: ReservationStatus.ACTIVE,
    },
    data: { status: ReservationStatus.EXPIRED },
  });

  const bySchedule = new Map<string, string[]>();
  for (const row of expired) {
    const existing = bySchedule.get(row.scheduleId) ?? [];
    existing.push(row.seatId);
    bySchedule.set(row.scheduleId, existing);
  }

  for (const [scheduleId, seatIds] of bySchedule.entries()) {
    emitSeatEvent('seat:released', scheduleId, seatIds, { reason: 'EXPIRED' });
  }
  await redisCache.delByPrefix('search:buses:');

  return expired.length;
}

function getNextIntervalMs(): number {
  if (consecutiveDbFailures === 0) {
    return env.EXPIRY_WORKER_INTERVAL_MS;
  }
  const backoff = env.EXPIRY_WORKER_INTERVAL_MS * 2 ** Math.min(consecutiveDbFailures, 4);
  return Math.min(backoff, MAX_BACKOFF_MS);
}

function scheduleNextTick(): void {
  if (stopped) return;
  const delayMs = getNextIntervalMs();
  timer = setTimeout(() => {
    void runExpiryTick();
  }, delayMs);
  timer.unref();
}

async function runExpiryTick(): Promise<void> {
  if (stopped || inFlight) return;
  inFlight = true;
  try {
    await releaseExpiredReservations();
    if (consecutiveDbFailures > 0 && env.NODE_ENV !== 'test') {
      console.info('[ExpiryWorker] Database connection restored.');
    }
    consecutiveDbFailures = 0;
  } catch (err) {
    if (isDatabaseConnectivityError(err)) {
      consecutiveDbFailures += 1;
      const code = getDatabaseErrorCode(err) ?? 'DB_UNREACHABLE';
      const nextSeconds = Math.round(getNextIntervalMs() / 1000);
      if (env.NODE_ENV !== 'test') {
        console.warn(
          `[ExpiryWorker] Database temporarily unreachable (${code}); retrying in ${nextSeconds}s.`
        );
      }
    } else if (env.NODE_ENV !== 'test') {
      console.error('[ExpiryWorker] Failed to release expired reservations:', err);
    }
  } finally {
    inFlight = false;
    scheduleNextTick();
  }
}

export function startReservationExpiryWorker(): void {
  if (!stopped) return;
  stopped = false;
  consecutiveDbFailures = 0;
  scheduleNextTick();
}

export function stopReservationExpiryWorker(): void {
  stopped = true;
  consecutiveDbFailures = 0;
  if (timer) {
    clearTimeout(timer);
    timer = null;
  }
}
