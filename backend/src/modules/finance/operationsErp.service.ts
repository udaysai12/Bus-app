import { BookingStatus, IncidentStatus } from '@prisma/client';
import { prisma } from '../../config/prisma';
import { BadRequestError, ForbiddenError, NotFoundError } from '../../utils/apiResponse';

function requireOperatorScope(scopedOperatorId: string | null | undefined, targetOperatorId?: string): string {
  const resolved = scopedOperatorId || targetOperatorId;
  if (!resolved) {
    throw new BadRequestError('operatorId is required');
  }
  if (scopedOperatorId && targetOperatorId && scopedOperatorId !== targetOperatorId) {
    throw new ForbiddenError('Access denied for another operator');
  }
  return resolved;
}

export async function listExpenses(scopedOperatorId?: string | null) {
  return prisma.busExpense.findMany({
    where: scopedOperatorId ? { operatorId: scopedOperatorId } : undefined,
    include: {
      bus: { select: { id: true, name: true, busNumber: true } },
      operator: { select: { id: true, name: true } },
    },
    orderBy: { incurredAt: 'desc' },
    take: 150,
  });
}

export async function createExpense(
  actorUserId: string,
  scopedOperatorId: string | null | undefined,
  input: {
    operatorId?: string;
    busId?: string;
    scheduleId?: string;
    category: string;
    amount: number;
    description: string;
    incurredAt?: string;
  }
) {
  let derivedOpId = input.operatorId;
  if (!derivedOpId && input.busId) {
    const bus = await prisma.bus.findUnique({ where: { id: input.busId }, select: { operatorId: true } });
    derivedOpId = bus?.operatorId;
  }
  const operatorId = requireOperatorScope(scopedOperatorId, derivedOpId);
  return prisma.busExpense.create({
    data: {
      operatorId,
      busId: input.busId || null,
      scheduleId: input.scheduleId || null,
      category: input.category.trim().toUpperCase(),
      amount: Math.max(0, Number(input.amount)),
      description: input.description.trim(),
      incurredAt: input.incurredAt ? new Date(input.incurredAt) : new Date(),
      createdByUserId: actorUserId,
    },
    include: { bus: { select: { id: true, name: true, busNumber: true } } },
  });
}

export async function deleteExpense(id: string, scopedOperatorId?: string | null) {
  const existing = await prisma.busExpense.findUnique({ where: { id } });
  if (!existing) throw new NotFoundError('Expense not found');
  if (scopedOperatorId && existing.operatorId !== scopedOperatorId) {
    throw new ForbiddenError('Access denied');
  }
  await prisma.busExpense.delete({ where: { id } });
  return { deleted: true };
}

export async function listMaintenance(scopedOperatorId?: string | null) {
  return prisma.maintenanceRecord.findMany({
    where: scopedOperatorId ? { operatorId: scopedOperatorId } : undefined,
    include: {
      bus: { select: { id: true, name: true, busNumber: true } },
      operator: { select: { id: true, name: true } },
    },
    orderBy: { scheduledDate: 'desc' },
    take: 150,
  });
}

export async function createMaintenance(
  actorUserId: string,
  scopedOperatorId: string | null | undefined,
  input: {
    busId: string;
    title: string;
    description?: string;
    status?: string;
    cost?: number;
    odometerKm?: number;
    scheduledDate?: string;
  }
) {
  const bus = await prisma.bus.findUnique({ where: { id: input.busId } });
  if (!bus) throw new NotFoundError('Bus not found');
  const operatorId = requireOperatorScope(scopedOperatorId, bus.operatorId);
  const status = (input.status ?? 'SCHEDULED').toUpperCase();
  return prisma.maintenanceRecord.create({
    data: {
      operatorId,
      busId: bus.id,
      title: input.title.trim(),
      description: input.description?.trim() || null,
      status,
      cost: Math.max(0, Number(input.cost ?? 0)),
      odometerKm: input.odometerKm ? Number(input.odometerKm) : null,
      scheduledDate: input.scheduledDate ? new Date(input.scheduledDate) : new Date(),
      completedAt: status === 'COMPLETED' ? new Date() : null,
      createdByUserId: actorUserId,
    },
    include: { bus: { select: { id: true, name: true, busNumber: true } } },
  });
}

export async function updateMaintenanceStatus(
  id: string,
  status: string,
  scopedOperatorId?: string | null,
  cost?: number
) {
  const existing = await prisma.maintenanceRecord.findUnique({ where: { id } });
  if (!existing) throw new NotFoundError('Maintenance record not found');
  if (scopedOperatorId && existing.operatorId !== scopedOperatorId) {
    throw new ForbiddenError('Access denied');
  }
  const normalized = status.toUpperCase();
  return prisma.maintenanceRecord.update({
    where: { id },
    data: {
      status: normalized,
      ...(cost !== undefined ? { cost: Math.max(0, Number(cost)) } : {}),
      ...(normalized === 'COMPLETED' ? { completedAt: new Date() } : {}),
    },
    include: { bus: { select: { id: true, name: true, busNumber: true } } },
  });
}

