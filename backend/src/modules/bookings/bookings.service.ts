import { v4 as uuidv4 } from 'uuid';
import { BookingSeatStatus, BookingStatus, ReservationStatus, SeatBlockStatus } from '@prisma/client';
import { prisma } from '../../config/prisma';
import { redisCache } from '../../config/redis';
import {
  BadRequestError,
  ConflictError,
  ForbiddenError,
  NotFoundError,
} from '../../utils/apiResponse';
import { generateBookingRef, generatePnr } from '../../utils/generators';
import { signBookingQrToken } from '../../utils/qrToken';
import { segmentsOverlap } from '../../utils/segmentOverlap';
import { emitSeatEvent, emitUserNotification } from '../../realtime/socket';
import { sendPushToUser } from '../notifications/fcm.service';
import { validateCouponForUser } from '../coupons/coupons.service';
import { computeDynamicSeatFare } from '../pricing/pricing.service';
import {
  resolveWomenSafetyPolicy,
  SafetyPassengerGender,
  validateSafetyForBooking,
  WomenSafetyPreference,
} from '../seat-reservations/womenSafety.service';
import { generateAndUploadTicketPdf } from './ticketPdf.service';

export async function createBooking(
  userId: string,
  input: {
    reservationId: string;
    boardingPointId: string;
    droppingPointId: string;
    contactPhone: string;
    contactEmail: string;
    couponCode?: string;
    gstNumber?: string;
    gstCompanyName?: string;
    assistanceNotes?: string;
    insuranceOpted?: boolean;
    fareQuoteId?: string;
    roundTripGroupId?: string;
    idempotencyKey?: string;
    safetyPreference?: WomenSafetyPreference;
    isCompanionBooking?: boolean;
    passengers: Array<{
      seatId: string;
      fullName: string;
      age: number;
      gender: 'MALE' | 'FEMALE' | 'OTHER';
      passengerType: 'ADULT' | 'CHILD' | 'SENIOR';
    }>;
  }
) {
  if (input.idempotencyKey) {
    const existing = await prisma.booking.findUnique({
      where: { idempotencyKey: input.idempotencyKey },
      include: { passengers: true, seats: { include: { seat: true, passenger: true } } },
    });
    if (existing) return existing;
  }

  const now = new Date();
  const reservations = await prisma.seatReservation.findMany({
    where: { groupId: input.reservationId },
    include: {
      seat: true,
      schedule: { include: { bus: true } },
    },
  });

  if (reservations.length === 0) {
    throw new NotFoundError('Seat reservation not found');
  }
  if (reservations[0].userId !== userId) {
    throw new ForbiddenError('Reservation does not belong to you');
  }
  if (reservations.some((r) => r.status !== ReservationStatus.ACTIVE || r.expiresAt <= now)) {
    throw new BadRequestError('Seat reservation has expired. Please select seats again.', 'RESERVATION_EXPIRED');
  }

  const reservedSeatIds = new Set(reservations.map((r) => r.seatId));
  if (input.passengers.length !== reservedSeatIds.size) {
    throw new BadRequestError('Passenger count must match the number of reserved seats');
  }
  for (const p of input.passengers) {
    if (!reservedSeatIds.has(p.seatId)) {
      throw new BadRequestError(`Seat ${p.seatId} is not part of this reservation`);
    }
  }

  const schedule = reservations[0].schedule;
  const fromStopOrder = reservations[0].fromStopOrder ?? 1;
  const toStopOrder = reservations[0].toStopOrder ?? 999;

  const [fareRules, festivals, confirmedCount] = await Promise.all([
    prisma.fareRule.findMany({ where: { isActive: true } }),
    prisma.festivalCalendar.findMany({ where: { isActive: true } }),
    prisma.bookingSeat.count({
      where: { scheduleId: schedule.id, status: BookingSeatStatus.CONFIRMED },
    }),
  ]);
  const occupancyPct = (confirmedCount / Math.max(1, schedule.bus.totalSeats)) * 100;

  const seatPriceMap = new Map(
    reservations.map((r) => {
      const calc = computeDynamicSeatFare({
        scheduleBaseFare: schedule.baseFare,
        seatMultiplier: r.seat.priceMultiplier,
        seatType: r.seat.seatType,
        occupancyPct,
        departureTime: schedule.departureTime,
        operatorId: schedule.bus.operatorId,
        routeId: schedule.routeId,
        fareRules,
        festivals,
        now,
      });
      return [r.seatId, calc.finalFare];
    })
  );
  const baseFare = input.passengers.reduce((sum, p) => sum + (seatPriceMap.get(p.seatId) ?? 0), 0);
  const taxAmount = Math.round(baseFare * 0.05 * 100) / 100;
  const convenienceFee = input.passengers.length * 25;
  const insuranceOpted = Boolean(input.insuranceOpted);
  const insuranceFee = insuranceOpted ? input.passengers.length * 15 : 0;

  let discountAmount = 0;
  let couponId: string | null = null;
  let appliedCode: string | null = null;
  if (input.couponCode && input.couponCode.trim()) {
    const validated = await validateCouponForUser(input.couponCode, baseFare, userId, {
      operatorId: schedule.bus.operatorId,
      routeId: schedule.routeId,
      channel: 'ONLINE',
      seatTypes: reservations.map((r) => r.seat.seatType),
    });
    discountAmount = validated.discountAmount;
    couponId = validated.couponId;
    appliedCode = validated.code;
  }

  const totalAmount = Math.max(
    0,
    Math.round((baseFare + taxAmount + convenienceFee + insuranceFee - discountAmount) * 100) / 100
  );

  const bookingId = await prisma.$transaction(
    async (tx) => {
      await tx.$queryRaw`SELECT id FROM bus_schedules WHERE id = ${schedule.id} FOR UPDATE`;

      const [seatLayoutData, allConfirmedSeats, otherActiveReservations, activeBlocks] =
        await Promise.all([
          tx.seatLayout.findUnique({
            where: { id: schedule.bus.seatLayoutId },
            include: { seats: true },
          }),
          tx.bookingSeat.findMany({
            where: {
              scheduleId: schedule.id,
              status: BookingSeatStatus.CONFIRMED,
            },
            select: {
              seatId: true,
              fromStopOrder: true,
              toStopOrder: true,
              passenger: { select: { gender: true } },
            },
          }),
          tx.seatReservation.findMany({
            where: {
              scheduleId: schedule.id,
              groupId: { not: input.reservationId },
              status: ReservationStatus.ACTIVE,
              expiresAt: { gt: now },
            },
            select: {
              seatId: true,
              fromStopOrder: true,
              toStopOrder: true,
              passengerGender: true,
            },
          }),
          tx.seatBlock.findMany({
            where: {
              scheduleId: schedule.id,
              status: SeatBlockStatus.ACTIVE,
            },
            select: { seatId: true, fromStopOrder: true, toStopOrder: true },
          }),
        ]);

      const conflicts = allConfirmedSeats.filter(
        (c) =>
          reservedSeatIds.has(c.seatId) &&
          segmentsOverlap(fromStopOrder, toStopOrder, c.fromStopOrder, c.toStopOrder)
      );
      if (conflicts.length > 0) {
        throw new ConflictError('One or more seats were already booked', 'SEAT_UNAVAILABLE');
      }

      const safetyPolicy = resolveWomenSafetyPolicy(schedule.bus, schedule);
      const occupantGenderBySeatId = new Map<string, SafetyPassengerGender | null>();
      const availabilityBySeatId = new Map<string, string>();
      const allLayoutSeats = seatLayoutData?.seats ?? [];

      for (const seat of allLayoutSeats) {
        availabilityBySeatId.set(seat.id, seat.objectType === 'SEAT' ? 'AVAILABLE' : 'NON_SEAT');
      }
      for (const bl of activeBlocks) {
        if (segmentsOverlap(fromStopOrder, toStopOrder, bl.fromStopOrder, bl.toStopOrder)) {
          availabilityBySeatId.set(bl.seatId, 'BLOCKED');
        }
      }
      for (const c of allConfirmedSeats) {
        if (segmentsOverlap(fromStopOrder, toStopOrder, c.fromStopOrder, c.toStopOrder)) {
          availabilityBySeatId.set(c.seatId, 'OCCUPIED');
          occupantGenderBySeatId.set(
            c.seatId,
            (c.passenger?.gender as SafetyPassengerGender | null) ?? null
          );
        }
      }
      for (const r of otherActiveReservations) {
        if (segmentsOverlap(fromStopOrder, toStopOrder, r.fromStopOrder, r.toStopOrder)) {
          availabilityBySeatId.set(r.seatId, 'LOCKED_BY_OTHER');
          if (r.passengerGender) {
            occupantGenderBySeatId.set(r.seatId, r.passengerGender as SafetyPassengerGender);
          }
        }
      }

      const effectiveSafetyPreference =
        input.safetyPreference ??
        (reservations[0].safetyPreference as WomenSafetyPreference | null) ??
        undefined;
      const requestedCompanionFlag =
        input.isCompanionBooking ?? reservations[0].isCompanionBooking ?? false;

      const safetyValidation = validateSafetyForBooking({
        allSeats: allLayoutSeats,
        schemaMetadata: seatLayoutData?.schemaMetadata,
        policy: safetyPolicy,
        occupantGenderBySeatId,
        availabilityBySeatId,
        requestedSeats: input.passengers.map((p) => ({
          seatId: p.seatId,
          passengerGender: p.gender,
        })),
        safetyPreference: effectiveSafetyPreference,
        isCompanionBooking: requestedCompanionFlag,
      });

      if (!safetyValidation.allowed) {
        throw new ConflictError(
          safetyValidation.message ?? 'Selected seat violates Women Safety rules',
          safetyValidation.code ?? 'WOMEN_SAFETY_VIOLATION',
          {
            conflictingSeatIds: safetyValidation.conflictingSeatIds,
            suggestedSeatIds: safetyValidation.suggestedSeatIds,
          }
        );
      }

      const effectiveCompanionBooking = Boolean(
        requestedCompanionFlag || safetyValidation.companionApplied
      );

      const pnrCode = generatePnr();
      const booking = await tx.booking.create({
        data: {
          pnr: pnrCode,
          bookingRef: generateBookingRef(),
          userId,
          scheduleId: schedule.id,
          boardingPointId: input.boardingPointId,
          droppingPointId: input.droppingPointId,
          reservationId: input.reservationId,
          contactPhone: input.contactPhone,
          contactEmail: input.contactEmail,
          baseFare,
          taxAmount,
          convenienceFee,
          insuranceOpted,
          insuranceFee,
          insurancePolicyRef: insuranceOpted ? `INS-${pnrCode}` : null,
          discountAmount,
          totalAmount,
          couponCode: appliedCode,
          couponCodes: appliedCode ? [appliedCode] : [],
          gstNumber: input.gstNumber,
          gstCompanyName: input.gstCompanyName,
          assistanceNotes: input.assistanceNotes,
          fareQuoteId: input.fareQuoteId,
          roundTripGroupId: input.roundTripGroupId,
          safetyPreference: effectiveSafetyPreference ?? null,
          isCompanionBooking: effectiveCompanionBooking,
          status: BookingStatus.PENDING_PAYMENT,
          idempotencyKey: input.idempotencyKey,
        },
      });

      const passengerRows = input.passengers.map((p) => ({
        id: uuidv4(),
        bookingId: booking.id,
        fullName: p.fullName,
        age: p.age,
        gender: p.gender,
        passengerType: p.passengerType,
      }));
      const seatRows = input.passengers.map((p, idx) => ({
        bookingId: booking.id,
        scheduleId: schedule.id,
        seatId: p.seatId,
        passengerId: passengerRows[idx].id,
        fare: seatPriceMap.get(p.seatId) ?? schedule.baseFare,
        fromStopOrder,
        toStopOrder,
        status: BookingSeatStatus.CONFIRMED,
      }));

      await tx.bookingPassenger.createMany({ data: passengerRows });
      await tx.bookingSeat.createMany({ data: seatRows });

      if (couponId) {
        const couponRow = await tx.coupon.findUnique({ where: { id: couponId } });
        if (!couponRow || couponRow.usedCount >= couponRow.usageLimit) {
          throw new ConflictError('Coupon maximum redemption count has been reached', 'COUPON_EXHAUSTED');
        }
        await tx.couponRedemption.create({
          data: {
            couponId,
            userId,
            bookingId: booking.id,
            discountAmount,
          },
        });
        await tx.coupon.update({
          where: { id: couponId },
          data: { usedCount: { increment: 1 } },
        });
      }

      return booking.id;
    },
    { maxWait: 10000, timeout: 25000 }
  );

  const createdBooking = await prisma.booking.findUnique({
    where: { id: bookingId },
    include: {
      passengers: true,
      seats: { include: { seat: true, passenger: true } },
      boardingPoint: true,
      droppingPoint: true,
      schedule: {
        include: {
          bus: { include: { operator: true } },
          route: { include: { originCity: true, destinationCity: true } },
        },
      },
    },
  });

  await redisCache.delByPrefix('search:buses:');
  if (couponId) {
    await Promise.all([redisCache.del('coupons:active'), redisCache.del('coupons:active:v2')]);
  }
  return createdBooking;
}

