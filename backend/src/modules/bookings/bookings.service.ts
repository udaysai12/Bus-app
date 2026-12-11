import { v4 as uuidv4 } from 'uuid';
import {
  BookingSeatStatus,
  BookingStatus,
  ReservationStatus,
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
import { validateCouponForUser } from '../coupons/coupons.service';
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
    idempotencyKey?: string;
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
    include: { seat: true, schedule: true },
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
  const seatPriceMap = new Map(
    reservations.map((r) => [r.seatId, Math.round(schedule.baseFare * r.seat.priceMultiplier)])
  );
  const baseFare = input.passengers.reduce((sum, p) => sum + (seatPriceMap.get(p.seatId) ?? 0), 0);
  const taxAmount = Math.round(baseFare * 0.05 * 100) / 100;
  const convenienceFee = input.passengers.length * 25;

  let discountAmount = 0;
  let couponId: string | null = null;
  let appliedCode: string | null = null;
  if (input.couponCode && input.couponCode.trim()) {
    const validated = await validateCouponForUser(input.couponCode, baseFare, userId);
    discountAmount = validated.discountAmount;
    couponId = validated.couponId;
    appliedCode = validated.code;
  }

  const totalAmount = Math.max(0, Math.round((baseFare + taxAmount + convenienceFee - discountAmount) * 100) / 100);

  const bookingId = await prisma.$transaction(
    async (tx) => {
      await tx.$queryRaw`SELECT id FROM bus_schedules WHERE id = ${schedule.id} FOR UPDATE`;

      const conflicts = await tx.bookingSeat.findMany({
        where: {
          scheduleId: schedule.id,
          seatId: { in: Array.from(reservedSeatIds) },
          status: BookingSeatStatus.CONFIRMED,
        },
      });
      if (conflicts.length > 0) {
        throw new ConflictError('One or more seats were already booked', 'SEAT_UNAVAILABLE');
      }

      const booking = await tx.booking.create({
        data: {
          pnr: generatePnr(),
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
          discountAmount,
          totalAmount,
          couponCode: appliedCode,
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
        status: BookingSeatStatus.CONFIRMED,
      }));

      await tx.bookingPassenger.createMany({ data: passengerRows });
      await tx.bookingSeat.createMany({ data: seatRows });

      if (couponId) {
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
    await redisCache.del('coupons:active');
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
    if (
      hasAllSeatsCancelled(b) &&
      (b.status === BookingStatus.CONFIRMED || b.status === BookingStatus.PARTIALLY_CANCELLED)
    ) {
      return { ...b, status: BookingStatus.CANCELLED };
    }
    if (
      isCompleted(b) &&
      (b.status === BookingStatus.CONFIRMED || b.status === BookingStatus.PARTIALLY_CANCELLED)
    ) {
      return { ...b, status: BookingStatus.COMPLETED };
    }
    return b;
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
