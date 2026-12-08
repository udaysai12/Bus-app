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

export async function validateCouponForUser(code: string, baseFare: number, userId: string) {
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
