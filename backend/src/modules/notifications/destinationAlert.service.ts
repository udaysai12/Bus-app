import { BookingStatus } from '@prisma/client';
import { prisma } from '../../config/prisma';
import { emitDestinationAlert, emitUserNotification } from '../../realtime/socket';
import { sendFcmPush } from './fcm.service';

export type DestinationAlertMode = 'APPROACHING' | 'REACHED';

interface DispatchAlertInput {
  scheduleId: string;
  mode: DestinationAlertMode;
  stopName?: string;
  customMessage?: string;
  onlyBookingIds?: string[];
  deduplicatePerBooking?: boolean;
}

function toRadians(deg: number): number {
  return (deg * Math.PI) / 180;
}

export function haversineDistanceKm(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number
): number {
  const earthRadiusKm = 6371;
  const dLat = toRadians(lat2 - lat1);
  const dLon = toRadians(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRadians(lat1)) *
      Math.cos(toRadians(lat2)) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return earthRadiusKm * c;
}

export async function dispatchDestinationAlert(input: DispatchAlertInput) {
  const schedule = await prisma.busSchedule.findUnique({
    where: { id: input.scheduleId },
    include: {
      bus: { select: { name: true, busNumber: true, serviceNumber: true } },
      route: {
        include: {
          originCity: { select: { name: true } },
          destinationCity: { select: { name: true, latitude: true, longitude: true } },
        },
      },
    },
  });
  if (!schedule) return { notifiedCount: 0, bookingsNotified: [] as string[] };

  const bookings = await prisma.booking.findMany({
    where: {
      scheduleId: input.scheduleId,
      status: { in: [BookingStatus.CONFIRMED, BookingStatus.PARTIALLY_CANCELLED] },
      ...(input.onlyBookingIds && input.onlyBookingIds.length > 0
        ? { id: { in: input.onlyBookingIds } }
        : {}),
    },
    include: {
      droppingPoint: {
        include: {
          station: { select: { name: true, latitude: true, longitude: true } },
        },
      },
      user: {
        select: {
          id: true,
          fcmToken: true,
          notificationPref: true,
        },
      },
    },
  });

  if (bookings.length === 0) {
    return { notifiedCount: 0, bookingsNotified: [] as string[] };
  }

  let existingAlertKeys = new Set<string>();
  if (input.deduplicatePerBooking) {
    const existing = await prisma.notification.findMany({
      where: {
        userId: { in: Array.from(new Set(bookings.map((b) => b.userId))) },
        type: 'DESTINATION_ALERT',
      },
      select: { metadata: true },
      orderBy: { createdAt: 'desc' },
      take: 200,
    });
    existingAlertKeys = new Set(
      existing
        .map((n) => {
          const meta = (n.metadata as Record<string, unknown> | null) ?? {};
          const bId = String(meta.bookingId ?? '');
          const mode = String(meta.mode ?? '');
          return bId && mode ? `${bId}:${mode}` : '';
        })
        .filter(Boolean)
    );
  }

  const destinationCity = schedule.route.destinationCity.name;
  const originCity = schedule.route.originCity.name;
  const notifiedBookingIds: string[] = [];

  for (const booking of bookings) {
    if (booking.user.notificationPref?.journeyReminders === false) {
      continue;
    }
    const dedupeKey = `${booking.id}:${input.mode}`;
    if (input.deduplicatePerBooking && existingAlertKeys.has(dedupeKey)) {
      continue;
    }

    const dropName = booking.droppingPoint.name || destinationCity;
    const stopLabel = input.stopName?.trim() || dropName;
    const isReached = input.mode === 'REACHED';

    const title = isReached
      ? `Destination Reached: ${stopLabel}`
      : `Approaching Stop: ${stopLabel}`;
    const defaultBody = isReached
      ? `${schedule.bus.name} (${schedule.bus.busNumber}) has arrived at ${stopLabel} on ${originCity} -> ${destinationCity}. Please collect your luggage (PNR ${booking.pnr}).`
      : `${schedule.bus.name} (${schedule.bus.busNumber}) is approaching ${stopLabel}. Get ready to deboard with your belongings (PNR ${booking.pnr}).`;
    const body = input.customMessage?.trim() || defaultBody;

    const metadata = {
      scheduleId: schedule.id,
      bookingId: booking.id,
      pnr: booking.pnr,
      mode: input.mode,
      stopName: stopLabel,
      droppingPointName: dropName,
      destinationCity,
      busName: schedule.bus.name,
      busNumber: schedule.bus.busNumber,
      serviceNumber: schedule.bus.serviceNumber ?? '',
      vibrate: true,
    };

    const notification = await prisma.notification.create({
      data: {
        userId: booking.userId,
        title,
        body,
        type: 'DESTINATION_ALERT',
        metadata,
      },
    });

    emitUserNotification(booking.userId, {
      id: notification.id,
      title,
      body,
      type: 'DESTINATION_ALERT',
      metadata,
      createdAt: notification.createdAt.toISOString(),
    });

    emitDestinationAlert(booking.userId, schedule.id, {
      notificationId: notification.id,
      title,
      body,
      ...metadata,
      timestamp: new Date().toISOString(),
    });

    if (booking.user.fcmToken && booking.user.notificationPref?.pushEnabled !== false) {
      await sendFcmPush({
        userId: booking.userId,
        fcmToken: booking.user.fcmToken,
        title,
        body,
        vibrate: true,
        data: {
          type: 'DESTINATION_ALERT',
          notificationId: notification.id,
          scheduleId: schedule.id,
          bookingId: booking.id,
          pnr: booking.pnr,
          mode: input.mode,
          stopName: stopLabel,
          busName: schedule.bus.name,
          busNumber: schedule.bus.busNumber,
        },
      });
    }

    notifiedBookingIds.push(booking.id);
  }

  return {
    notifiedCount: notifiedBookingIds.length,
    bookingsNotified: notifiedBookingIds,
  };
}

