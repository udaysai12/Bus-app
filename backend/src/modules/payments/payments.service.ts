import crypto from 'crypto';
import {
  BookingSeatStatus,
  BookingStatus,
  PaymentProvider,
  PaymentStatus,
  ReservationStatus,
} from '@prisma/client';
import { prisma } from '../../config/prisma';
import { redisCache } from '../../config/redis';
import { env } from '../../config/env';
import {
  BadRequestError,
  ForbiddenError,
  NotFoundError,
} from '../../utils/apiResponse';
import { emitSeatEvent, emitUserNotification } from '../../realtime/socket';

export async function createPaymentOrder(
  userId: string,
  bookingId: string,
  provider: PaymentProvider
) {
  const booking = await prisma.booking.findUnique({
    where: { id: bookingId },
  });
  if (!booking) throw new NotFoundError('Booking not found');
  if (booking.userId !== userId) throw new ForbiddenError('Not authorized for this booking');
  if (booking.status === BookingStatus.CONFIRMED) {
    throw new BadRequestError('Booking is already paid and confirmed');
  }
  if (booking.status === BookingStatus.CANCELLED) {
    throw new BadRequestError('Cannot pay for a cancelled booking');
  }

  const orderId =
    provider === PaymentProvider.RAZORPAY && env.RAZORPAY_KEY_ID
      ? `order_rzp_${Date.now()}`
      : `order_mock_${Date.now()}_${Math.floor(Math.random() * 1000)}`;

  const payment = await prisma.payment.create({
    data: {
      bookingId,
      provider,
      amount: booking.totalAmount,
      currency: 'INR',
      gatewayOrderId: orderId,
      status: PaymentStatus.CREATED,
    },
  });

  return {
    payment,
    gatewayConfig: {
      provider,
      orderId,
      amountPaise: Math.round(booking.totalAmount * 100),
      currency: 'INR',
      keyId: provider === PaymentProvider.RAZORPAY ? env.RAZORPAY_KEY_ID : 'mock_lsd_key',
    },
  };
}

