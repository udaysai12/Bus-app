import { BookingSeatStatus, ReservationStatus } from '@prisma/client';
import { prisma } from '../../config/prisma';
import { redisCache } from '../../config/redis';
import { NotFoundError } from '../../utils/apiResponse';

function matchesTimeSlot(date: Date, slot?: string): boolean {
  if (!slot) return true;
  const hour = date.getHours();
  if (slot === 'NIGHT') return hour >= 0 && hour < 6;
  if (slot === 'MORNING') return hour >= 6 && hour < 12;
  if (slot === 'AFTERNOON') return hour >= 12 && hour < 18;
  if (slot === 'EVENING') return hour >= 18 && hour < 24;
  return true;
}

export async function searchBuses(query: Record<string, unknown>) {
  const sortedEntries = Object.entries(query)
    .filter(([, v]) => v !== undefined && v !== null && String(v).length > 0)
    .sort(([a], [b]) => a.localeCompare(b));
  const searchCacheKey = `search:buses:${sortedEntries.map(([k, v]) => `${k}=${v}`).join('&')}`;
  const cachedSearch = await redisCache.getJson<{
    items: unknown[];
    meta: { page: number; limit: number; total: number; totalPages: number };
  }>(searchCacheKey);
  if (cachedSearch) return cachedSearch;

  const dateStr = query.date ? String(query.date) : undefined;
  let dayStart: Date | undefined;
  let dayEnd: Date | undefined;
  if (dateStr) {
    dayStart = new Date(`${dateStr}T00:00:00.000Z`);
    dayEnd = new Date(`${dateStr}T23:59:59.999Z`);
  }

  const originCityId = query.originCityId ? String(query.originCityId) : undefined;
  const destinationCityId = query.destinationCityId ? String(query.destinationCityId) : undefined;
  const originName = query.origin ? String(query.origin) : undefined;
  const destinationName = query.destination ? String(query.destination) : undefined;

  const schedules = await prisma.busSchedule.findMany({
    where: {
      isActive: true,
      status: { not: 'CANCELLED' },
      ...(dayStart && dayEnd ? { departureTime: { gte: dayStart, lte: dayEnd } } : {}),
      route: {
        isActive: true,
        ...(originCityId ? { originCityId } : {}),
        ...(destinationCityId ? { destinationCityId } : {}),
        ...(originName
          ? { originCity: { name: { contains: originName, mode: 'insensitive' } } }
          : {}),
        ...(destinationName
          ? { destinationCity: { name: { contains: destinationName, mode: 'insensitive' } } }
          : {}),
      },
      bus: {
        isActive: true,
        deletedAt: null,
        ...(query.isAc !== undefined ? { isAc: query.isAc === 'true' } : {}),
        ...(query.sleeper === 'true' ? { hasSleeper: true } : {}),
        ...(query.seater === 'true' ? { hasSeater: true } : {}),
        ...(query.operatorId ? { operatorId: String(query.operatorId) } : {}),
        ...(query.womenFriendly === 'true' ? { womenFriendly: true } : {}),
        ...(query.minRating ? { rating: { gte: Number(query.minRating) } } : {}),
        ...(query.category ? { category: String(query.category) as never } : {}),
      },
      ...(query.minFare !== undefined || query.maxFare !== undefined
        ? {
            baseFare: {
              ...(query.minFare !== undefined ? { gte: Number(query.minFare) } : {}),
              ...(query.maxFare !== undefined ? { lte: Number(query.maxFare) } : {}),
            },
          }
        : {}),
    },
    include: {
      bus: {
        include: {
          operator: true,
          amenities: true,
          seatLayout: {
            include: {
              seats: {
                select: { id: true, berthType: true, priceMultiplier: true },
              },
            },
          },
        },
      },
      route: {
        include: {
          originCity: true,
          destinationCity: true,
          stops: { include: { station: true }, orderBy: { stopOrder: 'asc' } },
          boardingPoints: { orderBy: { offsetMinutes: 'asc' } },
          droppingPoints: { orderBy: { offsetMinutes: 'asc' } },
        },
      },
      bookingSeats: {
        where: { status: BookingSeatStatus.CONFIRMED },
        select: { seatId: true },
      },
      reservations: {
        where: {
          status: ReservationStatus.ACTIVE,
          expiresAt: { gt: new Date() },
        },
        select: { seatId: true },
      },
    },
  });

  const requiredAmenities = query.amenities
    ? String(query.amenities)
        .split(',')
        .map((a) => a.trim().toUpperCase())
        .filter(Boolean)
    : [];

  let enriched = schedules
    .map((s) => {
      const occupiedSet = new Set<string>([
        ...s.bookingSeats.map((b) => b.seatId),
        ...s.reservations.map((r) => r.seatId),
      ]);
      const availableSeats = Math.max(0, s.bus.totalSeats - occupiedSet.size);
      const durationMinutes = Math.round(
        (s.arrivalTime.getTime() - s.departureTime.getTime()) / 60000
      );
      const minMultiplier = s.bus.seatLayout.seats.reduce(
        (min, seat) => Math.min(min, seat.priceMultiplier),
        1.0
      );
      const startingFare = Math.round(s.baseFare * minMultiplier);
      return {
        id: s.id,
        departureTime: s.departureTime,
        arrivalTime: s.arrivalTime,
        durationMinutes,
        baseFare: s.baseFare,
        startingFare,
        availableSeats,
        status: s.status,
        bus: {
          id: s.bus.id,
          name: s.bus.name,
          busNumber: s.bus.busNumber,
          serviceNumber: s.bus.serviceNumber,
          busModel: s.bus.busModel,
          description: s.bus.description,
          category: s.bus.category,
          isAc: s.bus.isAc,
          hasSleeper: s.bus.hasSleeper,
          hasSeater: s.bus.hasSeater,
          axleType: s.bus.axleType,
          totalSeats: s.bus.totalSeats,
          womenFriendly: s.bus.womenFriendly,
          images: s.bus.images,
          photoManifest: s.bus.photoManifest,
          rating: s.bus.rating,
          totalReviews: s.bus.totalReviews,
          cancellationPolicy: s.bus.cancellationPolicy,
          passengerPolicy: s.bus.passengerPolicy,
          luggagePolicy: s.bus.luggagePolicy,
          gpsDeviceId: s.bus.gpsDeviceId,
          seatLayoutName: s.bus.seatLayout.name,
          operator: s.bus.operator,
          amenities: s.bus.amenities,
          seatBerthTypes: Array.from(new Set(s.bus.seatLayout.seats.map((st) => st.berthType))),
        },
        route: s.route,
      };
    })
    .filter((item) => {
      if (!matchesTimeSlot(item.departureTime, query.departureSlot as string | undefined)) {
        return false;
      }
      if (!matchesTimeSlot(item.arrivalTime, query.arrivalSlot as string | undefined)) {
        return false;
      }
      if (query.minSeats && item.availableSeats < Number(query.minSeats)) {
        return false;
      }
      if (query.berthType === 'SINGLE') {
        const hasSingle = item.bus.seatBerthTypes.some((b) => b.includes('SINGLE'));
        if (!hasSingle) return false;
      }
      if (query.berthType === 'DOUBLE') {
        const hasDouble = item.bus.seatBerthTypes.some((b) => b.includes('DOUBLE'));
        if (!hasDouble) return false;
      }
      if (requiredAmenities.length > 0) {
        const codes = new Set(item.bus.amenities.map((a) => a.code.toUpperCase()));
        if (!requiredAmenities.every((reqCode) => codes.has(reqCode))) return false;
      }
      return true;
    });

  const sortBy = String(query.sortBy ?? 'recommended');
  enriched.sort((a, b) => {
    switch (sortBy) {
      case 'price_asc':
        return a.startingFare - b.startingFare;
      case 'price_desc':
        return b.startingFare - a.startingFare;
      case 'departure_asc':
        return a.departureTime.getTime() - b.departureTime.getTime();
      case 'departure_desc':
        return b.departureTime.getTime() - a.departureTime.getTime();
      case 'arrival_asc':
        return a.arrivalTime.getTime() - b.arrivalTime.getTime();
      case 'duration_asc':
        return a.durationMinutes - b.durationMinutes;
      case 'rating_desc':
        return b.bus.rating - a.bus.rating;
      default:
        return b.bus.rating * 10 - a.bus.rating * 10 + (a.startingFare - b.startingFare) * 0.01;
    }
  });

  const page = Number(query.page ?? 1);
  const limit = Number(query.limit ?? 20);
  const total = enriched.length;
  const totalPages = Math.max(1, Math.ceil(total / limit));
  const items = enriched.slice((page - 1) * limit, page * limit);

  const result = {
    items,
    meta: { page, limit, total, totalPages },
  };
  await redisCache.setJson(searchCacheKey, result, 45);
  return result;
}

