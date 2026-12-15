import { v4 as uuidv4 } from 'uuid';
import {
  BoardingStatus,
  BookingChannel,
  BookingSeatStatus,
  BookingStatus,
  Gender,
  ReservationStatus,
  ScanResult,
} from '@prisma/client';
import { prisma } from '../../config/prisma';
import { redisCache } from '../../config/redis';
import {
  BadRequestError,
  ConflictError,
  ForbiddenError,
  NotFoundError,
} from '../../utils/apiResponse';
import { generateBookingRef, generatePnr } from '../../utils/generators';
import { signBookingQrToken, verifyBookingQrToken } from '../../utils/qrToken';
import { segmentsOverlap } from '../../utils/segmentOverlap';
import {
  emitBoardingUpdated,
  emitSeatEvent,
  getActiveSoftHolds,
} from '../../realtime/socket';
import { recordBookingLedger } from '../finance/ledger.helper';

async function assertConductorAssigned(conductorId: string, scheduleId: string) {
  const assignment = await prisma.tripAssignment.findFirst({
    where: { conductorId, scheduleId, isActive: true },
  });
  if (!assignment) {
    throw new ForbiddenError('You are not assigned to this bus schedule');
  }
  return assignment;
}

function isBookingActiveForManifest(bookingStatus: BookingStatus): boolean {
  return (
    bookingStatus === BookingStatus.CONFIRMED ||
    bookingStatus === BookingStatus.PARTIALLY_CANCELLED ||
    bookingStatus === BookingStatus.COMPLETED
  );
}

export async function listAssignedTrips(conductorId: string) {
  const assignments = await prisma.tripAssignment.findMany({
    where: {
      conductorId,
      isActive: true,
      schedule: { isActive: true },
    },
    include: {
      schedule: {
        include: {
          bus: { include: { operator: true } },
          route: { include: { originCity: true, destinationCity: true } },
          bookingSeats: {
            where: { status: BookingSeatStatus.CONFIRMED },
            include: { booking: { select: { status: true } } },
          },
          reservations: {
            where: { status: ReservationStatus.ACTIVE, expiresAt: { gt: new Date() } },
            select: { seatId: true },
          },
        },
      },
    },
    orderBy: { schedule: { departureTime: 'asc' } },
  });

  return assignments.map((a) => {
    const activeSeats = a.schedule.bookingSeats.filter((bs) =>
      isBookingActiveForManifest(bs.booking.status)
    );
    const boardedCount = activeSeats.filter(
      (bs) => bs.boardingStatus === BoardingStatus.BOARDED
    ).length;
    const noShowCount = activeSeats.filter(
      (bs) => bs.boardingStatus === BoardingStatus.NO_SHOW
    ).length;
    const remainingCount = activeSeats.filter(
      (bs) => bs.boardingStatus === BoardingStatus.PENDING
    ).length;
    const bookedCount = activeSeats.length;
    const heldCount = a.schedule.reservations.length;
    const totalSeats = a.schedule.bus.totalSeats;
    const availableCount = Math.max(0, totalSeats - bookedCount - heldCount);

    return {
      assignmentId: a.id,
      assignedAt: a.assignedAt,
      scheduleId: a.schedule.id,
      departureTime: a.schedule.departureTime,
      arrivalTime: a.schedule.arrivalTime,
      status: a.schedule.status,
      bus: {
        id: a.schedule.bus.id,
        name: a.schedule.bus.name,
        busNumber: a.schedule.bus.busNumber,
        totalSeats,
        operatorName: a.schedule.bus.operator.name,
      },
      route: {
        originCity: a.schedule.route.originCity.name,
        destinationCity: a.schedule.route.destinationCity.name,
      },
      counts: {
        totalSeats,
        bookedCount,
        boardedCount,
        remainingCount,
        noShowCount,
        heldCount,
        availableCount,
      },
    };
  });
}

