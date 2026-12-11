import {
  BookingSeatStatus,
  BookingStatus,
  PaymentStatus,
  ReservationStatus,
} from '@prisma/client';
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
  const staleBookingCutoff = new Date(
    now.getTime() - env.SEAT_LOCK_TTL_SECONDS * 1000
  );

  const expired = await prisma.seatReservation.findMany({
    where: {
      status: ReservationStatus.ACTIVE,
      expiresAt: { lte: now },
    },
    select: {
      id: true,
      groupId: true,
      scheduleId: true,
      seatId: true,
    },
  });

  const expiredGroupIds = Array.from(new Set(expired.map((r) => r.groupId)));

  const staleBookings = await prisma.booking.findMany({
    where: {
      status: BookingStatus.PENDING_PAYMENT,
      payments: { none: { status: PaymentStatus.SUCCESS } },
      OR: [
        ...(expiredGroupIds.length > 0
          ? [{ reservationId: { in: expiredGroupIds } }]
          : []),
        { createdAt: { lte: staleBookingCutoff } },
      ],
    },
    select: {
      id: true,
      scheduleId: true,
      seats: {
        where: { status: BookingSeatStatus.CONFIRMED },
        select: { seatId: true },
      },
    },
  });

  if (expired.length === 0 && staleBookings.length === 0) {
    return 0;
  }

  const reservationIds = expired.map((r) => r.id);
  const bookingIds = staleBookings.map((b) => b.id);

  await prisma.$transaction(async (tx) => {
    if (reservationIds.length > 0) {
      await tx.seatReservation.updateMany({
        where: {
          id: { in: reservationIds },
          status: ReservationStatus.ACTIVE,
        },
        data: { status: ReservationStatus.EXPIRED },
      });
    }

    if (bookingIds.length > 0) {
      await tx.bookingSeat.updateMany({
        where: {
          bookingId: { in: bookingIds },
          status: BookingSeatStatus.CONFIRMED,
        },
        data: { status: BookingSeatStatus.CANCELLED },
      });

      await tx.booking.updateMany({
        where: {
          id: { in: bookingIds },
          status: BookingStatus.PENDING_PAYMENT,
        },
        data: { status: BookingStatus.FAILED },
      });
    }
  });

  const bySchedule = new Map<string, Set<string>>();
  for (const row of expired) {
    const set = bySchedule.get(row.scheduleId) ?? new Set<string>();
    set.add(row.seatId);
    bySchedule.set(row.scheduleId, set);
  }
  for (const booking of staleBookings) {
    const set = bySchedule.get(booking.scheduleId) ?? new Set<string>();
    for (const s of booking.seats) {
      set.add(s.seatId);
    }
    bySchedule.set(booking.scheduleId, set);
  }

  for (const [scheduleId, seatIdSet] of bySchedule.entries()) {
    const seatIds = Array.from(seatIdSet);
    if (seatIds.length > 0) {
      emitSeatEvent('seat:released', scheduleId, seatIds, { reason: 'EXPIRED' });
    }
  }
  await redisCache.delByPrefix('search:buses:');

  return expired.length + staleBookings.length;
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