export async function listUserBookings(userId: string, tab?: string) {
  const now = new Date();
  const bookings = await prisma.booking.findMany({
    where: { userId },
    include: {
      passengers: true,
      seats: { include: { seat: true, passenger: true } },
      boardingPoint: true,
      droppingPoint: true,
      payments: { orderBy: { createdAt: 'desc' }, take: 1 },
      cancellations: { include: { refund: true } },
      schedule: {
        include: {
          bus: { include: { operator: true } },
          route: { include: { originCity: true, destinationCity: true } },
        },
      },
    },
    orderBy: { createdAt: 'desc' },
  });

  const hasAllSeatsCancelled = (b: (typeof bookings)[number]) =>
    b.seats.length > 0 && b.seats.every((s) => s.status === BookingSeatStatus.CANCELLED);

  const isCancelled = (b: (typeof bookings)[number]) =>
    b.status === BookingStatus.CANCELLED ||
    b.status === BookingStatus.FAILED ||
    b.schedule.status === 'CANCELLED' ||
    hasAllSeatsCancelled(b);

  const isCompleted = (b: (typeof bookings)[number]) =>
    !isCancelled(b) &&
    (b.status === BookingStatus.COMPLETED ||
      b.schedule.status === 'COMPLETED' ||
      ((b.status === BookingStatus.CONFIRMED || b.status === BookingStatus.PARTIALLY_CANCELLED) &&
        b.schedule.arrivalTime < now &&
        b.createdAt < b.schedule.departureTime));

  const normalizeBooking = <T extends (typeof bookings)[number]>(b: T): T => {
    const resolvedQr =
      b.qrToken ??
      (b.status === BookingStatus.CONFIRMED ||
      b.status === BookingStatus.PARTIALLY_CANCELLED ||
      b.status === BookingStatus.COMPLETED
        ? signBookingQrToken({
            bookingId: b.id,
            pnr: b.pnr,
            scheduleId: b.scheduleId,
          })
        : null);

    if (
      hasAllSeatsCancelled(b) &&
      (b.status === BookingStatus.CONFIRMED || b.status === BookingStatus.PARTIALLY_CANCELLED)
    ) {
      return { ...b, qrToken: resolvedQr, status: BookingStatus.CANCELLED };
    }
    if (
      isCompleted(b) &&
      (b.status === BookingStatus.CONFIRMED || b.status === BookingStatus.PARTIALLY_CANCELLED)
    ) {
      return { ...b, qrToken: resolvedQr, status: BookingStatus.COMPLETED };
    }
    return resolvedQr !== b.qrToken ? { ...b, qrToken: resolvedQr } : b;
  };

  const isUpcoming = (b: (typeof bookings)[number]) =>
    !isCancelled(b) &&
    !isCompleted(b) &&
    (b.status === BookingStatus.CONFIRMED ||
      b.status === BookingStatus.PARTIALLY_CANCELLED ||
      b.status === BookingStatus.PENDING_PAYMENT);

  if (tab === 'upcoming') {
    return bookings.filter(isUpcoming).map(normalizeBooking);
  }
  if (tab === 'completed') {
    return bookings.filter(isCompleted).map(normalizeBooking);
  }
  if (tab === 'cancelled') {
    return bookings
      .filter((b) => isCancelled(b) || b.status === BookingStatus.PARTIALLY_CANCELLED)
      .map(normalizeBooking);
  }
  return bookings.map(normalizeBooking);
}

