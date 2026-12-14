import { z } from 'zod';
import { DiscountType } from '@prisma/client';
import { prisma } from '../../config/prisma';
import { redisCache } from '../../config/redis';
import { BadRequestError, NotFoundError } from '../../utils/apiResponse';

export const validateCouponSchema = z.object({
  code: z.string().trim().min(2).max(40),
  baseFare: z.coerce.number().positive(),
});

export async function listActiveCoupons() {
  const cacheKey = 'coupons:active';
  const cached = await redisCache.getJson<Awaited<ReturnType<typeof prisma.coupon.findMany>>>(
    cacheKey
  );
  if (cached) return cached;

  const now = new Date();
  const coupons = await prisma.coupon.findMany({
    where: {
      isActive: true,
      validFrom: { lte: now },
      validUntil: { gte: now },
    },
    orderBy: { validUntil: 'asc' },
  });
  await redisCache.setJson(cacheKey, coupons, 300);
  return coupons;
}

export async function validateCouponForUser(
  code: string,
  baseFare: number,
  userId: string,
  context?: {
    operatorId?: string;
    routeId?: string;
    channel?: 'ONLINE' | 'COUNTER' | 'CONDUCTOR';
    seatTypes?: string[];
  }
) {
  const now = new Date();
  const coupon = await prisma.coupon.findUnique({
    where: { code: code.trim().toUpperCase() },
  });

  if (!coupon || !coupon.isActive) {
    throw new NotFoundError('Coupon code is invalid or inactive');
  }
  if (coupon.validFrom > now || coupon.validUntil < now) {
    throw new BadRequestError('Coupon has expired or is not active yet', 'COUPON_EXPIRED');
  }
  if (coupon.usedCount >= coupon.usageLimit) {
    throw new BadRequestError('Coupon usage limit has been reached', 'COUPON_EXHAUSTED');
  }
  if (coupon.maxTotalBudget != null && coupon.spentBudget >= coupon.maxTotalBudget) {
    throw new BadRequestError('Coupon campaign budget has been exhausted', 'COUPON_BUDGET_EXCEEDED');
  }
  if (coupon.operatorId && context?.operatorId && coupon.operatorId !== context.operatorId) {
    throw new BadRequestError('Coupon is not valid for this bus operator', 'COUPON_OPERATOR_MISMATCH');
  }
  if (coupon.routeId && context?.routeId && coupon.routeId !== context.routeId) {
    throw new BadRequestError('Coupon is not valid for this route', 'COUPON_ROUTE_MISMATCH');
  }
  if (coupon.channel && context?.channel && coupon.channel !== context.channel) {
    throw new BadRequestError(`Coupon is valid only for ${coupon.channel} bookings`, 'COUPON_CHANNEL_MISMATCH');
  }
  if (
    coupon.seatType &&
    context?.seatTypes?.length &&
    !context.seatTypes.includes(coupon.seatType)
  ) {
    throw new BadRequestError(`Coupon applies only to ${coupon.seatType} seats`, 'COUPON_SEAT_MISMATCH');
  }
  if (coupon.perUserLimit > 0) {
    const userRedemptions = await prisma.couponRedemption.count({
      where: { couponId: coupon.id, userId },
    });
    if (userRedemptions >= coupon.perUserLimit) {
      throw new BadRequestError('You have reached the usage limit for this coupon', 'COUPON_USER_LIMIT');
    }
  }
  if (baseFare < coupon.minBookingAmount) {
    throw new BadRequestError(
      `Minimum booking fare of Rs ${coupon.minBookingAmount} required for this coupon`,
      'COUPON_MIN_AMOUNT'
    );
  }
  if (coupon.firstBookingOnly) {
    const priorBookings = await prisma.booking.count({
      where: { userId, status: { in: ['CONFIRMED', 'COMPLETED'] } },
    });
    if (priorBookings > 0) {
      throw new BadRequestError('Coupon is valid only on your first booking', 'FIRST_BOOKING_ONLY');
    }
  }

  let discount =
    coupon.discountType === DiscountType.PERCENTAGE
      ? (baseFare * coupon.discountValue) / 100
      : coupon.discountValue;

  if (coupon.maxDiscount !== null && discount > coupon.maxDiscount) {
    discount = coupon.maxDiscount;
  }
  discount = Math.min(Math.round(discount * 100) / 100, baseFare);

  return {
    couponId: coupon.id,
    code: coupon.code,
    title: coupon.title,
    discountAmount: discount,
  };
}
