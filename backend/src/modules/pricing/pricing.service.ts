import { SeatType } from '@prisma/client';
import { prisma } from '../../config/prisma';
import { BadRequestError, NotFoundError } from '../../utils/apiResponse';

export interface FareAdjustmentDetail {
  ruleName: string;
  type: 'FARE_RULE' | 'FESTIVAL' | 'GUARDRAIL';
  multiplier: number;
  flatDelta: number;
  deltaAmount: number;
}

export interface DynamicSeatFareResult {
  baseSeatFare: number;
  finalFare: number;
  dynamicDelta: number;
  adjustments: FareAdjustmentDetail[];
}

function departureBandForDate(dt: Date): 'NIGHT' | 'MORNING' | 'AFTERNOON' | 'EVENING' {
  const hr = dt.getHours();
  if (hr < 6) return 'NIGHT';
  if (hr < 12) return 'MORNING';
  if (hr < 17) return 'AFTERNOON';
  return 'EVENING';
}

export function computeDynamicSeatFare(params: {
  scheduleBaseFare: number;
  seatMultiplier: number;
  seatType: SeatType;
  occupancyPct: number;
  departureTime: Date;
  operatorId: string;
  routeId: string;
  fromStopOrder?: number;
  toStopOrder?: number;
  fareRules: Array<{
    name: string;
    operatorId: string | null;
    routeId: string | null;
    seatType: SeatType | null;
    minOccupancyPct: number | null;
    maxOccupancyPct: number | null;
    daysBeforeDepartureMin: number | null;
    daysBeforeDepartureMax: number | null;
    dayOfWeek?: number | null;
    departureBand?: string | null;
    fromStopOrder?: number | null;
    toStopOrder?: number | null;
    multiplier: number;
    flatDelta: number;
    minFareGuardrail: number | null;
    maxFareGuardrail: number | null;
    priority: number;
  }>;
  festivals: Array<{
    name: string;
    startDate: Date;
    endDate: Date;
    multiplier: number;
  }>;
  now?: Date;
}): DynamicSeatFareResult {
  const now = params.now ?? new Date();
  const baseSeatFare = Math.round(params.scheduleBaseFare * params.seatMultiplier);
  let fare = baseSeatFare;
  const adjustments: FareAdjustmentDetail[] = [];

  const daysUntilDeparture = Math.max(
    0,
    (params.departureTime.getTime() - now.getTime()) / 86_400_000
  );

  let minCap: number | null = null;
  let maxCap: number | null = null;

  const sortedRules = [...params.fareRules].sort((a, b) => a.priority - b.priority);
  for (const rule of sortedRules) {
    if (rule.operatorId && rule.operatorId !== params.operatorId) continue;
    if (rule.routeId && rule.routeId !== params.routeId) continue;
    if (rule.seatType && rule.seatType !== params.seatType) continue;
    if (rule.minOccupancyPct != null && params.occupancyPct < rule.minOccupancyPct) continue;
    if (rule.maxOccupancyPct != null && params.occupancyPct > rule.maxOccupancyPct) continue;
    if (
      rule.daysBeforeDepartureMin != null &&
      daysUntilDeparture < rule.daysBeforeDepartureMin
    ) {
      continue;
    }
    if (
      rule.daysBeforeDepartureMax != null &&
      daysUntilDeparture > rule.daysBeforeDepartureMax
    ) {
      continue;
    }
    if (rule.dayOfWeek != null && params.departureTime.getDay() !== rule.dayOfWeek) {
      continue;
    }
    if (
      rule.departureBand &&
      departureBandForDate(params.departureTime) !== rule.departureBand.toUpperCase()
    ) {
      continue;
    }
    if (
      rule.fromStopOrder != null &&
      params.fromStopOrder != null &&
      params.fromStopOrder < rule.fromStopOrder
    ) {
      continue;
    }
    if (
      rule.toStopOrder != null &&
      params.toStopOrder != null &&
      params.toStopOrder > rule.toStopOrder
    ) {
      continue;
    }

    const before = fare;
    fare = Math.round(fare * rule.multiplier + rule.flatDelta);
    adjustments.push({
      ruleName: rule.name,
      type: 'FARE_RULE',
      multiplier: rule.multiplier,
      flatDelta: rule.flatDelta,
      deltaAmount: fare - before,
    });

    if (rule.minFareGuardrail != null) {
      minCap = minCap == null ? rule.minFareGuardrail : Math.max(minCap, rule.minFareGuardrail);
    }
    if (rule.maxFareGuardrail != null) {
      maxCap = maxCap == null ? rule.maxFareGuardrail : Math.min(maxCap, rule.maxFareGuardrail);
    }
  }

  for (const fest of params.festivals) {
    if (params.departureTime >= fest.startDate && params.departureTime <= fest.endDate) {
      const before = fare;
      fare = Math.round(fare * fest.multiplier);
      adjustments.push({
        ruleName: fest.name,
        type: 'FESTIVAL',
        multiplier: fest.multiplier,
        flatDelta: 0,
        deltaAmount: fare - before,
      });
    }
  }

  if (minCap != null && fare < minCap) {
    adjustments.push({
      ruleName: 'Operator Minimum Fare Floor',
      type: 'GUARDRAIL',
      multiplier: 1,
      flatDelta: 0,
      deltaAmount: Math.round(minCap - fare),
    });
    fare = Math.round(minCap);
  }
  if (maxCap != null && fare > maxCap) {
    adjustments.push({
      ruleName: 'Operator Maximum Fare Cap',
      type: 'GUARDRAIL',
      multiplier: 1,
      flatDelta: 0,
      deltaAmount: Math.round(maxCap - fare),
    });
    fare = Math.round(maxCap);
  }

  return {
    baseSeatFare,
    finalFare: Math.max(1, fare),
    dynamicDelta: Math.max(1, fare) - baseSeatFare,
    adjustments,
  };
}