export async function getTripOverview(conductorId: string, scheduleId: string) {
  await assertConductorAssigned(conductorId, scheduleId);

  const schedule = await prisma.busSchedule.findUnique({
    where: { id: scheduleId },
    include: {
      bus: {
        include: {
          operator: true,
          seatLayout: {
            include: {
              seats: { orderBy: [{ deck: 'asc' }, { row: 'asc' }, { column: 'asc' }] },
            },
          },
        },
      },
      route: { include: { originCity: true, destinationCity: true } },
    },
  });
  if (!schedule) throw new NotFoundError('Bus schedule not found');

  const now = new Date();
  const [bookingSeats, activeReservations, rawLuggageTags] = await Promise.all([
    prisma.bookingSeat.findMany({
      where: { scheduleId, status: BookingSeatStatus.CONFIRMED },
      include: {
        seat: true,
        passenger: true,
        booking: {
          include: {
            boardingPoint: true,
            droppingPoint: true,
          },
        },
      },
    }),
    prisma.seatReservation.findMany({
      where: { scheduleId, status: ReservationStatus.ACTIVE, expiresAt: { gt: now } },
      select: { seatId: true, expiresAt: true },
    }),
    prisma.luggageTag.findMany({
      where: { scheduleId },
      include: {
        booking: {
          include: {
            boardingPoint: true,
            droppingPoint: true,
            passengers: true,
            seats: {
              where: { status: BookingSeatStatus.CONFIRMED },
              include: { seat: true },
            },
          },
        },
      },
      orderBy: { createdAt: 'desc' },
    }),
  ]);

  const activeManifestSeats = bookingSeats.filter((bs) =>
    isBookingActiveForManifest(bs.booking.status)
  );
  const bookedBySeatId = new Map(activeManifestSeats.map((bs) => [bs.seatId, bs]));
  const reservedSet = new Set(activeReservations.map((r) => r.seatId));
  const softHoldMap = getActiveSoftHolds(scheduleId);

  const seats = schedule.bus.seatLayout.seats.map((seat) => {
    const booked = bookedBySeatId.get(seat.id);
    const isHeld = !booked && (reservedSet.has(seat.id) || softHoldMap.has(seat.id));
    let conductorStatus: 'AVAILABLE' | 'BOARDED' | 'REMAINING' | 'NO_SHOW' | 'LOCKED' = 'AVAILABLE';
    if (booked) {
      if (booked.boardingStatus === BoardingStatus.BOARDED) {
        conductorStatus = 'BOARDED';
      } else if (booked.boardingStatus === BoardingStatus.NO_SHOW) {
        conductorStatus = 'NO_SHOW';
      } else {
        conductorStatus = 'REMAINING';
      }
    } else if (isHeld) {
      conductorStatus = 'LOCKED';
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
      layout2d: { row: seat.row, column: seat.column },
      conductorStatus,
      boardingStatus: booked?.boardingStatus ?? null,
      bookingId: booked?.bookingId ?? null,
      bookingSeatId: booked?.id ?? null,
      pnr: booked?.booking.pnr ?? null,
      passengerName: booked?.passenger.fullName ?? null,
      passengerAge: booked?.passenger.age ?? null,
      passengerGender: booked?.passenger.gender ?? null,
      contactPhone: booked?.booking.contactPhone ?? null,
      contactEmail: booked?.booking.contactEmail ?? null,
      boardingPointName: booked?.booking.boardingPoint.name ?? null,
      boardingTime: booked
        ? new Date(
            schedule.departureTime.getTime() + booked.booking.boardingPoint.offsetMinutes * 60_000
          )
        : null,
    };
  });

  const passengers = activeManifestSeats
    .map((bs) => ({
      bookingId: bs.bookingId,
      bookingSeatId: bs.id,
      seatId: bs.seatId,
      seatNumber: bs.seat.seatNumber,
      deck: bs.seat.deck,
      pnr: bs.booking.pnr,
      bookingStatus: bs.booking.status,
      boardingStatus: bs.boardingStatus,
      boardedAt: bs.boardedAt,
      passengerUserId: bs.booking.userId,
      passengerName: bs.passenger.fullName,
      age: bs.passenger.age,
      gender: bs.passenger.gender,
      contactPhone: bs.booking.contactPhone,
      contactEmail: bs.booking.contactEmail,
      boardingPointName: bs.booking.boardingPoint.name,
      boardingPointAddress: bs.booking.boardingPoint.address,
      droppingPointName: bs.booking.droppingPoint.name,
      boardingTime: new Date(
        schedule.departureTime.getTime() + bs.booking.boardingPoint.offsetMinutes * 60_000
      ),
    }))
    .sort((a, b) => a.seatNumber.localeCompare(b.seatNumber));

  const boardedCount = passengers.filter((p) => p.boardingStatus === BoardingStatus.BOARDED).length;
  const noShowCount = passengers.filter((p) => p.boardingStatus === BoardingStatus.NO_SHOW).length;
  const remainingPassengers = passengers.filter((p) => p.boardingStatus !== BoardingStatus.BOARDED);
  const bookedCount = passengers.length;
  const heldCount = seats.filter((s) => s.conductorStatus === 'LOCKED').length;
  const availableCount = seats.filter((s) => s.conductorStatus === 'AVAILABLE').length;

  const luggageTags = rawLuggageTags
    .filter((t) => isBookingActiveForManifest(t.booking.status))
    .map((t) => ({
      id: t.id,
      bookingId: t.bookingId,
      scheduleId: t.scheduleId,
      tagCode: t.tagCode,
      description: t.description ?? 'Checked Baggage',
      status: t.status,
      notes: t.notes,
      loadedAt: t.loadedAt,
      claimedAt: t.claimedAt,
      createdAt: t.createdAt,
      pnr: t.booking.pnr,
      passengerName: t.booking.passengers[0]?.fullName ?? 'Traveler',
      contactPhone: t.booking.contactPhone,
      seatNumbers: t.booking.seats.map((s) => s.seat.seatNumber),
      boardingPointName: t.booking.boardingPoint.name,
      droppingPointName: t.booking.droppingPoint.name,
    }));

  return {
    schedule: {
      id: schedule.id,
      departureTime: schedule.departureTime,
      arrivalTime: schedule.arrivalTime,
      status: schedule.status,
      busName: schedule.bus.name,
      busNumber: schedule.bus.busNumber,
      operatorName: schedule.bus.operator.name,
      originCity: schedule.route.originCity.name,
      destinationCity: schedule.route.destinationCity.name,
    },
    layout: {
      id: schedule.bus.seatLayout.id,
      name: schedule.bus.seatLayout.name,
      totalDecks: schedule.bus.seatLayout.totalDecks,
      rows: schedule.bus.seatLayout.rows,
      columns: schedule.bus.seatLayout.columns,
    },
    counts: {
      totalSeats: seats.length,
      bookedCount,
      boardedCount,
      remainingCount: passengers.filter((p) => p.boardingStatus === BoardingStatus.PENDING).length,
      noShowCount,
      heldCount,
      availableCount,
    },
    seats,
    passengers,
    remainingPassengers,
    luggageTags,
  };
}

