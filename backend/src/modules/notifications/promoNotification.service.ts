import { BookingStatus, DiscountType, ScheduleStatus } from '@prisma/client';
import { prisma } from '../../config/prisma';
import { redisCache } from '../../config/redis';
import { emitUserNotification } from '../../realtime/socket';
import { sendFcmPush, sendPushToUser } from './fcm.service';

interface CouponSummaryInput {
  id: string;
  code: string;
  title: string;
  description: string;
  discountType: DiscountType;
  discountValue: number;
  minBookingAmount: number;
  maxDiscount: number | null;
  validUntil: Date;
  isActive: boolean;
}

function formatDiscountSummary(
  discountType: DiscountType,
  discountValue: number,
  maxDiscount?: number | null
): string {
  if (discountType === DiscountType.PERCENTAGE) {
    const cap = maxDiscount ? ` (up to Rs ${Math.round(maxDiscount)})` : '';
    return `${Math.round(discountValue)}% OFF${cap}`;
  }
  return `Flat Rs ${Math.round(discountValue)} OFF`;
}

export function getMultiBookingMilestone(totalConfirmedBookings: number): {
  milestoneCount: number;
  code: string;
  title: string;
  discountValue: number;
  maxDiscount: number;
  perUserLimit: number;
} | null {
  if (totalConfirmedBookings >= 5 && totalConfirmedBookings % 5 === 0) {
    return {
      milestoneCount: totalConfirmedBookings,
      code: 'VIP20',
      title: `VIP Rider Reward (${totalConfirmedBookings} Trips!) — 20% OFF`,
      discountValue: 20,
      maxDiscount: 600,
      perUserLimit: 5,
    };
  }
  if (totalConfirmedBookings === 3) {
    return {
      milestoneCount: 3,
      code: 'LOYALTY15',
      title: '3rd Ride Milestone! 15% Loyalty Discount Unlocked',
      discountValue: 15,
      maxDiscount: 400,
      perUserLimit: 3,
    };
  }
  if (totalConfirmedBookings === 2) {
    return {
      milestoneCount: 2,
      code: 'REPEAT10',
      title: '2nd Trip Bonus! 10% OFF Your Next Ride',
      discountValue: 10,
      maxDiscount: 250,
      perUserLimit: 3,
    };
  }
  return null;
}

export async function notifyNewOfferToCustomers(coupon: CouponSummaryInput) {
  if (!coupon.isActive) return { notifiedCount: 0 };

  const users = await prisma.user.findMany({
    where: { deletedAt: null, isActive: true, role: 'CUSTOMER' },
    select: {
      id: true,
      fcmToken: true,
      notificationPref: true,
    },
  });

  const eligibleUsers = users.filter((u) => u.notificationPref?.promotionalOffers !== false);
  if (eligibleUsers.length === 0) return { notifiedCount: 0 };

  const discountLabel = formatDiscountSummary(
    coupon.discountType,
    coupon.discountValue,
    coupon.maxDiscount
  );
  const title = `New Offer: ${discountLabel} (${coupon.code})`;
  const minText =
    coupon.minBookingAmount > 0 ? ` on bookings Rs ${Math.round(coupon.minBookingAmount)}+` : '';
  const body = `${coupon.title} — Use code ${coupon.code} for ${discountLabel}${minText}. Valid till ${coupon.validUntil.toISOString().slice(0, 10)}.`;
  const metadata = {
    couponId: coupon.id,
    code: coupon.code,
    discountType: coupon.discountType,
    discountValue: coupon.discountValue,
    maxDiscount: coupon.maxDiscount,
    minBookingAmount: coupon.minBookingAmount,
    validUntil: coupon.validUntil.toISOString(),
  };

  await prisma.notification.createMany({
    data: eligibleUsers.map((u) => ({
      userId: u.id,
      title,
      body,
      type: 'OFFER',
      metadata,
    })),
  });

  const nowIso = new Date().toISOString();
  await Promise.all(
    eligibleUsers.map(async (u) => {
      emitUserNotification(u.id, {
        title,
        body,
        type: 'OFFER',
        code: coupon.code,
        metadata,
        createdAt: nowIso,
      });
      if (u.fcmToken && u.notificationPref?.pushEnabled !== false) {
        await sendFcmPush({
          userId: u.id,
          fcmToken: u.fcmToken,
          title,
          body,
          vibrate: true,
          data: {
            type: 'OFFER',
            couponId: coupon.id,
            code: coupon.code,
          },
        });
      }
    })
  );

  return { notifiedCount: eligibleUsers.length };
}

