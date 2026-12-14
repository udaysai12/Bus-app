import { BookingSeatStatus, ReservationStatus, SeatBlockStatus } from '@prisma/client';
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
import {
  isPastBookingCutoff,
  normalizeSegmentRange,
  segmentsOverlap,
} from '../../utils/segmentOverlap';
import { computeDynamicSeatFare } from '../pricing/pricing.service';

export async function getScheduleSeats(
  scheduleId: string,
  currentUserId?: string,
  fromStopOrderInput?: number,
  toStopOrderInput?: number
) {
  const { fromStopOrder, toStopOrder } = normalizeSegmentRange(
    fromStopOrderInput,
    toStopOrderInput
  );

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
      route: {
        include: {
          stops: {
            orderBy: { stopOrder: 'asc' },
            include: { station: { select: { name: true, city: true } } },
          },
        },
      },
    },
  });

  if (!schedule) throw new NotFoundError('Bus schedule not found');

  const now = new Date();
  const [bookedSeats, activeReservations, activeBlocks, fareRules, festivals] = await Promise.all([
    prisma.bookingSeat.findMany({
      where: { scheduleId, status: BookingSeatStatus.CONFIRMED },
      select: { seatId: true, fromStopOrder: true, toStopOrder: true },
    }),
    prisma.seatReservation.findMany({
      where: {
        scheduleId,
        status: ReservationStatus.ACTIVE,
        expiresAt: { gt: now },
      },
      select: {
        seatId: true,
        userId: true,
        expiresAt: true,
        groupId: true,
        fromStopOrder: true,
        toStopOrder: true,
      },
    }),
    prisma.seatBlock.findMany({
      where: { scheduleId, status: SeatBlockStatus.ACTIVE },
      select: { seatId: true, reason: true, fromStopOrder: true, toStopOrder: true },
    }),
    prisma.fareRule.findMany({ where: { isActive: true } }),
    prisma.festivalCalendar.findMany({ where: { isActive: true } }),
  ]);

  const bookedSet = new Set(
    bookedSeats
      .filter((b) => segmentsOverlap(fromStopOrder, toStopOrder, b.fromStopOrder, b.toStopOrder))
      .map((b) => b.seatId)
  );
  const reservedMap = new Map(
    activeReservations
      .filter((r) => segmentsOverlap(fromStopOrder, toStopOrder, r.fromStopOrder, r.toStopOrder))
      .map((r) => [r.seatId, r])
  );
  const blockedMap = new Map(
    activeBlocks
      .filter((bl) => segmentsOverlap(fromStopOrder, toStopOrder, bl.fromStopOrder, bl.toStopOrder))
      .map((bl) => [bl.seatId, bl])
  );
  const softHoldMap = getActiveSoftHolds(scheduleId);

  const bookableSeats = schedule.bus.seatLayout.seats.filter((s) => s.objectType === 'SEAT');
  const occupancyPct = (bookedSet.size / Math.max(1, bookableSeats.length)) * 100;

  const seats = schedule.bus.seatLayout.seats.map((seat) => {
    const reservation = reservedMap.get(seat.id);
    const blocked = blockedMap.get(seat.id);
    const softHold = !reservation && !blocked ? softHoldMap.get(seat.id) : undefined;
    let availability:
      | 'AVAILABLE'
      | 'OCCUPIED'
      | 'LOCKED_BY_OTHER'
      | 'LOCKED_BY_ME'
      | 'BLOCKED'
      | 'NON_SEAT' = 'AVAILABLE';
    if (seat.objectType !== 'SEAT') {
      availability = 'NON_SEAT';
    } else if (blocked) {
      availability = 'BLOCKED';
    } else if (bookedSet.has(seat.id)) {
      availability = 'OCCUPIED';
    } else if (reservation) {
      availability =
        currentUserId && reservation.userId === currentUserId ? 'LOCKED_BY_ME' : 'LOCKED_BY_OTHER';
    } else if (softHold) {
      availability =
        currentUserId && softHold.userId === currentUserId ? 'LOCKED_BY_ME' : 'LOCKED_BY_OTHER';
    }

    const fareDetails = computeDynamicSeatFare({
      scheduleBaseFare: schedule.baseFare,
      seatMultiplier: seat.priceMultiplier,
      seatType: seat.seatType,
      occupancyPct,
      departureTime: schedule.departureTime,
      operatorId: schedule.bus.operatorId,
      routeId: schedule.routeId,
      fareRules,
      festivals,
      now,
    });

    return {
      id: seat.id,
      seatNumber: seat.seatNumber,
      deck: seat.deck,
      seatType: seat.seatType,
      berthType: seat.berthType,
      genderRestriction: seat.genderRestriction,
      objectType: seat.objectType,
      label: seat.label,
      isWindow: seat.isWindow,
      price: fareDetails.finalFare,
      basePrice: fareDetails.baseSeatFare,
      dynamicDelta: fareDetails.dynamicDelta,
      fareBreakdown: fareDetails.adjustments,
      availability,
      blockReason: blocked?.reason ?? null,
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
    fromStopOrder,
    toStopOrder,
    pastBookingCutoff: isPastBookingCutoff(
      schedule.departureTime,
      schedule.bookingCutoffMinutes,
      now
    ),
    stops: schedule.route.stops,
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
  idempotencyKey?: string,
  fromStopOrderInput?: number,
  toStopOrderInput?: number
) {
  const uniqueSeatIds = Array.from(new Set(seatIds));
  if (uniqueSeatIds.length === 0 || uniqueSeatIds.length > 6) {
    throw new BadRequestError('Select between 1 and 6 seats per reservation');
  }
  const { fromStopOrder, toStopOrder } = normalizeSegmentRange(
    fromStopOrderInput,
    toStopOrderInput
  );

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
    const lockedSchedule = await tx.$queryRaw<
      Array<{
        id: string;
        base_fare: number;
        seat_layout_id: string;
        departure_time: Date;
        booking_cutoff_minutes: number;
        operator_id: string;
        route_id: string;
      }>
    >`
      SELECT bs.id, bs.base_fare, bs.departure_time, bs.booking_cutoff_minutes, bs.route_id, b.seat_layout_id, b.operator_id
      FROM bus_schedules bs
      JOIN buses b ON b.id = bs.bus_id
      WHERE bs.id = ${scheduleId}
      FOR UPDATE OF bs
    `;
    if (lockedSchedule.length === 0) {
      throw new NotFoundError('Bus schedule not found');
    }

    if (
      isPastBookingCutoff(
        lockedSchedule[0].departure_time,
        lockedSchedule[0].booking_cutoff_minutes,
        now
      )
    ) {
      throw new BadRequestError(
        'Online booking cutoff has passed for this trip departure',
        'BOOKING_CUTOFF_PASSED'
      );
    }

    const [validSeats, , confirmed, activeOther, activeBlocks, prevUserLocks, totalConfirmedCount, fareRules, festivals] =
      await Promise.all([
        tx.seat.findMany({
          where: {
            id: { in: uniqueSeatIds },
            layoutId: lockedSchedule[0].seat_layout_id,
            objectType: 'SEAT',
          },
        }),
        tx.seatReservation.updateMany({
          where: {
            scheduleId,
            seatId: { in: uniqueSeatIds },
            status: ReservationStatus.ACTIVE,
            expiresAt: { lte: now },
          },
          data: { status: ReservationStatus.EXPIRED },
        }),
        tx.bookingSeat.findMany({
          where: {
            scheduleId,
            seatId: { in: uniqueSeatIds },
            status: BookingSeatStatus.CONFIRMED,
          },
          select: { seatId: true, fromStopOrder: true, toStopOrder: true },
        }),
        tx.seatReservation.findMany({
          where: {
            scheduleId,
            seatId: { in: uniqueSeatIds },
            status: ReservationStatus.ACTIVE,
            expiresAt: { gt: now },
            userId: { not: userId },
          },
          select: { seatId: true, fromStopOrder: true, toStopOrder: true },
        }),
        tx.seatBlock.findMany({
          where: {
            scheduleId,
            seatId: { in: uniqueSeatIds },
            status: SeatBlockStatus.ACTIVE,
          },
          select: { seatId: true, fromStopOrder: true, toStopOrder: true, reason: true },
        }),
        tx.seatReservation.findMany({
          where: { scheduleId, userId, status: ReservationStatus.ACTIVE },
          select: { id: true, seatId: true },
        }),
        tx.bookingSeat.count({
          where: { scheduleId, status: BookingSeatStatus.CONFIRMED },
        }),
        tx.fareRule.findMany({ where: { isActive: true } }),
        tx.festivalCalendar.findMany({ where: { isActive: true } }),
      ]);

    if (validSeats.length !== uniqueSeatIds.length) {
      throw new BadRequestError('One or more seats do not belong to this bus layout');
    }

    const overlappingBlocks = activeBlocks.filter((bl) =>
      segmentsOverlap(fromStopOrder, toStopOrder, bl.fromStopOrder, bl.toStopOrder)
    );
    if (overlappingBlocks.length > 0) {
      throw new ConflictError(
        `One or more selected seats are blocked by operator (${overlappingBlocks[0].reason})`,
        'SEAT_BLOCKED',
        { conflictingSeatIds: overlappingBlocks.map((b) => b.seatId) }
      );
    }

    const overlappingConfirmed = confirmed.filter((c) =>
      segmentsOverlap(fromStopOrder, toStopOrder, c.fromStopOrder, c.toStopOrder)
    );
    if (overlappingConfirmed.length > 0) {
      throw new ConflictError('One or more selected seats are already booked', 'SEAT_UNAVAILABLE', {
        conflictingSeatIds: overlappingConfirmed.map((c) => c.seatId),
      });
    }

    const overlappingOther = activeOther.filter((r) =>
      segmentsOverlap(fromStopOrder, toStopOrder, r.fromStopOrder, r.toStopOrder)
    );
    if (overlappingOther.length > 0) {
      throw new ConflictError(
        'One or more selected seats are temporarily reserved by another traveler',
        'SEAT_UNAVAILABLE',
        { conflictingSeatIds: overlappingOther.map((r) => r.seatId) }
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
        fromStopOrder,
        toStopOrder,
        expiresAt,
        idempotencyKey,
      })),
    });

    const occupancyPct = (totalConfirmedCount / Math.max(1, validSeats.length)) * 100;

    return {
      reservationId: groupId,
      scheduleId,
      fromStopOrder,
      toStopOrder,
      expiresAt,
      seats: validSeats.map((s) => {
        const calc = computeDynamicSeatFare({
          scheduleBaseFare: lockedSchedule[0].base_fare,
          seatMultiplier: s.priceMultiplier,
          seatType: s.seatType,
          occupancyPct,
          departureTime: lockedSchedule[0].departure_time,
          operatorId: lockedSchedule[0].operator_id,
          routeId: lockedSchedule[0].route_id,
          fareRules,
          festivals,
          now,
        });
        return {
          id: s.id,
          seatNumber: s.seatNumber,
          deck: s.deck,
          berthType: s.berthType,
          price: calc.finalFare,
        };
      }),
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