export async function verifyTicketQr(
  conductorId: string,
  input: { scheduleId: string; code: string; markBoarded?: boolean }
) {
  await assertConductorAssigned(conductorId, input.scheduleId);

  const rawCode = input.code.trim();
  const decodedQr = verifyBookingQrToken(rawCode);

  let booking = null;
  if (decodedQr) {
    booking = await prisma.booking.findUnique({
      where: { id: decodedQr.bookingId },
      include: {
        seats: { include: { seat: true, passenger: true } },
        boardingPoint: true,
        droppingPoint: true,
      },
    });
  } else {
    const cleanPnr = rawCode.toUpperCase();
    booking = await prisma.booking.findFirst({
      where: { OR: [{ qrToken: rawCode }, { pnr: cleanPnr }] },
      include: {
        seats: { include: { seat: true, passenger: true } },
        boardingPoint: true,
        droppingPoint: true,
      },
    });
  }

  if (!booking) {
    await prisma.ticketScan.create({
      data: {
        scheduleId: input.scheduleId,
        scannedByUserId: conductorId,
        result: ScanResult.INVALID,
        scannedPayload: rawCode.slice(0, 120),
      },
    });
    throw new BadRequestError('Invalid ticket QR or PNR', 'TICKET_INVALID');
  }

  if (booking.scheduleId !== input.scheduleId) {
    await prisma.ticketScan.create({
      data: {
        bookingId: booking.id,
        scheduleId: input.scheduleId,
        scannedByUserId: conductorId,
        result: ScanResult.WRONG_TRIP,
        scannedPayload: rawCode.slice(0, 120),
      },
    });
    throw new BadRequestError('Ticket belongs to a different bus or departure', 'TICKET_WRONG_TRIP');
  }

  const confirmedSeats = booking.seats.filter((s) => s.status === BookingSeatStatus.CONFIRMED);
  if (!isBookingActiveForManifest(booking.status) || confirmedSeats.length === 0) {
    await prisma.ticketScan.create({
      data: {
        bookingId: booking.id,
        scheduleId: input.scheduleId,
        scannedByUserId: conductorId,
        result: ScanResult.CANCELLED,
        scannedPayload: rawCode.slice(0, 120),
      },
    });
    throw new BadRequestError(
      booking.status === BookingStatus.PENDING_PAYMENT
        ? 'Ticket payment is still pending'
        : 'Ticket is cancelled or inactive',
      'TICKET_NOT_ACTIVE'
    );
  }

  const allAlreadyBoarded = confirmedSeats.every(
    (s) => s.boardingStatus === BoardingStatus.BOARDED
  );

  if (allAlreadyBoarded) {
    await prisma.ticketScan.create({
      data: {
        bookingId: booking.id,
        scheduleId: input.scheduleId,
        scannedByUserId: conductorId,
        result: ScanResult.ALREADY_BOARDED,
        scannedPayload: rawCode.slice(0, 120),
      },
    });
    return {
      scanResult: ScanResult.ALREADY_BOARDED,
      alreadyBoarded: true,
      markedBoarded: false,
      booking: {
        id: booking.id,
        pnr: booking.pnr,
        contactPhone: booking.contactPhone,
        boardingPoint: booking.boardingPoint.name,
        droppingPoint: booking.droppingPoint.name,
        seats: confirmedSeats.map((s) => ({
          bookingSeatId: s.id,
          seatNumber: s.seat.seatNumber,
          passengerName: s.passenger.fullName,
          boardingStatus: s.boardingStatus,
          boardedAt: s.boardedAt,
        })),
      },
    };
  }

  const pendingSeatIds = confirmedSeats
    .filter((s) => s.boardingStatus !== BoardingStatus.BOARDED)
    .map((s) => s.id);
  const now = new Date();

  if (input.markBoarded !== false && pendingSeatIds.length > 0) {
    await prisma.bookingSeat.updateMany({
      where: { id: { in: pendingSeatIds } },
      data: {
        boardingStatus: BoardingStatus.BOARDED,
        boardedAt: now,
        boardedByUserId: conductorId,
      },
    });
    emitBoardingUpdated(input.scheduleId, {
      bookingId: booking.id,
      bookingSeatIds: pendingSeatIds,
      status: BoardingStatus.BOARDED,
    });
  }

  await prisma.ticketScan.create({
    data: {
      bookingId: booking.id,
      scheduleId: input.scheduleId,
      scannedByUserId: conductorId,
      result: ScanResult.VALID,
      scannedPayload: rawCode.slice(0, 120),
    },
  });

  const refreshedSeats = await prisma.bookingSeat.findMany({
    where: { bookingId: booking.id, status: BookingSeatStatus.CONFIRMED },
    include: { seat: true, passenger: true },
  });

  return {
    scanResult: ScanResult.VALID,
    alreadyBoarded: false,
    markedBoarded: input.markBoarded !== false,
    booking: {
      id: booking.id,
      pnr: booking.pnr,
      contactPhone: booking.contactPhone,
      boardingPoint: booking.boardingPoint.name,
      droppingPoint: booking.droppingPoint.name,
      seats: refreshedSeats.map((s) => ({
        bookingSeatId: s.id,
        seatNumber: s.seat.seatNumber,
        passengerName: s.passenger.fullName,
        boardingStatus: s.boardingStatus,
        boardedAt: s.boardedAt,
      })),
    },
  };
}

