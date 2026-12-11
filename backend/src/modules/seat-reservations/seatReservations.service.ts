import { BookingSeatStatus, ReservationStatus } from '@prisma/client';
import { v4 as uuidv4 } from 'uuid';
import { prisma } from '../../config/prisma';
import { redisCache } from '../../config/redis';
import { env } from '../../config/env';
import {
  BadRequestError,
  ConflictError,
  ForbiddenError,
  NotFoundError,
} from '../../utils/apiResponse';
import {
  emitSeatEvent,
  getActiveSoftHolds,
  getLatestPreviewAction,
} from '../../realtime/socket';

export async function getScheduleSeats(scheduleId: string, currentUserId?: string) {
  const schedule = await prisma.busSchedule.findUnique({
    where: { id: scheduleId },
    include: {
      bus: {
        include: {
          seatLayout: {
            include: {
              seats: { orderBy: [{ deck: 'asc' }, { row: 'asc' }, { column: 'asc' }] },
            },
          },
        },
      },
    },
  });

  if (!schedule) throw new NotFoundError('Bus schedule not found');

  const now = new Date();
  const [bookedSeats, activeReservations] = await Promise.all([
    prisma.bookingSeat.findMany({
      where: { scheduleId, status: BookingSeatStatus.CONFIRMED },
      select: { seatId: true },
    }),
    prisma.seatReservation.findMany({
      where: {
        scheduleId,
        status: ReservationStatus.ACTIVE,
        expiresAt: { gt: now },
      },
      select: { seatId: true, userId: true, expiresAt: true, groupId: true },
    }),
  ]);

  const bookedSet = new Set(bookedSeats.map((b) => b.seatId));
  const reservedMap = new Map(activeReservations.map((r) => [r.seatId, r]));
  const softHoldMap = getActiveSoftHolds(scheduleId);

  const seats = schedule.bus.seatLayout.seats.map((seat) => {
    const reservation = reservedMap.get(seat.id);
    const softHold = !reservation ? softHoldMap.get(seat.id) : undefined;
    let availability: 'AVAILABLE' | 'OCCUPIED' | 'LOCKED_BY_OTHER' | 'LOCKED_BY_ME' = 'AVAILABLE';
    if (bookedSet.has(seat.id)) {
      availability = 'OCCUPIED';
    } else if (reservation) {
      availability =
        currentUserId && reservation.userId === currentUserId ? 'LOCKED_BY_ME' : 'LOCKED_BY_OTHER';
    } else if (softHold) {
      availability =
        currentUserId && softHold.userId === currentUserId ? 'LOCKED_BY_ME' : 'LOCKED_BY_OTHER';
    }

    return {
      id: seat.id,
      seatNumber: seat.seatNumber,
      deck: seat.deck,
      seatType: seat.seatType,
      berthType: seat.berthType,
      genderRestriction: seat.genderRestriction,
      isWindow: seat.isWindow,
      price: Math.round(schedule.baseFare * seat.priceMultiplier),
      availability,
      lockedUntil: reservation?.expiresAt ?? (softHold ? new Date(softHold.expiresAt) : null),
      reservationGroupId:
        currentUserId && reservation?.userId === currentUserId ? reservation.groupId : null,
      layout2d: {
        row: seat.row,
        column: seat.column,
      },
      layout3d: {
        x: seat.posX,
        y: seat.posY,
        z: seat.posZ,
        rotationY: seat.rotationY,
        width: seat.width,
        height: seat.height,
        depth: seat.depth,
      },
    };
  });

  const layout = schedule.bus.seatLayout;
  return {
    scheduleId: schedule.id,
    baseFare: schedule.baseFare,
    layout: {
      id: layout.id,
      name: layout.name,
      version: layout.version,
      totalDecks: layout.totalDecks,
      rows: layout.rows,
      columns: layout.columns,
      schemaMetadata: layout.schemaMetadata,
    },
    seats,
  };
}