export async function listAttendance(scopedOperatorId?: string | null) {
  const records = await prisma.staffAttendance.findMany({
    where: scopedOperatorId ? { operatorId: scopedOperatorId } : undefined,
    orderBy: { attendanceDate: 'desc' },
    take: 150,
  });
  const staffIds = Array.from(new Set(records.map((r) => r.staffUserId)));
  const users = staffIds.length
    ? await prisma.user.findMany({
        where: { id: { in: staffIds } },
        select: {
          id: true,
          role: true,
          phone: true,
          email: true,
          profile: { select: { fullName: true } },
        },
      })
    : [];
  const userMap = new Map(users.map((u) => [u.id, u]));
  return records.map((r) => ({
    ...r,
    staff: userMap.get(r.staffUserId) ?? null,
  }));
}

export async function markStaffAttendance(
  actorUserId: string,
  scopedOperatorId: string | null | undefined,
  input: {
    staffUserId: string;
    scheduleId?: string;
    attendanceDate?: string;
    status: 'PRESENT' | 'ABSENT' | 'ON_LEAVE' | 'HALF_DAY';
    notes?: string;
  }
) {
  const staff = await prisma.user.findUnique({ where: { id: input.staffUserId } });
  if (!staff) throw new NotFoundError('Staff user not found');
  const operatorId = requireOperatorScope(scopedOperatorId, staff.operatorId ?? undefined);
  return prisma.staffAttendance.create({
    data: {
      operatorId,
      staffUserId: staff.id,
      scheduleId: input.scheduleId || null,
      attendanceDate: input.attendanceDate ? new Date(input.attendanceDate) : new Date(),
      status: input.status,
      notes: input.notes?.trim() || null,
      markedByUserId: actorUserId,
    },
  });
}

export async function getRevenueLeakageReport(scopedOperatorId?: string | null) {
  const schedules = await prisma.busSchedule.findMany({
    where: scopedOperatorId ? { bus: { operatorId: scopedOperatorId } } : undefined,
    include: {
      bus: { include: { operator: true } },
      route: { include: { originCity: true, destinationCity: true } },
      bookings: {
        where: { status: { in: [BookingStatus.CONFIRMED, BookingStatus.COMPLETED, BookingStatus.PARTIALLY_CANCELLED] } },
        include: { seats: true },
      },
      ticketScans: { where: { result: 'VALID' } },
    },
    orderBy: { departureTime: 'desc' },
    take: 40,
  });

  const scheduleIds = schedules.map((s) => s.id);
  const allBookingIds = schedules.flatMap((s) => s.bookings.map((b) => b.id));
  const ledgers = allBookingIds.length
    ? await prisma.ledgerEntry.findMany({
        where: { bookingId: { in: allBookingIds }, type: { in: ['BOOKING_CREDIT', 'COUNTER_CASH_IN'] } },
      })
    : [];

  const ledgerByBooking = new Map<string, number>();
  for (const l of ledgers) {
    if (!l.bookingId) continue;
    ledgerByBooking.set(l.bookingId, (ledgerByBooking.get(l.bookingId) ?? 0) + l.amount);
  }

  return schedules
    .filter((s) => s.bookings.length > 0 || scheduleIds.includes(s.id))
    .slice(0, 25)
    .map((s) => {
      let confirmedSeats = 0;
      let boardedSeats = 0;
      let noShowSeats = 0;
      let expectedTotal = 0;
      let ledgerTotal = 0;

      for (const b of s.bookings) {
        expectedTotal += b.totalAmount;
        ledgerTotal += ledgerByBooking.get(b.id) ?? 0;
        for (const seat of b.seats) {
          if (seat.status !== 'CONFIRMED') continue;
          confirmedSeats++;
          if (seat.boardingStatus === 'BOARDED') boardedSeats++;
          if (seat.boardingStatus === 'NO_SHOW') noShowSeats++;
        }
      }

      const validQrScans = s.ticketScans.length;
      const flags: string[] = [];
      if (Math.abs(expectedTotal - ledgerTotal) > 5 && expectedTotal > 0) {
        flags.push('LEDGER_RECONCILIATION_GAP');
      }
      if (boardedSeats > 0 && validQrScans === 0) {
        flags.push('BOARDED_WITHOUT_QR_SCAN');
      }
      if (confirmedSeats >= 3 && noShowSeats / confirmedSeats >= 0.4) {
        flags.push('HIGH_NO_SHOW_ANOMALY');
      }

      return {
        scheduleId: s.id,
        routeLabel: `${s.route.originCity.name} -> ${s.route.destinationCity.name}`,
        busName: `${s.bus.name} (${s.bus.busNumber})`,
        departureTime: s.departureTime,
        confirmedSeats,
        boardedSeats,
        noShowSeats,
        validQrScans,
        expectedTotal: Math.round(expectedTotal * 100) / 100,
        ledgerTotal: Math.round(ledgerTotal * 100) / 100,
        variance: Math.round((expectedTotal - ledgerTotal) * 100) / 100,
        flags,
        status: flags.length > 0 ? 'ALERT' : 'CLEAN',
      };
    });
}