export async function updateBoardingStatus(
  conductorId: string,
  input: { scheduleId: string; bookingSeatIds: string[]; status: BoardingStatus }
) {
  await assertConductorAssigned(conductorId, input.scheduleId);

  const seats = await prisma.bookingSeat.findMany({
    where: {
      id: { in: input.bookingSeatIds },
      scheduleId: input.scheduleId,
      status: BookingSeatStatus.CONFIRMED,
    },
    include: { booking: { select: { status: true } } },
  });

  if (seats.length === 0 || seats.some((s) => !isBookingActiveForManifest(s.booking.status))) {
    throw new BadRequestError('One or more seats are not active for boarding on this schedule');
  }

  const now = new Date();
  await prisma.bookingSeat.updateMany({
    where: { id: { in: seats.map((s) => s.id) } },
    data: {
      boardingStatus: input.status,
      boardedAt: input.status === BoardingStatus.BOARDED ? now : null,
      boardedByUserId: input.status === BoardingStatus.PENDING ? null : conductorId,
    },
  });

  emitBoardingUpdated(input.scheduleId, {
    bookingSeatIds: seats.map((s) => s.id),
    status: input.status,
  });

  return {
    updatedCount: seats.length,
    status: input.status,
  };
}

export async function createOnboardBooking(
  conductorId: string,
  scheduleId: string,
  input: {
    seatIds: string[];
    passengerName: string;
    passengerAge: number;
    passengerGender: Gender;
    contactPhone: string;
    paymentMethod: 'CASH' | 'UPI';
    boardingPointId?: string;
    droppingPointId?: string;
  }
) {
  await assertConductorAssigned(conductorId, scheduleId);
  const schedule = await prisma.busSchedule.findUnique({
    where: { id: scheduleId },
    include: {
      bus: {
        include: {
          operator: true,
          seatLayout: { include: { seats: true } },
        },
      },
      route: {
        include: {
          boardingPoints: { orderBy: { offsetMinutes: 'asc' } },
          droppingPoints: { orderBy: { offsetMinutes: 'asc' } },
        },
      },
    },
  });
  if (!schedule) throw new NotFoundError('Bus schedule not found');

  const boardingPointId = input.boardingPointId ?? schedule.route.boardingPoints[0]?.id;
  const droppingPointId = input.droppingPointId ?? schedule.route.droppingPoints[0]?.id;
  if (!boardingPointId || !droppingPointId) {
    throw new BadRequestError('Schedule route does not have boarding/dropping points configured');
  }

  const uniqueSeatIds = Array.from(new Set(input.seatIds));
  const seats = schedule.bus.seatLayout.seats.filter(
    (s) => uniqueSeatIds.includes(s.id) && s.objectType === 'SEAT'
  );
  if (seats.length !== uniqueSeatIds.length || seats.length === 0) {
    throw new BadRequestError('One or more selected seats are invalid');
  }

  const baseFare = seats.reduce(
    (sum, s) => sum + Math.round(schedule.baseFare * s.priceMultiplier),
    0
  );
  const taxAmount = Math.round(baseFare * 0.05 * 100) / 100;
  const totalAmount = Math.round((baseFare + taxAmount) * 100) / 100;

  const created = await prisma.$transaction(
    async (tx) => {
      await tx.$queryRaw`SELECT id FROM bus_schedules WHERE id = ${scheduleId} FOR UPDATE`;
      const existing = await tx.bookingSeat.findMany({
        where: {
          scheduleId,
          seatId: { in: uniqueSeatIds },
          status: BookingSeatStatus.CONFIRMED,
        },
        select: { seatId: true, fromStopOrder: true, toStopOrder: true },
      });
      if (existing.some((c) => segmentsOverlap(1, 999, c.fromStopOrder, c.toStopOrder))) {
        throw new ConflictError('One or more selected seats are already booked');
      }

      const booking = await tx.booking.create({
        data: {
          pnr: generatePnr(),
          bookingRef: generateBookingRef(),
          userId: conductorId,
          scheduleId,
          boardingPointId,
          droppingPointId,
          contactPhone: input.contactPhone,
          contactEmail: 'onboard@lsdtravels.com',
          baseFare,
          taxAmount,
          convenienceFee: 0,
          discountAmount: 0,
          totalAmount,
          channel: BookingChannel.CONDUCTOR,
          collectedByUserId: conductorId,
          paymentMethodLabel: input.paymentMethod,
          status: BookingStatus.CONFIRMED,
        },
      });
      const qrToken = signBookingQrToken({
        bookingId: booking.id,
        pnr: booking.pnr,
        scheduleId,
      });
      await tx.booking.update({ where: { id: booking.id }, data: { qrToken } });

      const passengerIds = seats.map(() => uuidv4());
      await tx.bookingPassenger.createMany({
        data: seats.map((_s, idx) => ({
          id: passengerIds[idx],
          bookingId: booking.id,
          fullName: input.passengerName,
          age: input.passengerAge,
          gender: input.passengerGender,
          passengerType: 'ADULT',
        })),
      });
      await tx.bookingSeat.createMany({
        data: seats.map((s, idx) => ({
          bookingId: booking.id,
          scheduleId,
          seatId: s.id,
          passengerId: passengerIds[idx],
          fare: Math.round(schedule.baseFare * s.priceMultiplier),
          status: BookingSeatStatus.CONFIRMED,
          boardingStatus: BoardingStatus.BOARDED,
          boardedAt: new Date(),
          boardedByUserId: conductorId,
        })),
      });

      await recordBookingLedger(
        tx,
        {
          id: booking.id,
          pnr: booking.pnr,
          userId: conductorId,
          totalAmount,
          baseFare,
          collectedByUserId: conductorId,
          paymentMethodLabel: input.paymentMethod,
          schedule: { bus: { operatorId: schedule.bus.operatorId, operator: schedule.bus.operator } },
        },
        { isCashCollected: true }
      );

      return tx.booking.findUnique({
        where: { id: booking.id },
        include: { seats: { include: { seat: true, passenger: true } } },
      });
    },
    { maxWait: 10000, timeout: 25000 }
  );

  emitSeatEvent('seat:booked', scheduleId, uniqueSeatIds, {
    bookingId: created?.id,
    channel: 'CONDUCTOR',
  });
  emitBoardingUpdated(scheduleId, { status: BoardingStatus.BOARDED, onboardSale: true });
  await redisCache.delByPrefix('search:buses:');
  return created;
}