export async function reserveSeats(
  scheduleId: string,
  userId: string,
  seatIds: string[],
  idempotencyKey?: string
) {
  const uniqueSeatIds = Array.from(new Set(seatIds));
  if (uniqueSeatIds.length === 0 || uniqueSeatIds.length > 6) {
    throw new BadRequestError('Select between 1 and 6 seats per reservation');
  }

  const txStartedAt = Date.now();
  const now = new Date(txStartedAt);
  const expiresAt = new Date(now.getTime() + env.SEAT_LOCK_TTL_SECONDS * 1000);

  const result = await prisma.$transaction(async (tx) => {
    if (idempotencyKey) {
      const existingGroup = await tx.seatReservation.findMany({
        where: {
          scheduleId,
          userId,
          idempotencyKey,
          status: ReservationStatus.ACTIVE,
          expiresAt: { gt: now },
        },
        include: { seat: true },
      });
      if (existingGroup.length > 0) {
        return {
          reservationId: existingGroup[0].groupId,
          scheduleId,
          expiresAt: existingGroup[0].expiresAt,
          seats: existingGroup.map((r) => r.seat),
          releasedSeatIds: [] as string[],
          reused: true,
        };
      }
    }

    // Serialize concurrent reservations on the same schedule at DB row-lock level
    const lockedSchedule = await tx.$queryRaw<Array<{ id: string; bus_id: string; base_fare: number }>>`
      SELECT id, bus_id, base_fare FROM bus_schedules WHERE id = ${scheduleId} FOR UPDATE
    `;
    if (lockedSchedule.length === 0) {
      throw new NotFoundError('Bus schedule not found');
    }

    const bus = await tx.bus.findUnique({
      where: { id: lockedSchedule[0].bus_id },
      select: { seatLayoutId: true },
    });

    const validSeats = await tx.seat.findMany({
      where: { id: { in: uniqueSeatIds }, layoutId: bus?.seatLayoutId },
    });
    if (validSeats.length !== uniqueSeatIds.length) {
      throw new BadRequestError('One or more seats do not belong to this bus layout');
    }

    // Expire any stale locks and check conflicts in parallel to minimize TX latency
    await tx.seatReservation.updateMany({
      where: {
        scheduleId,
        seatId: { in: uniqueSeatIds },
        status: ReservationStatus.ACTIVE,
        expiresAt: { lte: now },
      },
      data: { status: ReservationStatus.EXPIRED },
    });

    const [confirmed, activeOther, prevUserLocks] = await Promise.all([
      tx.bookingSeat.findMany({
        where: {
          scheduleId,
          seatId: { in: uniqueSeatIds },
          status: BookingSeatStatus.CONFIRMED,
        },
        select: { seatId: true },
      }),
      tx.seatReservation.findMany({
        where: {
          scheduleId,
          seatId: { in: uniqueSeatIds },
          status: ReservationStatus.ACTIVE,
          expiresAt: { gt: now },
          userId: { not: userId },
        },
        select: { seatId: true },
      }),
      tx.seatReservation.findMany({
        where: { scheduleId, userId, status: ReservationStatus.ACTIVE },
        select: { id: true, seatId: true },
      }),
    ]);

    if (confirmed.length > 0) {
      throw new ConflictError('One or more selected seats are already booked', 'SEAT_UNAVAILABLE', {
        conflictingSeatIds: confirmed.map((c) => c.seatId),
      });
    }

    if (activeOther.length > 0) {
      throw new ConflictError(
        'One or more selected seats are temporarily reserved by another traveler',
        'SEAT_UNAVAILABLE',
        { conflictingSeatIds: activeOther.map((r) => r.seatId) }
      );
    }

    const releasedSeatIds = prevUserLocks
      .map((p) => p.seatId)
      .filter((id) => !uniqueSeatIds.includes(id));

    if (prevUserLocks.length > 0) {
      await tx.seatReservation.updateMany({
        where: { id: { in: prevUserLocks.map((p) => p.id) } },
        data: { status: ReservationStatus.RELEASED },
      });
    }

    const groupId = uuidv4();
    await tx.seatReservation.createMany({
      data: uniqueSeatIds.map((seatId) => ({
        scheduleId,
        seatId,
        userId,
        groupId,
        status: ReservationStatus.ACTIVE,
        expiresAt,
        idempotencyKey,
      })),
    });

    return {
      reservationId: groupId,
      scheduleId,
      expiresAt,
      seats: validSeats.map((s) => ({
        id: s.id,
        seatNumber: s.seatNumber,
        deck: s.deck,
        berthType: s.berthType,
        price: Math.round(lockedSchedule[0].base_fare * s.priceMultiplier),
      })),
      releasedSeatIds,
      reused: false,
    };
  }, { maxWait: 10000, timeout: 25000 });

  if (!result.reused) {
    const safeReleasedIds = result.releasedSeatIds.filter((seatId) => {
      const latest = getLatestPreviewAction(scheduleId, userId, seatId);
      return !(latest && latest.action === 'lock' && latest.at > txStartedAt);
    });
    const safeLockedIds = uniqueSeatIds.filter((seatId) => {
      const latest = getLatestPreviewAction(scheduleId, userId, seatId);
      return !(latest && latest.action === 'release' && latest.at > txStartedAt);
    });

    if (safeReleasedIds.length > 0) {
      emitSeatEvent('seat:released', scheduleId, safeReleasedIds, {
        reason: 'REPLACED',
        releasedByUserId: userId,
      });
    }
    if (safeLockedIds.length > 0) {
      emitSeatEvent('seat:locked', scheduleId, safeLockedIds, {
        expiresAt: result.expiresAt,
        lockedByUserId: userId,
      });
    }
    void redisCache.delByPrefix('search:buses:').catch(() => undefined);
  }

  return {
    reservationId: result.reservationId,
    scheduleId: result.scheduleId,
    expiresAt: result.expiresAt,
    seats: result.seats,
  };
}