export async function checkAndNotifyMultiBookingDiscount(
  userId: string,
  latestBookingId?: string
) {
  const confirmedCount = await prisma.booking.count({
    where: {
      userId,
      status: {
        in: [
          BookingStatus.CONFIRMED,
          BookingStatus.COMPLETED,
          BookingStatus.PARTIALLY_CANCELLED,
        ],
      },
    },
  });

  const tier = getMultiBookingMilestone(confirmedCount);
  if (!tier) {
    return { unlocked: false, bookingsCount: confirmedCount };
  }

  const recentSameTier = await prisma.notification.findMany({
    where: { userId, type: 'LOYALTY_DISCOUNT' },
    select: { metadata: true },
    orderBy: { createdAt: 'desc' },
    take: 25,
  });
  const alreadyNotified = recentSameTier.some((n) => {
    const meta = (n.metadata as Record<string, unknown> | null) ?? {};
    return (
      String(meta.code ?? '') === tier.code &&
      Number(meta.milestoneCount ?? 0) === tier.milestoneCount
    );
  });
  if (alreadyNotified) {
    return { unlocked: false, bookingsCount: confirmedCount, alreadyNotified: true };
  }

  const now = new Date();
  const validUntil = new Date(now.getTime() + 30 * 86_400_000);
  const coupon = await prisma.coupon.upsert({
    where: { code: tier.code },
    update: {
      isActive: true,
      validUntil,
    },
    create: {
      code: tier.code,
      title: tier.title,
      description: `Repeat traveler discount unlocked after ${tier.milestoneCount} bookings`,
      discountType: DiscountType.PERCENTAGE,
      discountValue: tier.discountValue,
      minBookingAmount: 300,
      maxDiscount: tier.maxDiscount,
      validFrom: now,
      validUntil,
      usageLimit: 5000,
      perUserLimit: tier.perUserLimit,
      firstBookingOnly: false,
      isActive: true,
    },
  });

  await Promise.all([
    redisCache.del('coupons:active'),
    redisCache.del('coupons:active:v2'),
  ]);

  const title = tier.title;
  const body = `You have completed ${confirmedCount} bookings with LSD Travels! Use code ${coupon.code} for ${tier.discountValue}% OFF (up to Rs ${tier.maxDiscount}) on your next ride.`;
  const metadata = {
    couponId: coupon.id,
    code: coupon.code,
    milestoneCount: tier.milestoneCount,
    bookingsCount: confirmedCount,
    discountType: coupon.discountType,
    discountValue: coupon.discountValue,
    maxDiscount: coupon.maxDiscount,
    bookingId: latestBookingId ?? null,
  };

  const notification = await prisma.notification.create({
    data: {
      userId,
      title,
      body,
      type: 'LOYALTY_DISCOUNT',
      metadata,
    },
  });

  emitUserNotification(userId, {
    id: notification.id,
    title,
    body,
    type: 'LOYALTY_DISCOUNT',
    code: coupon.code,
    metadata,
    createdAt: notification.createdAt.toISOString(),
  });

  await sendPushToUser({
    userId,
    title,
    body,
    preferenceKey: 'promotionalOffers',
    data: {
      type: 'LOYALTY_DISCOUNT',
      notificationId: notification.id,
      code: coupon.code,
      bookingsCount: String(confirmedCount),
    },
  });

  return {
    unlocked: true,
    bookingsCount: confirmedCount,
    code: coupon.code,
    notificationId: notification.id,
  };
}