export async function getBookingDetails(bookingId: string, userId: string) {
  const booking = await prisma.booking.findUnique({
    where: { id: bookingId },
    include: {
      passengers: true,
      seats: { include: { seat: true, passenger: true } },
      boardingPoint: true,
      droppingPoint: true,
      payments: { orderBy: { createdAt: 'desc' } },
      cancellations: { include: { refund: true } },
      schedule: {
        include: {
          bus: { include: { operator: true, amenities: true } },
          route: { include: { originCity: true, destinationCity: true } },
        },
      },
    },
  });
  if (!booking) throw new NotFoundError('Booking not found');
  if (booking.userId !== userId) throw new ForbiddenError('Not authorized');
  if (
    !booking.qrToken &&
    (booking.status === BookingStatus.CONFIRMED ||
      booking.status === BookingStatus.PARTIALLY_CANCELLED ||
      booking.status === BookingStatus.COMPLETED)
  ) {
    const qrToken = signBookingQrToken({
      bookingId: booking.id,
      pnr: booking.pnr,
      scheduleId: booking.scheduleId,
    });
    return prisma.booking.update({
      where: { id: booking.id },
      data: { qrToken },
      include: {
        passengers: true,
        seats: { include: { seat: true, passenger: true } },
        boardingPoint: true,
        droppingPoint: true,
        payments: { orderBy: { createdAt: 'desc' } },
        cancellations: { include: { refund: true } },
        schedule: {
          include: {
            bus: { include: { operator: true, amenities: true } },
            route: { include: { originCity: true, destinationCity: true } },
          },
        },
      },
    });
  }
  return booking;
}