export async function checkGpsDestinationProximity(input: {
  scheduleId: string;
  latitude: number;
  longitude: number;
  stopName?: string;
}) {
  const schedule = await prisma.busSchedule.findUnique({
    where: { id: input.scheduleId },
    include: {
      route: {
        include: {
          destinationCity: { select: { name: true, latitude: true, longitude: true } },
        },
      },
    },
  });
  if (!schedule) return { notifiedCount: 0 };

  const bookings = await prisma.booking.findMany({
    where: {
      scheduleId: input.scheduleId,
      status: { in: [BookingStatus.CONFIRMED, BookingStatus.PARTIALLY_CANCELLED] },
    },
    include: {
      droppingPoint: {
        include: {
          station: { select: { name: true, latitude: true, longitude: true } },
        },
      },
    },
  });
  if (bookings.length === 0) return { notifiedCount: 0 };

  const reachedBookingIds: string[] = [];
  const approachingBookingIds: string[] = [];
  const normalizedStop = input.stopName?.trim().toLowerCase() ?? '';
  const destCity = schedule.route.destinationCity;

  for (const booking of bookings) {
    const dropLat =
      booking.droppingPoint.latitude ??
      booking.droppingPoint.station?.latitude ??
      destCity.latitude;
    const dropLon =
      booking.droppingPoint.longitude ??
      booking.droppingPoint.station?.longitude ??
      destCity.longitude;

    const dropNameLower = booking.droppingPoint.name.toLowerCase();
    const destNameLower = destCity.name.toLowerCase();
    const stopMatches =
      normalizedStop.length > 0 &&
      (normalizedStop.includes(dropNameLower) ||
        dropNameLower.includes(normalizedStop) ||
        normalizedStop.includes(destNameLower));

    if (stopMatches) {
      reachedBookingIds.push(booking.id);
      continue;
    }

    if (dropLat != null && dropLon != null) {
      const distKm = haversineDistanceKm(input.latitude, input.longitude, dropLat, dropLon);
      if (distKm <= 0.8) {
        reachedBookingIds.push(booking.id);
      } else if (distKm <= 5.0) {
        approachingBookingIds.push(booking.id);
      }
    }
  }

  let notifiedCount = 0;
  if (reachedBookingIds.length > 0) {
    const res = await dispatchDestinationAlert({
      scheduleId: input.scheduleId,
      mode: 'REACHED',
      stopName: input.stopName,
      onlyBookingIds: reachedBookingIds,
      deduplicatePerBooking: true,
    });
    notifiedCount += res.notifiedCount;
  }
  if (approachingBookingIds.length > 0) {
    const res = await dispatchDestinationAlert({
      scheduleId: input.scheduleId,
      mode: 'APPROACHING',
      stopName: input.stopName,
      onlyBookingIds: approachingBookingIds,
      deduplicatePerBooking: true,
    });
    notifiedCount += res.notifiedCount;
  }
  return { notifiedCount };
}

export async function sendTestDestinationAlertToUser(
  userId: string,
  input?: { stopName?: string; mode?: DestinationAlertMode; message?: string }
) {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: {
      id: true,
      fcmToken: true,
      notificationPref: true,
    },
  });
  if (!user) return { sent: false, fcmSent: false, reason: 'USER_NOT_FOUND' };

  const stopLabel = input?.stopName?.trim() || 'Destination Terminal';
  const mode: DestinationAlertMode = input?.mode === 'APPROACHING' ? 'APPROACHING' : 'REACHED';
  const title =
    mode === 'REACHED'
      ? `Destination Reached: ${stopLabel}`
      : `Approaching Stop: ${stopLabel}`;
  const body =
    input?.message?.trim() ||
    `Test alert: Your LSD Travels coach is arriving at ${stopLabel}. Please prepare to deboard with your belongings.`;

  const metadata = {
    scheduleId: '',
    bookingId: '',
    pnr: 'TESTALERT',
    mode,
    stopName: stopLabel,
    droppingPointName: stopLabel,
    destinationCity: stopLabel,
    busName: 'LSD Travels Express',
    busNumber: 'TS09LS0001',
    serviceNumber: 'LSD-101',
    vibrate: true,
  };

  const notification = await prisma.notification.create({
    data: {
      userId,
      title,
      body,
      type: 'DESTINATION_ALERT',
      metadata,
    },
  });

  emitUserNotification(userId, {
    id: notification.id,
    title,
    body,
    type: 'DESTINATION_ALERT',
    metadata,
    createdAt: notification.createdAt.toISOString(),
  });

  emitDestinationAlert(userId, '', {
    notificationId: notification.id,
    title,
    body,
    ...metadata,
    timestamp: new Date().toISOString(),
  });

  const fcmResult =
    user.fcmToken && user.notificationPref?.pushEnabled !== false
      ? await sendFcmPush({
          userId,
          fcmToken: user.fcmToken,
          title,
          body,
          vibrate: true,
          data: {
            type: 'DESTINATION_ALERT',
            notificationId: notification.id,
            mode,
            stopName: stopLabel,
            pnr: 'TESTALERT',
          },
        })
      : { sent: false, reason: user.fcmToken ? 'PUSH_DISABLED' : 'NO_FCM_TOKEN' };

  return {
    sent: true,
    notificationId: notification.id,
    fcmSent: fcmResult.sent,
    fcmReason: fcmResult.reason ?? null,
    fcmError: fcmResult.error ?? null,
  };
}