export async function getBusDetails(busId: string) {
  const cacheKey = `bus:details:${busId}`;
  const cached = await redisCache.getJson<Record<string, unknown>>(cacheKey);
  if (cached) return cached;

  const bus = await prisma.bus.findFirst({
    where: { id: busId, deletedAt: null },
    include: {
      operator: true,
      amenities: true,
      reviews: {
        include: {
          user: { select: { profile: { select: { fullName: true, avatarUrl: true } } } },
        },
        orderBy: { createdAt: 'desc' },
        take: 15,
      },
    },
  });
  if (!bus) throw new NotFoundError('Bus not found');
  await redisCache.setJson(cacheKey, bus, 300);
  return bus;
}

export async function getScheduleDetails(scheduleId: string) {
  const cacheKey = `schedule:details:${scheduleId}`;
  const cached = await redisCache.getJson<Record<string, unknown>>(cacheKey);
  if (cached) return cached;

  const schedule = await prisma.busSchedule.findUnique({
    where: { id: scheduleId },
    include: {
      bus: {
        include: {
          operator: true,
          amenities: true,
          reviews: {
            include: {
              user: { select: { profile: { select: { fullName: true, avatarUrl: true } } } },
            },
            orderBy: { createdAt: 'desc' },
            take: 10,
          },
        },
      },
      route: {
        include: {
          originCity: true,
          destinationCity: true,
          stops: { include: { station: true }, orderBy: { stopOrder: 'asc' } },
          boardingPoints: { orderBy: { offsetMinutes: 'asc' } },
          droppingPoints: { orderBy: { offsetMinutes: 'asc' } },
        },
      },
    },
  });
  if (!schedule) throw new NotFoundError('Bus schedule not found');
  await redisCache.setJson(cacheKey, schedule, 180);
  return schedule;
}