export async function getOrGenerateTicket(bookingId: string, userId: string) {
  const booking = await getBookingDetails(bookingId, userId);
  const ticketUrl = await generateAndUploadTicketPdf({
    pnr: booking.pnr,
    bookingRef: booking.bookingRef,
    status: booking.status,
    operatorName: booking.schedule.bus.operator.name,
    busName: booking.schedule.bus.name,
    busNumber: booking.schedule.bus.busNumber,
    originCity: booking.schedule.route.originCity.name,
    destinationCity: booking.schedule.route.destinationCity.name,
    departureTime: booking.schedule.departureTime,
    arrivalTime: booking.schedule.arrivalTime,
    bookedAt: booking.createdAt,
    boardingPoint: `${booking.boardingPoint.name} (${booking.boardingPoint.address})`,
    droppingPoint: `${booking.droppingPoint.name} (${booking.droppingPoint.address})`,
    contactPhone: booking.contactPhone,
    contactEmail: booking.contactEmail,
    totalAmount: booking.totalAmount,
    passengers: booking.seats.map((bs) => ({
      fullName: bs.passenger.fullName,
      age: bs.passenger.age,
      gender: bs.passenger.gender,
      seatNumber: bs.seat.seatNumber,
      fare: bs.fare,
    })),
  });

  if (booking.ticketPdfUrl !== ticketUrl) {
    await prisma.booking.update({
      where: { id: booking.id },
      data: { ticketPdfUrl: ticketUrl },
    });
  }

  return {
    booking,
    ticketPdfUrl: ticketUrl,
  };
}