export async function getConductorShiftClose(conductorId: string, scheduleId: string) {
  await assertConductorAssigned(conductorId, scheduleId);
  const onboardBookings = await prisma.booking.findMany({
    where: {
      scheduleId,
      channel: BookingChannel.CONDUCTOR,
      collectedByUserId: conductorId,
    },
    include: { seats: { select: { seat: { select: { seatNumber: true } } } } },
    orderBy: { createdAt: 'desc' },
  });

  const cashCollected = onboardBookings
    .filter((b) => (b.paymentMethodLabel ?? 'CASH') === 'CASH')
    .reduce((sum, b) => sum + b.totalAmount, 0);
  const upiCollected = onboardBookings
    .filter((b) => b.paymentMethodLabel === 'UPI')
    .reduce((sum, b) => sum + b.totalAmount, 0);

  return {
    scheduleId,
    onboardTicketsCount: onboardBookings.length,
    cashCollected: Math.round(cashCollected * 100) / 100,
    upiCollected: Math.round(upiCollected * 100) / 100,
    totalCollected: Math.round((cashCollected + upiCollected) * 100) / 100,
    recentSales: onboardBookings,
  };
}

export async function syncOfflineEvents(
  conductorId: string,
  events: Array<{
    idempotencyKey: string;
    scheduleId: string;
    eventType: 'VERIFY_QR' | 'MARK_BOARDING';
    payload: Record<string, unknown>;
  }>
) {
  const results: Array<{ idempotencyKey: string; status: 'APPLIED' | 'DUPLICATE' | 'FAILED'; error?: string }> = [];

  for (const ev of events) {
    const existing = await prisma.deviceSyncEvent.findUnique({
      where: { idempotencyKey: ev.idempotencyKey },
    });
    if (existing) {
      results.push({ idempotencyKey: ev.idempotencyKey, status: 'DUPLICATE' });
      continue;
    }

    try {
      await assertConductorAssigned(conductorId, ev.scheduleId);
      if (ev.eventType === 'VERIFY_QR' && typeof ev.payload.code === 'string') {
        await verifyTicketQr(conductorId, {
          scheduleId: ev.scheduleId,
          code: ev.payload.code,
          markBoarded: ev.payload.markBoarded !== false,
        });
      } else if (
        ev.eventType === 'MARK_BOARDING' &&
        Array.isArray(ev.payload.bookingSeatIds)
      ) {
        await updateBoardingStatus(conductorId, {
          scheduleId: ev.scheduleId,
          bookingSeatIds: ev.payload.bookingSeatIds.map(String),
          status: (ev.payload.status as BoardingStatus) ?? BoardingStatus.BOARDED,
        });
      }

      await prisma.deviceSyncEvent.create({
        data: {
          idempotencyKey: ev.idempotencyKey,
          scheduleId: ev.scheduleId,
          actorUserId: conductorId,
          eventType: ev.eventType,
          payload: ev.payload as never,
        },
      });
      results.push({ idempotencyKey: ev.idempotencyKey, status: 'APPLIED' });
    } catch (err) {
      results.push({
        idempotencyKey: ev.idempotencyKey,
        status: 'FAILED',
        error: err instanceof Error ? err.message : 'Sync failed',
      });
    }
  }

  return { synced: results };
}