export async function sendRecommendedTripNotification(
  userId: string,
  options?: { force?: boolean }
) {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { id: true, notificationPref: true },
  });
  if (!user || user.notificationPref?.promotionalOffers === false) {
    return { sent: false, reason: 'PREFERENCE_DISABLED' };
  }

  const latestBooking = await prisma.booking.findFirst({
    where: {
      userId,
      status: {
        in: [
          BookingStatus.CONFIRMED,
          BookingStatus.COMPLETED,
          BookingStatus.PARTIALLY_CANCELLED,
        ],
      },
    },
    include: {
      schedule: {
        include: {
          route: { include: { originCity: true, destinationCity: true } },
        },
      },
    },
    orderBy: { createdAt: 'desc' },
  });

  const now = new Date();
  let recommendedSchedule = null;

  // Prefer suggesting return journey for recent travelers
  if (latestBooking) {
    recommendedSchedule = await prisma.busSchedule.findFirst({
      where: {
        isActive: true,
        status: { in: [ScheduleStatus.SCHEDULED, ScheduleStatus.BOARDING] },
        departureTime: { gt: new Date(now.getTime() + 60 * 60_000) },
        route: {
          originCityId: latestBooking.schedule.route.destinationCityId,
          destinationCityId: latestBooking.schedule.route.originCityId,
        },
      },
      include: {
        bus: true,
        route: { include: { originCity: true, destinationCity: true } },
      },
      orderBy: { departureTime: 'asc' },
    });
  }

  // Fallback to top upcoming popular route schedule
  if (!recommendedSchedule) {
    recommendedSchedule = await prisma.busSchedule.findFirst({
      where: {
        isActive: true,
        status: { in: [ScheduleStatus.SCHEDULED, ScheduleStatus.BOARDING] },
        departureTime: { gt: new Date(now.getTime() + 60 * 60_000) },
      },
      include: {
        bus: true,
        route: { include: { originCity: true, destinationCity: true } },
      },
      orderBy: [{ route: { isPopular: 'desc' } }, { departureTime: 'asc' }],
    });
  }

  if (!recommendedSchedule) {
    return { sent: false, reason: 'NO_UPCOMING_SCHEDULE' };
  }

  if (!options?.force) {
    const twelveHoursAgo = new Date(now.getTime() - 12 * 3_600_000);
    const recentRecs = await prisma.notification.findMany({
      where: {
        userId,
        type: 'RECOMMENDED',
        createdAt: { gte: twelveHoursAgo },
      },
      select: { metadata: true },
    });
    const dup = recentRecs.some(
      (r) => String((r.metadata as Record<string, unknown> | null)?.scheduleId ?? '') === recommendedSchedule.id
    );
    if (dup) {
      return { sent: false, reason: 'RECENTLY_SENT' };
    }
  }

  const activeCoupon = await prisma.coupon.findFirst({
    where: {
      isActive: true,
      validFrom: { lte: now },
      validUntil: { gte: now },
      firstBookingOnly: false,
    },
    orderBy: { discountValue: 'desc' },
  });

  const origin = recommendedSchedule.route.originCity.name;
  const dest = recommendedSchedule.route.destinationCity.name;
  const isReturn =
    latestBooking &&
    recommendedSchedule.route.originCityId === latestBooking.schedule.route.destinationCityId;

  const title = isReturn
    ? `Recommended Return Trip: ${origin} -> ${dest}`
    : `Recommended Coach: ${origin} -> ${dest}`;
  const promoText = activeCoupon
    ? ` Apply code ${activeCoupon.code} for extra savings!`
    : '';
  const body = `Book ${recommendedSchedule.bus.name} (${recommendedSchedule.bus.busNumber}) from Rs ${Math.round(recommendedSchedule.baseFare)} departing ${recommendedSchedule.departureTime.toISOString().slice(0, 16).replace('T', ' ')}.${promoText}`;

  const metadata = {
    scheduleId: recommendedSchedule.id,
    originCity: origin,
    destinationCity: dest,
    busName: recommendedSchedule.bus.name,
    busNumber: recommendedSchedule.bus.busNumber,
    baseFare: recommendedSchedule.baseFare,
    departureTime: recommendedSchedule.departureTime.toISOString(),
    code: activeCoupon?.code ?? null,
    isReturnTrip: Boolean(isReturn),
  };

  const notification = await prisma.notification.create({
    data: {
      userId,
      title,
      body,
      type: 'RECOMMENDED',
      metadata,
    },
  });

  emitUserNotification(userId, {
    id: notification.id,
    title,
    body,
    type: 'RECOMMENDED',
    code: activeCoupon?.code ?? undefined,
    metadata,
    createdAt: notification.createdAt.toISOString(),
  });

  await sendPushToUser({
    userId,
    title,
    body,
    preferenceKey: 'promotionalOffers',
    data: {
      type: 'RECOMMENDED',
      notificationId: notification.id,
      scheduleId: recommendedSchedule.id,
      ...(activeCoupon?.code ? { code: activeCoupon.code } : {}),
    },
  });

  return {
    sent: true,
    notificationId: notification.id,
    scheduleId: recommendedSchedule.id,
    code: activeCoupon?.code ?? null,
  };
}