export async function getLiveTracking(scheduleId: string) {
  const schedule = await prisma.busSchedule.findUnique({
    where: { id: scheduleId },
    include: {
      bus: { include: { operator: true } },
      route: {
        include: {
          originCity: true,
          destinationCity: true,
          stops: { include: { station: true }, orderBy: { stopOrder: 'asc' } },
        },
      },
      gpsLocations: { orderBy: { recordedAt: 'desc' }, take: 1 },
      incidents: { where: { status: { not: 'RESOLVED' } }, orderBy: { createdAt: 'desc' } },
    },
  });
  if (!schedule) throw new NotFoundError('Bus schedule not found');

  const latestGps = schedule.gpsLocations[0] ?? null;
  const staleSeconds = latestGps
    ? Math.floor((Date.now() - latestGps.recordedAt.getTime()) / 1000)
    : null;
  const telemetryAvailable = latestGps !== null;
  const isStale = !latestGps || (staleSeconds ?? 999) > 180;

  return {
    scheduleId: schedule.id,
    busName: schedule.bus.name,
    busNumber: schedule.bus.busNumber,
    operatorName: schedule.bus.operator.name,
    status: schedule.status,
    telemetryAvailable,
    isStale,
    staleSeconds,
    staleWarning: !telemetryAvailable
      ? 'Live GPS signal has not started yet for this trip'
      : isStale
        ? `GPS telemetry delayed (${staleSeconds}s since last ping)`
        : null,
    currentLocation: latestGps
      ? {
          latitude: latestGps.latitude,
          longitude: latestGps.longitude,
          speedKmph: latestGps.speedKmh ?? 0,
          heading: latestGps.heading ?? 0,
          stopName: latestGps.stopName ?? null,
          lastUpdatedAt: latestGps.recordedAt.toISOString(),
        }
      : null,
    estimatedArrivalTime: schedule.arrivalTime,
    nextStop:
      latestGps?.stopName ??
      schedule.route.stops[1]?.station?.name ??
      schedule.route.destinationCity.name,
    stops: schedule.route.stops,
    activeIncidents: schedule.incidents,
  };
}

export async function searchRoundTripOptions(query: Record<string, unknown>) {
  const outbound = await searchBuses(query);
  const returnQuery: Record<string, unknown> = {
    ...query,
    originCityId: query.destinationCityId,
    destinationCityId: query.originCityId,
    origin: query.destination,
    destination: query.origin,
    date: query.returnDate ?? query.date,
  };
  const returnRes = await searchBuses(returnQuery);
  const items = returnRes.items as Array<{
    id: string;
    startingFare: number;
    bus: { operator: { id: string }; rating: number };
  }>;

  const preferredOperatorIds = new Set(
    (outbound.items as Array<{ bus?: { operator?: { id?: string } } }>)
      .map((o) => o.bus?.operator?.id)
      .filter(Boolean) as string[]
  );

  const sortedByFare = [...items].sort((a, b) => a.startingFare - b.startingFare);
  const sortedByRating = [...items].sort((a, b) => (b.bus?.rating ?? 0) - (a.bus?.rating ?? 0));
  const sameOperator = items.filter((r) => preferredOperatorIds.has(r.bus?.operator?.id));

  return {
    outbound: outbound.items,
    returnOptions: items,
    smartSuggestions: {
      sameOperator: sameOperator.slice(0, 3),
      lowestFare: sortedByFare.slice(0, 3),
      bestRated: sortedByRating.slice(0, 3),
    },
  };
}
