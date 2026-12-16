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
import { signBookingQrToken } from '../../utils/qrToken';
import {
  awardBookingLoyaltyPoints,
  recordBookingLedger,
} from '../finance/ledger.helper';
import { sendPushToUser } from '../notifications/fcm.service';
import { dispatchTicketDelivery } from '../notifications/messaging.service';
import {
  checkAndNotifyMultiBookingDiscount,
  sendRecommendedTripNotification,
} from '../notifications/promoNotification.service';

export function verifyWebhookSignature(rawBody: string, signature?: string): boolean {
  const secret = env.RAZORPAY_WEBHOOK_SECRET || env.RAZORPAY_KEY_SECRET;
  if (!secret) {
    return env.NODE_ENV !== 'production';
  }
  if (!signature) return false;
  const expected = crypto.createHmac('sha256', secret).update(rawBody).digest('hex');
  const a = Buffer.from(signature, 'utf8');
  const b = Buffer.from(expected, 'utf8');
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

async function finalizePaymentSuccess(
  paymentId: string,
  gatewayPaymentId: string | undefined,
  gatewaySignature: string | undefined,
  eventType: string,
  rawPayload: unknown
) {
  const payment = await prisma.payment.findUnique({
    where: { id: paymentId },
    include: {
      booking: {
        include: {
          seats: true,
          schedule: {
            include: {
              bus: { include: { operator: true } },
              route: { include: { originCity: true, destinationCity: true } },
            },
          },
        },
      },
    },
  });
  if (!payment) throw new NotFoundError('Payment record not found');
  if (payment.status === PaymentStatus.SUCCESS) {
    return { payment, bookingStatus: payment.booking.status, alreadyProcessed: true };
  }

  const confirmed = await prisma.$transaction(
    async (tx) => {
      const p = await tx.payment.update({
        where: { id: payment.id },
        data: {
          status: PaymentStatus.SUCCESS,
          gatewayPaymentId: gatewayPaymentId ?? `pay_mock_${Date.now()}`,
          gatewaySignature: gatewaySignature ?? 'verified_sig',
          paidAt: new Date(),
        },
      });
      await tx.paymentTransaction.create({
        data: {
          paymentId: payment.id,
          eventType,
          gatewayTxnId: p.gatewayPaymentId,
          status: PaymentStatus.SUCCESS,
          rawPayload: rawPayload as never,
        },
      });
      const qrToken =
        payment.booking.qrToken ??
        signBookingQrToken({
          bookingId: payment.bookingId,
          pnr: payment.booking.pnr,
          scheduleId: payment.booking.scheduleId,
        });
      await tx.booking.update({
        where: { id: payment.bookingId },
        data: { status: BookingStatus.CONFIRMED, qrToken },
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
      if (payment.booking.couponCode && payment.booking.discountAmount > 0) {
        await tx.coupon.updateMany({
          where: { code: payment.booking.couponCode },
          data: { spentBudget: { increment: payment.booking.discountAmount } },
        });
      }
      await recordBookingLedger(
        tx,
        { ...payment.booking, paymentMethodLabel: payment.provider },
        { paymentId: payment.id }
      );
      await awardBookingLoyaltyPoints(
        tx,
        payment.booking.userId,
        payment.bookingId,
        payment.booking.pnr,
        payment.booking.totalAmount
      );
      await tx.notification.create({
        data: {
          userId: payment.booking.userId,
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
  const confirmTitle = 'Booking Confirmed!';
  const confirmBody = `Your LSD Travels ticket (PNR: ${payment.booking.pnr}) from ${payment.booking.schedule.route.originCity.name} to ${payment.booking.schedule.route.destinationCity.name} is confirmed.`;
  emitUserNotification(payment.booking.userId, {
    title: confirmTitle,
    body: confirmBody,
    type: 'BOOKING',
    pnr: payment.booking.pnr,
    bookingId: payment.bookingId,
    createdAt: new Date().toISOString(),
  });
  void sendPushToUser({
    userId: payment.booking.userId,
    title: confirmTitle,
    body: confirmBody,
    preferenceKey: 'bookingUpdates',
    data: {
      type: 'BOOKING',
      bookingId: payment.bookingId,
      pnr: payment.booking.pnr,
      scheduleId: payment.booking.scheduleId,
    },
  });

  void checkAndNotifyMultiBookingDiscount(
    payment.booking.userId,
    payment.bookingId
  );
  void sendRecommendedTripNotification(payment.booking.userId);
  void dispatchTicketDelivery({
    bookingId: payment.bookingId,
    userId: payment.booking.userId,
    phone: payment.booking.contactPhone,
    pnr: payment.booking.pnr,
    routeLabel: `${payment.booking.schedule.route.originCity.name} -> ${payment.booking.schedule.route.destinationCity.name}`,
    departureIso: payment.booking.schedule.departureTime.toISOString(),
  });

  return { payment: confirmed, bookingStatus: BookingStatus.CONFIRMED, alreadyProcessed: false };
}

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

  const finalized = await finalizePaymentSuccess(
    payment.id,
    input.gatewayPaymentId,
    input.gatewaySignature,
    'PAYMENT_CAPTURED',
    input
  );
  return { payment: finalized.payment, bookingStatus: finalized.bookingStatus };
}

export async function handlePaymentWebhook(input: {
  rawBody: string;
  signature?: string;
  body: {
    event?: string;
    orderId?: string;
    paymentId?: string;
    gatewayPaymentId?: string;
    payload?: { payment?: { entity?: { id?: string; order_id?: string; status?: string } } };
  };
}) {
  if (!verifyWebhookSignature(input.rawBody, input.signature)) {
    throw new BadRequestError('Invalid webhook signature', 'WEBHOOK_SIGNATURE_INVALID');
  }

  const orderId =
    input.body.orderId ?? input.body.payload?.payment?.entity?.order_id;
  const gatewayPaymentId =
    input.body.gatewayPaymentId ?? input.body.payload?.payment?.entity?.id;
  const event = (input.body.event ?? 'payment.captured').toLowerCase();

  const payment = await prisma.payment.findFirst({
    where: {
      OR: [
        ...(input.body.paymentId ? [{ id: input.body.paymentId }] : []),
        ...(orderId ? [{ gatewayOrderId: orderId }] : []),
      ],
    },
  });
  if (!payment) {
    throw new NotFoundError('Payment matching webhook order/id was not found');
  }

  if (event.includes('captured') || event.includes('paid') || event === 'success') {
    const res = await finalizePaymentSuccess(
      payment.id,
      gatewayPaymentId,
      input.signature ?? 'webhook_verified',
      'WEBHOOK_CAPTURED',
      input.body
    );
    return {
      processed: true,
      alreadyProcessed: res.alreadyProcessed,
      bookingStatus: res.bookingStatus,
      paymentId: payment.id,
    };
  }

  await prisma.paymentTransaction.create({
    data: {
      paymentId: payment.id,
      eventType: `WEBHOOK_${event.toUpperCase()}`,
      gatewayTxnId: gatewayPaymentId,
      status: payment.status,
      rawPayload: input.body as never,
    },
  });
  return { processed: true, bookingStatus: payment.status, paymentId: payment.id };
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