export async function verifyLuggageQr(
  conductorId: string,
  input: { scheduleId: string; tagCode: string }
) {
  await assertConductorAssigned(conductorId, input.scheduleId);

  const normalized = input.tagCode.trim().toUpperCase();
  const tag = await prisma.luggageTag.findUnique({
    where: { tagCode: normalized },
    include: {
      booking: {
        include: {
          passengers: true,
          boardingPoint: true,
          droppingPoint: true,
          seats: {
            where: { status: BookingSeatStatus.CONFIRMED },
            include: { seat: true },
          },
        },
      },
    },
  });

  if (!tag) {
    throw new NotFoundError(`Luggage tag "${normalized}" not found`, 'LUGGAGE_TAG_NOT_FOUND');
  }
  if (tag.scheduleId !== input.scheduleId) {
    throw new BadRequestError(
      'This luggage tag belongs to a different bus or departure',
      'LUGGAGE_WRONG_TRIP'
    );
  }
  if (!isBookingActiveForManifest(tag.booking.status)) {
    throw new BadRequestError(
      'Associated booking is cancelled or not confirmed',
      'LUGGAGE_BOOKING_INACTIVE'
    );
  }

  const recommendedAction =
    tag.status === 'CHECKED_IN'
      ? 'LOADED'
      : tag.status === 'LOADED'
        ? 'CLAIMED'
        : null;

  return {
    id: tag.id,
    tagCode: tag.tagCode,
    description: tag.description ?? 'Checked Baggage',
    status: tag.status,
    notes: tag.notes,
    loadedAt: tag.loadedAt,
    claimedAt: tag.claimedAt,
    recommendedAction,
    bookingId: tag.bookingId,
    pnr: tag.booking.pnr,
    passengerName: tag.booking.passengers[0]?.fullName ?? 'Traveler',
    contactPhone: tag.booking.contactPhone,
    seatNumbers: tag.booking.seats.map((s) => s.seat.seatNumber),
    boardingPointName: tag.booking.boardingPoint.name,
    droppingPointName: tag.booking.droppingPoint.name,
  };
}