export async function createRoundTripBookings(
  userId: string,
  input: {
    outbound: Omit<Parameters<typeof createBooking>[1], 'roundTripGroupId'>;
    returnLeg: Omit<Parameters<typeof createBooking>[1], 'roundTripGroupId'>;
  }
) {
  const roundTripGroupId = uuidv4();
  const outbound = await createBooking(userId, { ...input.outbound, roundTripGroupId });
  try {
    const returnBooking = await createBooking(userId, { ...input.returnLeg, roundTripGroupId });
    return {
      roundTripGroupId,
      outbound,
      returnBooking,
      combinedTotalAmount:
        Math.round(((outbound?.totalAmount ?? 0) + (returnBooking?.totalAmount ?? 0)) * 100) / 100,
    };
  } catch (err) {
    return {
      roundTripGroupId,
      outbound,
      returnBooking: null,
      partialFailure: err instanceof Error ? err.message : 'Return leg reservation failed',
      combinedTotalAmount: outbound?.totalAmount ?? 0,
    };
  }
}

export async function rescheduleBooking(
  bookingId: string,
  userId: string,
  input: {
    newScheduleId: string;
    seatIds: string[];
    boardingPointId?: string;
    droppingPointId?: string;
  }
) {
  const original = await prisma.booking.findUnique({
    where: { id: bookingId },
    include: {
      passengers: true,
      seats: { where: { status: BookingSeatStatus.CONFIRMED }, include: { seat: true, passenger: true } },
      schedule: { include: { route: true } },
    },
  });
  if (!original) throw new NotFoundError('Booking not found');
  if (original.userId !== userId) throw new ForbiddenError('Not authorized to reschedule');
  if (original.status !== BookingStatus.CONFIRMED) {
    throw new BadRequestError('Only confirmed bookings can be rescheduled');
  }
  if (input.seatIds.length !== original.seats.length) {
    throw new BadRequestError(`Please select exactly ${original.seats.length} seat(s) to reschedule`);
  }

  const newSchedule = await prisma.busSchedule.findUnique({
    where: { id: input.newScheduleId },
    include: {
      bus: { include: { seatLayout: { include: { seats: true } } } },
      route: {
        include: {
          boardingPoints: { orderBy: { offsetMinutes: 'asc' } },
          droppingPoints: { orderBy: { offsetMinutes: 'asc' } },
        },
      },
    },
  });
  if (!newSchedule || !newSchedule.isActive) {
    throw new NotFoundError('Target schedule not found or inactive');
  }

  const boardingPointId =
    input.boardingPointId ?? newSchedule.route.boardingPoints[0]?.id ?? original.boardingPointId;
  const droppingPointId =
    input.droppingPointId ?? newSchedule.route.droppingPoints[0]?.id ?? original.droppingPointId;

  const rescheduled = await prisma.$transaction(
    async (tx) => {
      await tx.$queryRaw`SELECT id FROM bus_schedules WHERE id = ${newSchedule.id} FOR UPDATE`;
      const conflict = await tx.bookingSeat.findFirst({
        where: {
          scheduleId: newSchedule.id,
          seatId: { in: input.seatIds },
          status: BookingSeatStatus.CONFIRMED,
        },
      });
      if (conflict) {
        throw new ConflictError('One or more selected seats on the new schedule are unavailable');
      }

      const validSeats = newSchedule.bus.seatLayout.seats.filter(
        (s) => input.seatIds.includes(s.id) && s.objectType === 'SEAT'
      );
      if (validSeats.length !== input.seatIds.length) {
        throw new BadRequestError('Selected seats do not match target coach layout');
      }

      await tx.bookingSeat.updateMany({
        where: { bookingId: original.id, status: BookingSeatStatus.CONFIRMED },
        data: { status: BookingSeatStatus.CANCELLED },
      });
      await tx.booking.update({
        where: { id: original.id },
        data: { status: BookingStatus.CANCELLED },
      });

      const baseFare = validSeats.reduce(
        (sum, s) => sum + Math.round(newSchedule.baseFare * s.priceMultiplier),
        0
      );
      const taxAmount = Math.round(baseFare * 0.05 * 100) / 100;
      const convenienceFee = validSeats.length * 25;
      const totalAmount = Math.round((baseFare + taxAmount + convenienceFee) * 100) / 100;

      const created = await tx.booking.create({
        data: {
          pnr: generatePnr(),
          bookingRef: generateBookingRef(),
          userId,
          scheduleId: newSchedule.id,
          boardingPointId,
          droppingPointId,
          contactPhone: original.contactPhone,
          contactEmail: original.contactEmail,
          baseFare,
          taxAmount,
          convenienceFee,
          discountAmount: 0,
          totalAmount,
          rescheduledFromBookingId: original.id,
          status: BookingStatus.CONFIRMED,
        },
      });

      const qrToken = signBookingQrToken({
        bookingId: created.id,
        pnr: created.pnr,
        scheduleId: newSchedule.id,
      });
      await tx.booking.update({ where: { id: created.id }, data: { qrToken } });

      const newPassengers = original.seats.map((oldSeat) => ({
        id: uuidv4(),
        bookingId: created.id,
        fullName: oldSeat.passenger.fullName,
        age: oldSeat.passenger.age,
        gender: oldSeat.passenger.gender,
        passengerType: oldSeat.passenger.passengerType,
      }));
      await tx.bookingPassenger.createMany({ data: newPassengers });
      await tx.bookingSeat.createMany({
        data: validSeats.map((s, idx) => ({
          bookingId: created.id,
          scheduleId: newSchedule.id,
          seatId: s.id,
          passengerId: newPassengers[idx].id,
          fare: Math.round(newSchedule.baseFare * s.priceMultiplier),
          status: BookingSeatStatus.CONFIRMED,
        })),
      });

      await tx.notification.create({
        data: {
          userId,
          title: 'Ticket Rescheduled',
          body: `PNR ${original.pnr} rescheduled to new PNR ${created.pnr}.`,
          type: 'BOOKING',
          metadata: { bookingId: created.id, oldBookingId: original.id, pnr: created.pnr },
        },
      });

      return tx.booking.findUnique({
        where: { id: created.id },
        include: {
          passengers: true,
          seats: { include: { seat: true, passenger: true } },
          schedule: { include: { bus: { include: { operator: true } }, route: { include: { originCity: true, destinationCity: true } } } },
        },
      });
    },
    { maxWait: 10000, timeout: 25000 }
  );

  emitSeatEvent('seat:released', original.scheduleId, original.seats.map((s) => s.seatId), {
    reason: 'RESCHEDULED',
  });
  emitSeatEvent('seat:booked', newSchedule.id, input.seatIds, {
    bookingId: rescheduled?.id,
  });
  if (rescheduled) {
    const reschedTitle = 'Ticket Rescheduled';
    const reschedBody = `PNR ${original.pnr} rescheduled to new PNR ${rescheduled.pnr}.`;
    emitUserNotification(userId, {
      title: reschedTitle,
      body: reschedBody,
      type: 'BOOKING',
      bookingId: rescheduled.id,
      pnr: rescheduled.pnr,
      createdAt: new Date().toISOString(),
    });
    void sendPushToUser({
      userId,
      title: reschedTitle,
      body: reschedBody,
      preferenceKey: 'bookingUpdates',
      data: {
        type: 'BOOKING',
        bookingId: rescheduled.id,
        pnr: rescheduled.pnr,
      },
    });
  }
  await redisCache.delByPrefix('search:buses:');
  return rescheduled;
}

