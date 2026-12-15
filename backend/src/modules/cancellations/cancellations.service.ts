import { z } from 'zod';
import { BookingSeatStatus, BookingStatus, RefundStatus } from '@prisma/client';
import { prisma } from '../../config/prisma';
import { redisCache } from '../../config/redis';
import {
  BadRequestError,
  ForbiddenError,
  NotFoundError,
} from '../../utils/apiResponse';
import { generateCancellationRef, generateRefundRef } from '../../utils/generators';
import { emitSeatEvent, emitUserNotification } from '../../realtime/socket';
import { recordRefundLedger } from '../finance/ledger.helper';
import { sendPushToUser } from '../notifications/fcm.service';

export const cancelBookingSchema = z.object({
  reason: z.string().trim().min(3).max(300).default('Change of travel plans'),
  seatIds: z.array(z.string().uuid()).optional(),
});

export function calculateCancellationCharges(departureTime: Date, refundableBase: number) {
  const hoursUntilDeparture = (departureTime.getTime() - Date.now()) / 3_600_000;
  let feePercentage = 100;
  if (hoursUntilDeparture >= 24) {
    feePercentage = 10;
  } else if (hoursUntilDeparture >= 12) {
    feePercentage = 25;
  } else if (hoursUntilDeparture >= 4) {
    feePercentage = 50;
  }

  const cancellationFee = Math.round(((refundableBase * feePercentage) / 100) * 100) / 100;
  const refundAmount = Math.max(0, Math.round((refundableBase - cancellationFee) * 100) / 100);
  return { feePercentage, cancellationFee, refundAmount };
}

export async function cancelBooking(
  bookingId: string,
  userId: string,
  input: { reason: string; seatIds?: string[] },
  isAdmin = false
) {
  const booking = await prisma.booking.findUnique({
    where: { id: bookingId },
    include: {
      seats: { include: { seat: true } },
      schedule: { include: { bus: true } },
    },
  });

  if (!booking) throw new NotFoundError('Booking not found');
  if (!isAdmin && booking.userId !== userId) {
    throw new ForbiddenError('Not authorized to cancel this booking');
  }
  if (
    booking.status !== BookingStatus.CONFIRMED &&
    booking.status !== BookingStatus.PARTIALLY_CANCELLED
  ) {
    throw new BadRequestError(`Booking in ${booking.status} status cannot be cancelled`);
  }

  const activeSeats = booking.seats.filter((s) => s.status === BookingSeatStatus.CONFIRMED);
  if (activeSeats.length === 0) {
    throw new BadRequestError('No active seats remaining to cancel');
  }

  const targetSeatIds =
    input.seatIds && input.seatIds.length > 0
      ? input.seatIds
      : activeSeats.map((s) => s.seatId);

  const seatsToCancel = activeSeats.filter((s) => targetSeatIds.includes(s.seatId));
  if (seatsToCancel.length === 0) {
    throw new BadRequestError('None of the specified seats are active on this booking');
  }

  const cancellingAll = seatsToCancel.length === activeSeats.length;
  const seatFareTotal = seatsToCancel.reduce((sum, s) => sum + s.fare, 0);
  // Proportional coupon discount reversal so partial cancellations don't over-refund discounted tickets
  const proportionalDiscount =
    booking.discountAmount > 0 && booking.baseFare > 0
      ? Math.round((booking.discountAmount * (seatFareTotal / booking.baseFare)) * 100) / 100
      : 0;
  const refundableBase = Math.max(0, seatFareTotal - proportionalDiscount);
  const { cancellationFee, refundAmount, feePercentage } = calculateCancellationCharges(
    booking.schedule.departureTime,
    refundableBase
  );

  const result = await prisma.$transaction(async (tx) => {
    await tx.bookingSeat.updateMany({
      where: {
        bookingId,
        seatId: { in: seatsToCancel.map((s) => s.seatId) },
        status: BookingSeatStatus.CONFIRMED,
      },
      data: { status: BookingSeatStatus.CANCELLED },
    });

    const newStatus = cancellingAll
      ? BookingStatus.CANCELLED
      : BookingStatus.PARTIALLY_CANCELLED;

    await tx.booking.update({
      where: { id: bookingId },
      data: { status: newStatus },
    });

    const cancellation = await tx.cancellation.create({
      data: {
        bookingId,
        cancellationRef: generateCancellationRef(),
        cancelledSeats: seatsToCancel.map((s) => ({
          seatId: s.seatId,
          seatNumber: s.seat.seatNumber,
          fare: s.fare,
        })),
        reason: input.reason,
        cancellationFee,
        refundAmount,
        isPartial: !cancellingAll,
      },
    });

    const refund = await tx.refund.create({
      data: {
        cancellationId: cancellation.id,
        refundRef: generateRefundRef(),
        amount: refundAmount,
        status: refundAmount > 0 ? RefundStatus.PROCESSING : RefundStatus.COMPLETED,
        processedAt: refundAmount === 0 ? new Date() : null,
      },
    });

    await recordRefundLedger(tx, {
      operatorId: booking.schedule.bus.operatorId,
      bookingId,
      refundId: refund.id,
      refundRef: refund.refundRef,
      pnr: booking.pnr,
      refundAmount,
    });

    await tx.notification.create({
      data: {
        userId: booking.userId,
        title: cancellingAll ? 'Booking Cancelled' : 'Partial Seat Cancellation',
        body: `PNR ${booking.pnr}: ${seatsToCancel.length} seat(s) cancelled. Refund of INR ${refundAmount} (${100 - feePercentage}% slab) initiated.`,
        type: 'REFUND',
        metadata: { bookingId, cancellationRef: cancellation.cancellationRef, refundAmount },
      },
    });

    return { cancellation, refund, bookingStatus: newStatus };
  }, { maxWait: 10000, timeout: 20000 });

  emitSeatEvent(
    'seat:released',
    booking.scheduleId,
    seatsToCancel.map((s) => s.seatId),
    { reason: 'BOOKING_CANCELLED' }
  );
  const cancelTitle = 'Cancellation & Refund Update';
  const cancelBody = `PNR ${booking.pnr}: ${seatsToCancel.length} seat(s) cancelled. Refund of INR ${result.refund.amount} initiated.`;
  emitUserNotification(booking.userId, {
    title: cancelTitle,
    body: cancelBody,
    type: 'REFUND',
    bookingId,
    refundAmount: result.refund.amount,
    createdAt: new Date().toISOString(),
  });
  void sendPushToUser({
    userId: booking.userId,
    title: cancelTitle,
    body: cancelBody,
    preferenceKey: 'bookingUpdates',
    data: {
      type: 'REFUND',
      bookingId,
      pnr: booking.pnr,
    },
  });
  await redisCache.delByPrefix('search:buses:');

  return result;
}

export async function getRefundStatus(bookingId: string, userId: string, isAdmin = false) {
  const booking = await prisma.booking.findUnique({
    where: { id: bookingId },
    include: {
      cancellations: {
        include: { refund: true },
        orderBy: { createdAt: 'desc' },
      },
    },
  });
  if (!booking) throw new NotFoundError('Booking not found');
  if (!isAdmin && booking.userId !== userId) throw new ForbiddenError('Not authorized');
  return {
    bookingId: booking.id,
    pnr: booking.pnr,
    status: booking.status,
    cancellations: booking.cancellations,
  };
}