export async function createFareQuote(input: {
  scheduleId: string;
  seatIds: string[];
  userId?: string;
}) {
  if (!input.seatIds.length) {
    throw new BadRequestError('Select at least one seat for a fare quote');
  }

  const schedule = await prisma.busSchedule.findUnique({
    where: { id: input.scheduleId },
    include: {
      bus: {
        include: {
          seatLayout: { include: { seats: true } },
        },
      },
      bookingSeats: { where: { status: 'CONFIRMED' }, select: { id: true } },
    },
  });
  if (!schedule) throw new NotFoundError('Bus schedule not found');

  const [fareRules, festivals] = await Promise.all([
    prisma.fareRule.findMany({ where: { isActive: true } }),
    prisma.festivalCalendar.findMany({ where: { isActive: true } }),
  ]);

  const totalBookable = Math.max(
    1,
    schedule.bus.seatLayout.seats.filter((s) => s.objectType === 'SEAT').length
  );
  const occupancyPct = (schedule.bookingSeats.length / totalBookable) * 100;
  const seatMap = new Map(schedule.bus.seatLayout.seats.map((s) => [s.id, s]));

  const seatBreakdowns = input.seatIds.map((seatId) => {
    const seat = seatMap.get(seatId);
    if (!seat) throw new BadRequestError(`Seat ${seatId} does not belong to schedule`);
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
    return {
      seatId: seat.id,
      seatNumber: seat.seatNumber,
      seatType: seat.seatType,
      ...calc,
    };
  });

  const totalBaseFare = seatBreakdowns.reduce((s, x) => s + x.baseSeatFare, 0);
  const seatFinalTotal = seatBreakdowns.reduce((s, x) => s + x.finalFare, 0);
  const dynamicDelta = seatFinalTotal - totalBaseFare;
  const taxAmount = Math.round(seatFinalTotal * 0.05 * 100) / 100;
  const convenienceFee = input.seatIds.length * 25;
  const totalFare = Math.round((seatFinalTotal + taxAmount + convenienceFee) * 100) / 100;

  const quote = await prisma.fareQuote.create({
    data: {
      scheduleId: schedule.id,
      userId: input.userId,
      seatIds: input.seatIds,
      breakdown: { occupancyPct: Math.round(occupancyPct), seats: seatBreakdowns } as never,
      totalBaseFare,
      dynamicDelta,
      taxAmount,
      convenienceFee,
      totalFare,
      expiresAt: new Date(Date.now() + 15 * 60_000),
    },
  });

  return quote;
}