export async function getBusReliabilityScore(busId: string) {
  const bus = await prisma.bus.findUnique({
    where: { id: busId },
    include: {
      operator: { select: { name: true } },
      reviews: { select: { rating: true } },
      schedules: {
        take: 40,
        orderBy: { departureTime: 'desc' },
        include: {
          incidents: { select: { type: true, status: true, delayMinutes: true } },
        },
      },
    },
  });
  if (!bus) throw new NotFoundError('Bus not found');

  const reviewAvg =
    bus.reviews.length > 0
      ? bus.reviews.reduce((a, b) => a + b.rating, 0) / bus.reviews.length
      : bus.rating;

  const totalTrips = Math.max(1, bus.schedules.length);
  const delayedOrCancelled = bus.schedules.filter(
    (s) => s.status === 'CANCELLED' || s.incidents.some((i) => (i.delayMinutes ?? 0) > 20)
  ).length;
  const openComplaints = bus.schedules.reduce(
    (sum, s) => sum + s.incidents.filter((i) => i.status !== IncidentStatus.RESOLVED).length,
    0
  );

  const onTimeRate = Math.max(0, 100 - (delayedOrCancelled / totalTrips) * 100);
  const ratingScore = Math.min(100, (reviewAvg / 5) * 100);
  const incidentPenalty = Math.min(30, openComplaints * 6);
  const compositeScore = Math.max(
    45,
    Math.min(100, Math.round(onTimeRate * 0.45 + ratingScore * 0.45 + (10 - incidentPenalty * 0.3)))
  );

  return {
    busId: bus.id,
    busName: bus.name,
    busNumber: bus.busNumber,
    operatorName: bus.operator.name,
    compositeScore,
    grade:
      compositeScore >= 90
        ? 'EXCELLENT'
        : compositeScore >= 78
          ? 'RELIABLE'
          : compositeScore >= 65
            ? 'MODERATE'
            : 'WATCH',
    metrics: {
      onTimePct: Math.round(onTimeRate),
      avgRating: Math.round(reviewAvg * 10) / 10,
      reviewCount: bus.reviews.length,
      tripsEvaluated: bus.schedules.length,
      openIncidents: openComplaints,
    },
  };
}

export async function listReliabilityScores(scopedOperatorId?: string | null) {
  const buses = await prisma.bus.findMany({
    where: {
      deletedAt: null,
      ...(scopedOperatorId ? { operatorId: scopedOperatorId } : {}),
    },
    select: { id: true },
    take: 40,
  });
  return Promise.all(buses.map((b) => getBusReliabilityScore(b.id)));
}

export async function getDemandForecast(scopedOperatorId?: string | null) {
  const since = new Date(Date.now() - 60 * 86_400_000);
  const [schedules, festivals] = await Promise.all([
    prisma.busSchedule.findMany({
      where: {
        departureTime: { gte: since },
        ...(scopedOperatorId ? { bus: { operatorId: scopedOperatorId } } : {}),
      },
      include: {
        bus: { select: { totalSeats: true } },
        route: { include: { originCity: true, destinationCity: true } },
        bookingSeats: { where: { status: 'CONFIRMED' }, select: { id: true } },
      },
    }),
    prisma.festivalCalendar.findMany({
      where: { isActive: true, endDate: { gte: new Date() } },
      orderBy: { startDate: 'asc' },
      take: 5,
    }),
  ]);

  const byRoute = new Map<
    string,
    { routeLabel: string; totalCapacity: number; totalBooked: number; trips: number }
  >();
  for (const s of schedules) {
    const key = s.routeId;
    const prev = byRoute.get(key) ?? {
      routeLabel: `${s.route.originCity.name} -> ${s.route.destinationCity.name}`,
      totalCapacity: 0,
      totalBooked: 0,
      trips: 0,
    };
    prev.totalCapacity += s.bus.totalSeats;
    prev.totalBooked += s.bookingSeats.length;
    prev.trips += 1;
    byRoute.set(key, prev);
  }

  return Array.from(byRoute.entries()).map(([routeId, stat]) => {
    const occupancyPct =
      stat.totalCapacity > 0 ? Math.round((stat.totalBooked / stat.totalCapacity) * 100) : 0;
    const upcomingFest = festivals[0]?.name ?? null;
    const demandLevel =
      occupancyPct >= 75 ? 'SURGE' : occupancyPct >= 45 ? 'HIGH' : 'STEADY';
    const recommendation =
      occupancyPct >= 75
        ? `High occupancy (${occupancyPct}%). Add +1 peak departure coach on ${stat.routeLabel}.`
        : upcomingFest
          ? `Monitor ${upcomingFest} festival demand; schedule weekend flex bus if bookings cross 70%.`
          : `Normal utilization (${occupancyPct}%). Keep current frequency & early-bird promos.`;
    return {
      routeId,
      routeLabel: stat.routeLabel,
      tripsAnalyzed: stat.trips,
      totalSeatsSold: stat.totalBooked,
      occupancyPct,
      demandLevel,
      upcomingFestival: upcomingFest,
      recommendation,
    };
  });
}