export async function updateLuggageStatus(
  conductorId: string,
  input: {
    scheduleId: string;
    luggageTagId: string;
    status: 'CHECKED_IN' | 'LOADED' | 'CLAIMED' | 'LOST_FOUND';
    notes?: string;
  }
) {
  await assertConductorAssigned(conductorId, input.scheduleId);

  const existing = await prisma.luggageTag.findUnique({
    where: { id: input.luggageTagId },
  });
  if (!existing || existing.scheduleId !== input.scheduleId) {
    throw new NotFoundError('Luggage tag not found on this trip');
  }

  const now = new Date();
  const updated = await prisma.luggageTag.update({
    where: { id: existing.id },
    data: {
      status: input.status,
      handledByUserId: conductorId,
      ...(input.notes !== undefined ? { notes: input.notes || null } : {}),
      ...(input.status === 'LOADED' ? { loadedAt: existing.loadedAt ?? now } : {}),
      ...(input.status === 'CLAIMED' ? { claimedAt: now } : {}),
    },
  });

  emitBoardingUpdated(input.scheduleId, {
    type: 'LUGGAGE_UPDATED',
    bookingId: updated.bookingId,
    luggageTagId: updated.id,
    status: updated.status,
  });

  return updated;
}

export async function triggerDestinationAlert(
  conductorId: string,
  scheduleId: string,
  input: { mode?: 'APPROACHING' | 'REACHED'; stopName?: string; message?: string }
) {
  await assertConductorAssigned(conductorId, scheduleId);
  const { dispatchDestinationAlert } = await import(
    '../notifications/destinationAlert.service'
  );
  return dispatchDestinationAlert({
    scheduleId,
    mode: input.mode ?? 'REACHED',
    stopName: input.stopName,
    customMessage: input.message,
  });
}