export async function getReservation(reservationId: string, userId: string) {
  const rows = await prisma.seatReservation.findMany({
    where: { groupId: reservationId },
    include: { seat: true, schedule: true },
  });
  if (rows.length === 0) throw new NotFoundError('Reservation not found');
  if (rows[0].userId !== userId) throw new ForbiddenError('Not authorized for this reservation');

  return {
    reservationId,
    scheduleId: rows[0].scheduleId,
    status: rows[0].status,
    expiresAt: rows[0].expiresAt,
    seats: rows.map((r) => ({
      id: r.seat.id,
      seatNumber: r.seat.seatNumber,
      price: Math.round(r.schedule.baseFare * r.seat.priceMultiplier),
    })),
  };
}

export async function releaseReservation(reservationId: string, userId: string) {
  const txStartedAt = Date.now();
  const rows = await prisma.seatReservation.findMany({
    where: { groupId: reservationId },
    select: { id: true, userId: true, scheduleId: true, seatId: true, status: true },
  });
  if (rows.length === 0) throw new NotFoundError('Reservation not found');
  if (rows[0].userId !== userId) throw new ForbiddenError('Not authorized');

  const activeIds = rows.filter((r) => r.status === ReservationStatus.ACTIVE).map((r) => r.id);
  const releasedSeatIds = rows
    .filter((r) => r.status === ReservationStatus.ACTIVE)
    .map((r) => r.seatId);

  if (activeIds.length > 0) {
    await prisma.seatReservation.updateMany({
      where: { id: { in: activeIds } },
      data: { status: ReservationStatus.RELEASED },
    });
    const safeReleasedIds = releasedSeatIds.filter((seatId) => {
      const latest = getLatestPreviewAction(rows[0].scheduleId, userId, seatId);
      return !(latest && latest.action === 'lock' && latest.at > txStartedAt);
    });
    if (safeReleasedIds.length > 0) {
      emitSeatEvent('seat:released', rows[0].scheduleId, safeReleasedIds, {
        reason: 'USER_RELEASED',
        releasedByUserId: userId,
      });
    }
    void redisCache.delByPrefix('search:buses:').catch(() => undefined);
  }

  return { released: true, seatIds: releasedSeatIds };
}