export async function previewBusReplacement(
  scheduleId: string,
  replacementBusId: string,
  scopedOperatorId?: string | null
) {
  const [schedule, newBus] = await Promise.all([
    prisma.busSchedule.findUnique({
      where: { id: scheduleId },
      include: {
        bus: {
          include: {
            amenities: true,
            seatLayout: { include: { seats: true } },
          },
        },
        bookingSeats: {
          where: { status: 'CONFIRMED' },
          include: { seat: true, passenger: { select: { fullName: true } }, booking: { select: { pnr: true } } },
        },
      },
    }),
    prisma.bus.findUnique({
      where: { id: replacementBusId },
      include: {
        amenities: true,
        seatLayout: { include: { seats: true } },
      },
    }),
  ]);
  if (!schedule) throw new NotFoundError('Schedule not found');
  if (!newBus) throw new NotFoundError('Replacement bus not found');
  if (
    scopedOperatorId &&
    (schedule.bus.operatorId !== scopedOperatorId || newBus.operatorId !== scopedOperatorId)
  ) {
    throw new ForbiddenError('Cross-operator bus replacement is not allowed');
  }

  const targetSeats = newBus.seatLayout.seats.filter((s) => s.seatType);
  const byNumber = new Map(targetSeats.map((s) => [s.seatNumber, s]));
  const usedTargetIds = new Set<string>();

  const mapping: Array<{
    bookingPnr: string;
    passengerName: string;
    oldSeatNumber: string;
    newSeatNumber: string | null;
    matchType: 'EXACT' | 'EQUIVALENT' | 'UNMAPPED';
  }> = [];

  for (const bs of schedule.bookingSeats) {
    const exact = byNumber.get(bs.seat.seatNumber);
    if (exact && !usedTargetIds.has(exact.id)) {
      usedTargetIds.add(exact.id);
      mapping.push({
        bookingPnr: bs.booking.pnr,
        passengerName: bs.passenger.fullName,
        oldSeatNumber: bs.seat.seatNumber,
        newSeatNumber: exact.seatNumber,
        matchType: 'EXACT',
      });
      continue;
    }
    const fallback = targetSeats.find(
      (s) => !usedTargetIds.has(s.id) && s.deck === bs.seat.deck && s.seatType === bs.seat.seatType
    ) ?? targetSeats.find((s) => !usedTargetIds.has(s.id));
    if (fallback) {
      usedTargetIds.add(fallback.id);
      mapping.push({
        bookingPnr: bs.booking.pnr,
        passengerName: bs.passenger.fullName,
        oldSeatNumber: bs.seat.seatNumber,
        newSeatNumber: fallback.seatNumber,
        matchType: 'EQUIVALENT',
      });
    } else {
      mapping.push({
        bookingPnr: bs.booking.pnr,
        passengerName: bs.passenger.fullName,
        oldSeatNumber: bs.seat.seatNumber,
        newSeatNumber: null,
        matchType: 'UNMAPPED',
      });
    }
  }

  const oldAmenities = new Set(schedule.bus.amenities.map((a) => a.code));
  const newAmenities = new Set(newBus.amenities.map((a) => a.code));
  const missingAmenities = Array.from(oldAmenities).filter((a) => !newAmenities.has(a));

  return {
    scheduleId,
    oldBus: { id: schedule.bus.id, name: schedule.bus.name, totalSeats: schedule.bus.totalSeats },
    newBus: { id: newBus.id, name: newBus.name, totalSeats: newBus.totalSeats },
    capacityDelta: newBus.totalSeats - schedule.bus.totalSeats,
    missingAmenities,
    confirmedSeatsCount: schedule.bookingSeats.length,
    unmappedCount: mapping.filter((m) => m.matchType === 'UNMAPPED').length,
    mapping,
  };
}