export async function verifyPayment(
  userId: string,
  input: {
    paymentId: string;
    outcome: 'SUCCESS' | 'FAILED' | 'PENDING' | 'TIMEOUT';
    gatewayPaymentId?: string;
    gatewaySignature?: string;
    failureReason?: string;
  }
) {
  const payment = await prisma.payment.findUnique({
    where: { id: input.paymentId },
    include: {
      booking: {
        include: {
          seats: true,
          schedule: { include: { route: { include: { originCity: true, destinationCity: true } } } },
        },
      },
    },
  });
  if (!payment) throw new NotFoundError('Payment record not found');
  if (payment.booking.userId !== userId) throw new ForbiddenError('Not authorized');

  if (payment.status === PaymentStatus.SUCCESS) {
    return { payment, bookingStatus: payment.booking.status };
  }

  // Verify Razorpay HMAC if real Razorpay provider is configured
  if (
    payment.provider === PaymentProvider.RAZORPAY &&
    env.RAZORPAY_KEY_SECRET &&
    input.outcome === 'SUCCESS'
  ) {
    if (!input.gatewayPaymentId || !input.gatewaySignature) {
      throw new BadRequestError('Missing Razorpay payment signature');
    }
    const expected = crypto
      .createHmac('sha256', env.RAZORPAY_KEY_SECRET)
      .update(`${payment.gatewayOrderId}|${input.gatewayPaymentId}`)
      .digest('hex');
    if (expected !== input.gatewaySignature) {
      throw new BadRequestError('Invalid Razorpay signature', 'PAYMENT_SIGNATURE_INVALID');
    }
  }

  if (input.outcome !== 'SUCCESS') {
    const mappedStatus =
      input.outcome === 'PENDING'
        ? PaymentStatus.PENDING
        : input.outcome === 'TIMEOUT'
          ? PaymentStatus.TIMEOUT
          : PaymentStatus.FAILED;

    const updated = await prisma.$transaction(
      async (tx) => {
        const p = await tx.payment.update({
          where: { id: payment.id },
          data: {
            status: mappedStatus,
            failureReason: input.failureReason ?? `Payment ${input.outcome.toLowerCase()}`,
          },
        });
        await tx.paymentTransaction.create({
          data: {
            paymentId: payment.id,
            eventType: `PAYMENT_${input.outcome}`,
            gatewayTxnId: input.gatewayPaymentId,
            status: mappedStatus,
            rawPayload: input as never,
          },
        });
        if (mappedStatus === PaymentStatus.FAILED || mappedStatus === PaymentStatus.TIMEOUT) {
          await tx.booking.update({
            where: { id: payment.bookingId },
            data: { status: BookingStatus.FAILED },
          });
          await tx.bookingSeat.updateMany({
            where: { bookingId: payment.bookingId },
            data: { status: BookingSeatStatus.CANCELLED },
          });
          if (payment.booking.reservationId) {
            await tx.seatReservation.updateMany({
              where: {
                groupId: payment.booking.reservationId,
                status: ReservationStatus.ACTIVE,
              },
              data: { status: ReservationStatus.RELEASED },
            });
          }
        }
        return p;
      },
      { maxWait: 10000, timeout: 20000 }
    );

    if (mappedStatus === PaymentStatus.FAILED || mappedStatus === PaymentStatus.TIMEOUT) {
      emitSeatEvent(
        'seat:released',
        payment.booking.scheduleId,
        payment.booking.seats.map((s) => s.seatId),
        { reason: 'PAYMENT_FAILED' }
      );
      await redisCache.delByPrefix('search:buses:');
    }

    return { payment: updated, bookingStatus: BookingStatus.FAILED };
  }

  const confirmed = await prisma.$transaction(
    async (tx) => {
      const p = await tx.payment.update({
        where: { id: payment.id },
        data: {
          status: PaymentStatus.SUCCESS,
          gatewayPaymentId: input.gatewayPaymentId ?? `pay_mock_${Date.now()}`,
          gatewaySignature: input.gatewaySignature ?? 'mock_verified_sig',
          paidAt: new Date(),
        },
      });
      await tx.paymentTransaction.create({
        data: {
          paymentId: payment.id,
          eventType: 'PAYMENT_CAPTURED',
          gatewayTxnId: p.gatewayPaymentId,
          status: PaymentStatus.SUCCESS,
          rawPayload: input as never,
        },
      });
      await tx.booking.update({
        where: { id: payment.bookingId },
        data: { status: BookingStatus.CONFIRMED },
      });
      await tx.bookingSeat.updateMany({
        where: { bookingId: payment.bookingId, status: BookingSeatStatus.CANCELLED },
        data: { status: BookingSeatStatus.CONFIRMED },
      });
      if (payment.booking.reservationId) {
        await tx.seatReservation.updateMany({
          where: { groupId: payment.booking.reservationId },
          data: { status: ReservationStatus.CONVERTED },
        });
      }
      await tx.notification.create({
        data: {
          userId,
          title: 'Booking Confirmed!',
          body: `Your LSD Travels ticket (PNR: ${payment.booking.pnr}) from ${payment.booking.schedule.route.originCity.name} to ${payment.booking.schedule.route.destinationCity.name} is confirmed.`,
          type: 'BOOKING',
          metadata: { bookingId: payment.bookingId, pnr: payment.booking.pnr },
        },
      });
      return p;
    },
    { maxWait: 10000, timeout: 20000 }
  );

  emitSeatEvent(
    'seat:booked',
    payment.booking.scheduleId,
    payment.booking.seats.map((s) => s.seatId),
    { bookingId: payment.bookingId }
  );
  emitUserNotification(userId, {
    title: 'Booking Confirmed!',
    pnr: payment.booking.pnr,
    bookingId: payment.bookingId,
  });

  return { payment: confirmed, bookingStatus: BookingStatus.CONFIRMED };
}

export async function getPaymentById(paymentId: string, userId: string) {
  const payment = await prisma.payment.findUnique({
    where: { id: paymentId },
    include: { booking: { select: { userId: true, pnr: true } }, transactions: true },
  });
  if (!payment) throw new NotFoundError('Payment not found');
  if (payment.booking.userId !== userId) throw new ForbiddenError('Not authorized');
  return payment;
}
