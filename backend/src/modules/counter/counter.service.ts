import { v4 as uuidv4 } from 'uuid';
import {
  BookingChannel,
  BookingSeatStatus,
  BookingStatus,
  Gender,
  LedgerEntryType,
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
import { signBookingQrToken } from '../../utils/qrToken';
import {
  normalizeSegmentRange,
  segmentsOverlap,
} from '../../utils/segmentOverlap';
import { emitSeatEvent } from '../../realtime/socket';
import { recordBookingLedger } from '../finance/ledger.helper';
import { computeDynamicSeatFare } from '../pricing/pricing.service';

export async function createCounterBooking(
  staffUserId: string,
  staffOperatorId: string | null | undefined,
  input: {
    scheduleId: string;
    counterId?: string;
    boardingPointId: string;
    droppingPointId: string;
    contactPhone: string;
    contactEmail?: string;
    paymentMethod: 'CASH' | 'UPI' | 'CARD';
    fromStopOrder?: number;
    toStopOrder?: number;
    passengers: Array<{
      seatId: string;
      fullName: string;
      age: number;
      gender: Gender;
      passengerType?: 'ADULT' | 'CHILD' | 'SENIOR';
    }>;
  }
) {
  const { fromStopOrder, toStopOrder } = normalizeSegmentRange(
    input.fromStopOrder,
    input.toStopOrder
  );

  const schedule = await prisma.busSchedule.findUnique({
    where: { id: input.scheduleId },
    include: {
      bus: {
        include: {
          operator: true,
          seatLayout: { include: { seats: true } },
        },
      },
      route: { include: { originCity: true, destinationCity: true } },
    },
  });
  if (!schedule) throw new NotFoundError('Bus schedule not found');
  if (staffOperatorId && schedule.bus.operatorId !== staffOperatorId) {
    throw new ForbiddenError('Cannot issue counter tickets for another operator schedule');
  }

  const seatIds = Array.from(new Set(input.passengers.map((p) => p.seatId)));
  if (seatIds.length !== input.passengers.length || seatIds.length === 0) {
    throw new BadRequestError('Provide unique valid seats for each counter passenger');
  }

  const [fareRules, festivals, confirmedCount] = await Promise.all([
    prisma.fareRule.findMany({ where: { isActive: true } }),
    prisma.festivalCalendar.findMany({ where: { isActive: true } }),
    prisma.bookingSeat.count({
      where: { scheduleId: schedule.id, status: BookingSeatStatus.CONFIRMED },
    }),
  ]);
  const occupancyPct = (confirmedCount / Math.max(1, schedule.bus.totalSeats)) * 100;
  const seatMap = new Map(schedule.bus.seatLayout.seats.map((s) => [s.id, s]));

  const fareBySeatId = new Map<string, number>();
  for (const sid of seatIds) {
    const seat = seatMap.get(sid);
    if (!seat || seat.objectType !== 'SEAT') {
      throw new BadRequestError(`Seat ${sid} is not a bookable seat on this bus`);
    }
    const calc = computeDynamicSeatFare({
      scheduleBaseFare: schedule.baseFare,
      seatMultiplier: seat.priceMultiplier,
      seatType: seat.seatType,
      occupancyPct,
      departureTime: schedule.departureTime,
      operatorId: schedule.bus.operatorId,
      routeId: schedule.routeId,
      fareRules,
      festivals,
    });
    fareBySeatId.set(sid, calc.finalFare);
  }

  const baseFare = input.passengers.reduce(
    (sum, p) => sum + (fareBySeatId.get(p.seatId) ?? schedule.baseFare),
    0
  );
  const taxAmount = Math.round(baseFare * 0.05 * 100) / 100;
  const convenienceFee = 0;
  const totalAmount = Math.round((baseFare + taxAmount) * 100) / 100;

  const booking = await prisma.$transaction(
    async (tx) => {
      await tx.$queryRaw`SELECT id FROM bus_schedules WHERE id = ${schedule.id} FOR UPDATE`;

      const [existingSeats, activeBlocks] = await Promise.all([
        tx.bookingSeat.findMany({
          where: {
            scheduleId: schedule.id,
            seatId: { in: seatIds },
            status: BookingSeatStatus.CONFIRMED,
          },
          select: { seatId: true, fromStopOrder: true, toStopOrder: true },
        }),
        tx.seatBlock.findMany({
          where: { scheduleId: schedule.id, seatId: { in: seatIds }, status: 'ACTIVE' },
          select: { seatId: true, fromStopOrder: true, toStopOrder: true },
        }),
      ]);

      const conflict = existingSeats.some((c) =>
        segmentsOverlap(fromStopOrder, toStopOrder, c.fromStopOrder, c.toStopOrder)
      );
      if (conflict) {
        throw new ConflictError('One or more seats are already booked on this segment');
      }
      const blocked = activeBlocks.some((b) =>
        segmentsOverlap(fromStopOrder, toStopOrder, b.fromStopOrder, b.toStopOrder)
      );
      if (blocked) {
        throw new ConflictError('One or more selected seats are blocked');
      }

      const created = await tx.booking.create({
        data: {
          pnr: generatePnr(),
          bookingRef: generateBookingRef(),
          userId: staffUserId,
          scheduleId: schedule.id,
          boardingPointId: input.boardingPointId,
          droppingPointId: input.droppingPointId,
          contactPhone: input.contactPhone,
          contactEmail: input.contactEmail?.trim() || 'counter@lsdtravels.com',
          baseFare,
          taxAmount,
          convenienceFee,
          discountAmount: 0,
          totalAmount,
          channel: BookingChannel.COUNTER,
          counterId: input.counterId ?? null,
          collectedByUserId: staffUserId,
          paymentMethodLabel: input.paymentMethod,
          status: BookingStatus.CONFIRMED,
        },
      });

      const qrToken = signBookingQrToken({
        bookingId: created.id,
        pnr: created.pnr,
        scheduleId: schedule.id,
      });
      await tx.booking.update({ where: { id: created.id }, data: { qrToken } });

      const passengerRows = input.passengers.map((p) => ({
        id: uuidv4(),
        bookingId: created.id,
        fullName: p.fullName,
        age: p.age,
        gender: p.gender,
        passengerType: p.passengerType ?? 'ADULT',
      }));
      await tx.bookingPassenger.createMany({ data: passengerRows });
      await tx.bookingSeat.createMany({
        data: input.passengers.map((p, idx) => ({
          bookingId: created.id,
          scheduleId: schedule.id,
          seatId: p.seatId,
          passengerId: passengerRows[idx].id,
          fare: fareBySeatId.get(p.seatId) ?? schedule.baseFare,
          fromStopOrder,
          toStopOrder,
          status: BookingSeatStatus.CONFIRMED,
        })),
      });

      await recordBookingLedger(
        tx,
        {
          id: created.id,
          pnr: created.pnr,
          userId: staffUserId,
          totalAmount,
          baseFare,
          counterId: input.counterId,
          collectedByUserId: staffUserId,
          paymentMethodLabel: input.paymentMethod,
          schedule: { bus: { operatorId: schedule.bus.operatorId, operator: schedule.bus.operator } },
        },
        { isCashCollected: true }
      );

      return tx.booking.findUnique({
        where: { id: created.id },
        include: {
          passengers: true,
          seats: { include: { seat: true, passenger: true } },
          boardingPoint: true,
          droppingPoint: true,
        },
      });
    },
    { maxWait: 10000, timeout: 25000 }
  );

  emitSeatEvent('seat:booked', schedule.id, seatIds, {
    bookingId: booking?.id,
    channel: 'COUNTER',
  });
  await redisCache.delByPrefix('search:buses:');
  return booking;
}

export async function getCounterShiftSummary(staffUserId: string, operatorId?: string | null) {
  const since = new Date();
  since.setHours(0, 0, 0, 0);

  const bookings = await prisma.booking.findMany({
    where: {
      channel: BookingChannel.COUNTER,
      ...(operatorId ? { schedule: { bus: { operatorId } } } : { collectedByUserId: staffUserId }),
      createdAt: { gte: since },
      status: { in: [BookingStatus.CONFIRMED, BookingStatus.PARTIALLY_CANCELLED] },
    },
    include: {
      seats: { select: { seat: { select: { seatNumber: true } } } },
      schedule: {
        select: {
          departureTime: true,
          bus: { select: { name: true, busNumber: true } },
          route: {
            select: {
              originCity: { select: { name: true } },
              destinationCity: { select: { name: true } },
            },
          },
        },
      },
    },
    orderBy: { createdAt: 'desc' },
  });

  const cashTotal = bookings
    .filter((b) => (b.paymentMethodLabel ?? 'CASH') === 'CASH')
    .reduce((sum, b) => sum + b.totalAmount, 0);
  const upiCardTotal = bookings
    .filter((b) => (b.paymentMethodLabel ?? 'CASH') !== 'CASH')
    .reduce((sum, b) => sum + b.totalAmount, 0);

  const ledgerCount = await prisma.ledgerEntry.count({
    where: {
      staffUserId,
      type: LedgerEntryType.COUNTER_CASH_IN,
      createdAt: { gte: since },
    },
  });

  return {
    shiftDate: since.toISOString(),
    ticketCount: bookings.length,
    cashTotal: Math.round(cashTotal * 100) / 100,
    digitalTotal: Math.round(upiCardTotal * 100) / 100,
    grandTotal: Math.round((cashTotal + upiCardTotal) * 100) / 100,
    ledgerCount,
    recentBookings: bookings.slice(0, 20),
  };
}