export async function listFareRules(operatorId?: string | null) {
  return prisma.fareRule.findMany({
    where: operatorId ? { OR: [{ operatorId }, { operatorId: null }] } : {},
    orderBy: [{ priority: 'asc' }, { createdAt: 'desc' }],
    include: { operator: { select: { id: true, name: true } } },
  });
}

export async function createFareRule(input: {
  operatorId?: string;
  routeId?: string;
  name: string;
  seatType?: SeatType;
  minOccupancyPct?: number;
  maxOccupancyPct?: number;
  daysBeforeDepartureMin?: number;
  daysBeforeDepartureMax?: number;
  dayOfWeek?: number;
  departureBand?: string;
  fromStopOrder?: number;
  toStopOrder?: number;
  multiplier: number;
  flatDelta?: number;
  minFareGuardrail?: number;
  maxFareGuardrail?: number;
  priority?: number;
}) {
  return prisma.fareRule.create({
    data: {
      operatorId: input.operatorId || null,
      routeId: input.routeId || null,
      name: input.name,
      seatType: input.seatType || null,
      minOccupancyPct: input.minOccupancyPct ?? null,
      maxOccupancyPct: input.maxOccupancyPct ?? null,
      daysBeforeDepartureMin: input.daysBeforeDepartureMin ?? null,
      daysBeforeDepartureMax: input.daysBeforeDepartureMax ?? null,
      dayOfWeek: input.dayOfWeek ?? null,
      departureBand: input.departureBand || null,
      fromStopOrder: input.fromStopOrder ?? null,
      toStopOrder: input.toStopOrder ?? null,
      multiplier: input.multiplier,
      flatDelta: input.flatDelta ?? 0,
      minFareGuardrail: input.minFareGuardrail ?? null,
      maxFareGuardrail: input.maxFareGuardrail ?? null,
      priority: input.priority ?? 10,
    },
  });
}

export async function deleteFareRule(ruleId: string) {
  await prisma.fareRule.delete({ where: { id: ruleId } });
  return { deleted: true };
}

export async function listFestivals() {
  return prisma.festivalCalendar.findMany({ orderBy: { startDate: 'asc' } });
}

export async function createFestival(input: {
  name: string;
  startDate: string;
  endDate: string;
  multiplier: number;
}) {
  return prisma.festivalCalendar.create({
    data: {
      name: input.name,
      startDate: new Date(input.startDate),
      endDate: new Date(input.endDate),
      multiplier: input.multiplier,
    },
  });
}

export async function deleteFestival(id: string) {
  await prisma.festivalCalendar.delete({ where: { id } });
  return { deleted: true };
}

export async function manualFareOverride(input: {
  scheduleId: string;
  newBaseFare: number;
  seatId?: string;
  reason: string;
  actorUserId: string;
}) {
  const schedule = await prisma.busSchedule.findUnique({ where: { id: input.scheduleId } });
  if (!schedule) throw new NotFoundError('Bus schedule not found');
  if (!input.reason.trim()) throw new BadRequestError('Reason is required for fare override');

  const oldFare = schedule.baseFare;
  const newFare = Math.max(50, Math.round(input.newBaseFare));

  const [, audit] = await prisma.$transaction([
    prisma.busSchedule.update({
      where: { id: schedule.id },
      data: { baseFare: newFare },
    }),
    prisma.fareOverrideAudit.create({
      data: {
        scheduleId: schedule.id,
        seatId: input.seatId || null,
        oldFare,
        newFare,
        ruleName: 'MANUAL_ADMIN_OVERRIDE',
        reason: input.reason.trim(),
        actorUserId: input.actorUserId,
      },
    }),
  ]);

  return audit;
}

export async function listFareOverrideAudits(scheduleId?: string) {
  return prisma.fareOverrideAudit.findMany({
    where: scheduleId ? { scheduleId } : undefined,
    orderBy: { createdAt: 'desc' },
    take: 100,
  });
}