export async function createJourneyShare(bookingId: string, userId: string) {
  const booking = await prisma.booking.findUnique({ where: { id: bookingId } });
  if (!booking) throw new NotFoundError('Booking not found');
  if (booking.userId !== userId) throw new ForbiddenError('Not authorized');

  const token = uuidv4().replace(/-/g, '').slice(0, 16);
  const share = await prisma.journeyShare.create({
    data: {
      bookingId,
      sharedByUserId: userId,
      token,
      expiresAt: new Date(Date.now() + 48 * 3600 * 1000),
    },
  });
  return {
    token: share.token,
    expiresAt: share.expiresAt,
    sharePath: `/journey-share/${share.token}`,
  };
}

export async function getPublicJourneyShare(token: string) {
  const share = await prisma.journeyShare.findUnique({
    where: { token },
    include: {
      booking: {
        include: {
          boardingPoint: true,
          droppingPoint: true,
          schedule: {
            include: {
              bus: { include: { operator: true } },
              route: { include: { originCity: true, destinationCity: true } },
              gpsLocations: { orderBy: { recordedAt: 'desc' }, take: 1 },
              incidents: { where: { status: { not: 'RESOLVED' } }, orderBy: { createdAt: 'desc' } },
            },
          },
        },
      },
    },
  });
  if (!share || share.expiresAt <= new Date()) {
    throw new NotFoundError('Journey share link expired or invalid');
  }

  const latestGps = share.booking.schedule.gpsLocations[0] ?? null;
  const staleSeconds = latestGps
    ? Math.floor((Date.now() - latestGps.recordedAt.getTime()) / 1000)
    : null;

  return {
    pnr: share.booking.pnr,
    route: `${share.booking.schedule.route.originCity.name} → ${share.booking.schedule.route.destinationCity.name}`,
    busName: `${share.booking.schedule.bus.name} (${share.booking.schedule.bus.busNumber})`,
    operatorName: share.booking.schedule.bus.operator.name,
    status: share.booking.schedule.status,
    departureTime: share.booking.schedule.departureTime,
    arrivalTime: share.booking.schedule.arrivalTime,
    boardingPoint: share.booking.boardingPoint.name,
    droppingPoint: share.booking.droppingPoint.name,
    gps: latestGps
      ? {
          latitude: latestGps.latitude,
          longitude: latestGps.longitude,
          speedKmh: latestGps.speedKmh,
          stopName: latestGps.stopName,
          recordedAt: latestGps.recordedAt,
          staleSeconds,
          isStale: (staleSeconds ?? 999) > 180,
        }
      : null,
    activeIncidents: share.booking.schedule.incidents,
  };
}

