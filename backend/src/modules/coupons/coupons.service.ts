import { z } from 'zod';
import { DiscountType } from '@prisma/client';
import { prisma } from '../../config/prisma';
import { redisCache } from '../../config/redis';
import { BadRequestError, NotFoundError } from '../../utils/apiResponse';

export const validateCouponSchema = z.object({
  code: z.string().trim().min(2).max(40),
  baseFare: z.coerce.number().positive(),
  operatorId: z.string().uuid().optional(),
  routeId: z.string().uuid().optional(),
  channel: z.enum(['ONLINE', 'COUNTER', 'CONDUCTOR']).optional(),
  seatTypes: z.array(z.enum(['SEATER', 'SLEEPER'])).optional(),
});

export async function listActiveCoupons(userId?: string) {
  const now = new Date();
  const baseCacheKey = 'coupons:active:v2';
  let coupons = await redisCache.getJson<
    Array<
      Awaited<ReturnType<typeof prisma.coupon.findMany>>[number] & {
        operator?: { id: string; name: string } | null;
      }
    >
  >(baseCacheKey);

  if (!coupons) {
    coupons = await prisma.coupon.findMany({
      where: {
        isActive: true,
        validFrom: { lte: now },
        validUntil: { gte: now },
      },
      include: { operator: { select: { id: true, name: true } } },
      orderBy: { validUntil: 'asc' },
    });
    await redisCache.setJson(baseCacheKey, coupons, 120);
  }

  const available = coupons.filter((c) => {
    if (c.usedCount >= c.usageLimit) return false;
    if (c.maxTotalBudget != null && c.spentBudget >= c.maxTotalBudget) return false;
    return true;
  });

  const userCountsMap = new Map<string, number>();
  let hasPriorBooking = false;
  if (userId && available.length > 0) {
    const [redemptions, priorCount] = await Promise.all([
      prisma.couponRedemption.groupBy({
        by: ['couponId'],
        where: { userId, couponId: { in: available.map((c) => c.id) } },
        _count: { id: true },
      }),
      prisma.booking.count({
        where: { userId, status: { in: ['CONFIRMED', 'COMPLETED'] } },
      }),
    ]);
    for (const r of redemptions) {
      userCountsMap.set(r.couponId, r._count.id);
    }
    hasPriorBooking = priorCount > 0;
  }

  return available.map((c) => {
    const userUsedCount = userCountsMap.get(c.id) ?? 0;
    const remainingTotalCount = Math.max(0, c.usageLimit - c.usedCount);
    const remainingForUser =
      c.perUserLimit > 0 ? Math.max(0, c.perUserLimit - userUsedCount) : null;
    const isEligibleForUser =
      (!c.firstBookingOnly || !hasPriorBooking) &&
      (remainingForUser === null || remainingForUser > 0);
    return {
      ...c,
      remainingTotalCount,
      userUsedCount,
      remainingForUser,
      isEligibleForUser,
    };
  });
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
  if (coupon.perDayLimit && coupon.perDayLimit > 0) {
    const startOfDay = new Date();
    startOfDay.setHours(0, 0, 0, 0);
    const todayRedemptions = await prisma.couponRedemption.count({
      where: { couponId: coupon.id, redeemedAt: { gte: startOfDay } },
    });
    if (todayRedemptions >= coupon.perDayLimit) {
      throw new BadRequestError('Daily redemption limit reached for this coupon', 'COUPON_DAILY_LIMIT');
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

  await prisma.coupon.update({
    where: { id: coupon.id },
    data: { applicationsCount: { increment: 1 } },
  });

  return {
    couponId: coupon.id,
    code: coupon.code,
    title: coupon.title,
    isStackable: coupon.isStackable,
    discountAmount: discount,
  };
}

export async function getCouponAnalytics(scopedOperatorId?: string | null) {
  const coupons = await prisma.coupon.findMany({
    where: scopedOperatorId ? { OR: [{ operatorId: scopedOperatorId }, { operatorId: null }] } : undefined,
    include: {
      redemptions: {
        include: { booking: { select: { totalAmount: true, status: true } } },
      },
    },
    orderBy: { createdAt: 'desc' },
  });

  return coupons.map((c) => {
    const confirmedRedemptions = c.redemptions.filter(
      (r) => r.booking.status === 'CONFIRMED' || r.booking.status === 'COMPLETED'
    );
    const incrementalRevenue = confirmedRedemptions.reduce(
      (sum, r) => sum + r.booking.totalAmount,
      0
    );
    const discountCost = c.redemptions.reduce((sum, r) => sum + r.discountAmount, 0);
    const denom = Math.max(1, c.applicationsCount || c.viewsCount || c.usedCount);
    const conversionRatePct = Math.min(100, Math.round((c.usedCount / denom) * 100));
    return {
      id: c.id,
      code: c.code,
      title: c.title,
      isActive: c.isActive,
      isStackable: c.isStackable,
      usageLimit: c.usageLimit,
      usedCount: c.usedCount,
      viewsCount: c.viewsCount,
      applicationsCount: c.applicationsCount,
      conversionRatePct,
      discountCost: Math.round(discountCost * 100) / 100,
      incrementalRevenue: Math.round(incrementalRevenue * 100) / 100,
      maxTotalBudget: c.maxTotalBudget,
      spentBudget: c.spentBudget,
    };
  });
}