export async function createLuggageTag(
  bookingId: string,
  userId: string,
  description?: string
) {
  const booking = await prisma.booking.findUnique({ where: { id: bookingId } });
  if (!booking) throw new NotFoundError('Booking not found');
  if (booking.userId !== userId) throw new ForbiddenError('Not authorized');
  if (
    booking.status === BookingStatus.CANCELLED ||
    booking.status === BookingStatus.PENDING_PAYMENT
  ) {
    throw new BadRequestError(
      'Luggage tags can only be generated for confirmed bookings',
      'LUGGAGE_TAG_NOT_ALLOWED'
    );
  }

  const tagCode = `LUG-${booking.pnr.slice(-5)}-${uuidv4().slice(0, 4).toUpperCase()}`;
  return prisma.luggageTag.create({
    data: {
      bookingId,
      scheduleId: booking.scheduleId,
      tagCode,
      description: description?.trim() || 'Checked Baggage',
    },
  });
}

export async function listBookingLuggageTags(bookingId: string, userId: string) {
  const booking = await prisma.booking.findUnique({ where: { id: bookingId } });
  if (!booking) throw new NotFoundError('Booking not found');
  if (booking.userId !== userId) throw new ForbiddenError('Not authorized');
  return prisma.luggageTag.findMany({
    where: { bookingId },
    orderBy: { createdAt: 'desc' },
  });
}
