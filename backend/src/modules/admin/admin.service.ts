import bcrypt from 'bcryptjs';
import {
  BerthType,
  BookingSeatStatus,
  BookingStatus,
  DeckType,
  GenderRestriction,
  IncidentStatus,
  PaymentStatus,
  Prisma,
  SeatBlockStatus,
  SeatType,
  UserRole,
} from '@prisma/client';
import { prisma } from '../../config/prisma';
import { redisCache } from '../../config/redis';
import { BadRequestError, ConflictError, NotFoundError } from '../../utils/apiResponse';
import { emitSeatEvent, emitUserNotification } from '../../realtime/socket';
import { normalizeSegmentRange } from '../../utils/segmentOverlap';
import { sendFcmPush } from '../notifications/fcm.service';

export async function logAdminAction(
  adminUserId: string,
  action: string,
  entity: string,
  entityId?: string,
  metadata?: Record<string, unknown>
) {
  await prisma.auditLog.create({
    data: {
      adminUserId,
      action,
      entity,
      entityId,
      metadata: (metadata ?? {}) as Prisma.InputJsonValue,
    },
  });
}

export async function getDashboardSummary() {
  const now = new Date();
  const [
    totalBookings,
    cancelledBookings,
    upcomingJourneys,
    activeBuses,
    totalPassengers,
    revenueAgg,
    paymentStats,
    recentBookings,
  ] = await Promise.all([
    prisma.booking.count(),
    prisma.booking.count({ where: { status: BookingStatus.CANCELLED } }),
    prisma.busSchedule.count({ where: { departureTime: { gte: now }, isActive: true } }),
    prisma.bus.count({ where: { isActive: true, deletedAt: null } }),
    prisma.bookingPassenger.count(),
    prisma.payment.aggregate({
      where: { status: PaymentStatus.SUCCESS },
      _sum: { amount: true },
    }),
    prisma.payment.groupBy({
      by: ['status'],
      _count: { id: true },
      _sum: { amount: true },
    }),
    prisma.booking.findMany({
      take: 10,
      orderBy: { createdAt: 'desc' },
      include: {
        user: { select: { email: true, phone: true, profile: { select: { fullName: true } } } },
        schedule: {
          include: {
            bus: { include: { operator: true } },
            route: { include: { originCity: true, destinationCity: true } },
          },
        },
        seats: { include: { seat: true } },
      },
    }),
  ]);

  return {
    kpis: {
      totalBookings,
      totalRevenue: revenueAgg._sum.amount ?? 0,
      activeBuses,
      totalPassengers,
      upcomingJourneys,
      cancelledBookings,
    },
    paymentStats,
    recentBookings,
  };
}

export async function getReports() {
  const [bookingsByStatus, operatorBuses, recentPayments] = await Promise.all([
    prisma.booking.groupBy({
      by: ['status'],
      _count: { id: true },
      _sum: { totalAmount: true },
    }),
    prisma.busOperator.findMany({
      include: {
        buses: {
          include: {
            schedules: {
              include: {
                bookings: { select: { totalAmount: true, status: true } },
              },
            },
          },
        },
      },
    }),
    prisma.payment.findMany({
      where: { status: PaymentStatus.SUCCESS },
      orderBy: { createdAt: 'desc' },
      take: 30,
      select: { amount: true, createdAt: true },
    }),
  ]);

  const operatorPerformance = operatorBuses.map((op) => {
    let bookingsCount = 0;
    let revenue = 0;
    for (const bus of op.buses) {
      for (const sch of bus.schedules) {
        for (const bk of sch.bookings) {
          if (bk.status === BookingStatus.CONFIRMED || bk.status === BookingStatus.COMPLETED) {
            bookingsCount += 1;
            revenue += bk.totalAmount;
          }
        }
      }
    }
    return {
      operatorId: op.id,
      operatorName: op.name,
      rating: op.rating,
      totalBuses: op.buses.length,
      bookingsCount,
      revenue: Math.round(revenue * 100) / 100,
    };
  });

  return {
    bookingsByStatus,
    operatorPerformance,
    recentPayments,
  };
}

export async function resolveAdminId(userId: string): Promise<string | null> {
  const admin = await prisma.adminUser.findUnique({ where: { userId } });
  return admin?.id ?? null;
}

export async function broadcastNotification(title: string, body: string, type = 'PROMO') {
  const users = await prisma.user.findMany({
    where: { deletedAt: null, isActive: true },
    select: { id: true, fcmToken: true, notificationPref: true },
  });
  const isPromo = type === 'PROMO' || type === 'OFFER' || type === 'RECOMMENDED';
  const targetUsers = isPromo
    ? users.filter((u) => u.notificationPref?.promotionalOffers !== false)
    : users;
  if (targetUsers.length === 0) return { sentCount: 0 };

  await prisma.notification.createMany({
    data: targetUsers.map((u) => ({
      userId: u.id,
      title,
      body,
      type,
    })),
  });

  const createdAt = new Date().toISOString();
  await Promise.all(
    targetUsers.map(async (u) => {
      emitUserNotification(u.id, { title, body, type, createdAt });
      if (u.fcmToken && u.notificationPref?.pushEnabled !== false) {
        await sendFcmPush({
          userId: u.id,
          fcmToken: u.fcmToken,
          title,
          body,
          vibrate: true,
          data: { type },
        });
      }
    })
  );
  return { sentCount: targetUsers.length };
}

export async function updateSupportTicketStatus(
  ticketId: string,
  status: 'OPEN' | 'IN_PROGRESS' | 'RESOLVED' | 'CLOSED'
) {
  const existing = await prisma.supportTicket.findUnique({ where: { id: ticketId } });
  if (!existing) throw new NotFoundError('Support ticket not found');
  return prisma.supportTicket.update({ where: { id: ticketId }, data: { status } });
}

export async function listConductors() {
  return prisma.user.findMany({
    where: { role: UserRole.CONDUCTOR, deletedAt: null },
    select: {
      id: true,
      email: true,
      phone: true,
      role: true,
      isActive: true,
      isVerified: true,
      createdAt: true,
      profile: { select: { fullName: true } },
      staffProfile: {
        include: { operator: { select: { id: true, name: true } } },
      },
      tripAssignments: {
        where: { isActive: true },
        include: {
          schedule: {
            select: {
              id: true,
              departureTime: true,
              bus: { select: { name: true, busNumber: true } },
              route: {
                select: {
                  originCity: { select: { name: true } },
                  destinationCity: { select: { name: true } },
                },
              },
            },
          },
        },
      },
    },
    orderBy: { createdAt: 'desc' },
  });
}

export async function createConductor(
  input: {
    fullName: string;
    phone?: string;
    email?: string;
    password: string;
    operatorId?: string;
    staffCode?: string;
  },
  adminSub: string
) {
  const cleanPhone = input.phone?.trim() || undefined;
  const cleanEmail = input.email?.trim().toLowerCase() || undefined;
  if (!cleanPhone && !cleanEmail) {
    throw new BadRequestError('Provide either phone number or email for conductor login');
  }

  let operatorId = input.operatorId;
  if (!operatorId) {
    const firstOp = await prisma.busOperator.findFirst({
      where: { isActive: true },
      orderBy: { createdAt: 'asc' },
    });
    if (!firstOp) throw new NotFoundError('No active bus operator found');
    operatorId = firstOp.id;
  }

  const orConditions: Prisma.UserWhereInput[] = [];
  if (cleanPhone) orConditions.push({ phone: cleanPhone });
  if (cleanEmail) orConditions.push({ email: cleanEmail });

  const existing = await prisma.user.findFirst({
    where: { OR: orConditions, deletedAt: null },
  });
  if (existing) {
    throw new ConflictError('A user with this phone or email already exists', 'USER_EXISTS');
  }

  const staffCode =
    input.staffCode?.trim().toUpperCase() ||
    `COND-${Math.floor(1000 + Math.random() * 9000)}`;
  const dupCode = await prisma.staffProfile.findUnique({ where: { staffCode } });
  if (dupCode) {
    throw new ConflictError(`Staff code ${staffCode} is already in use`, 'STAFF_CODE_EXISTS');
  }

  const passwordHash = await bcrypt.hash(input.password, 10);

  const created = await prisma.$transaction(async (tx) => {
    const user = await tx.user.create({
      data: {
        phone: cleanPhone,
        email: cleanEmail,
        passwordHash,
        role: UserRole.CONDUCTOR,
        isVerified: true,
        isActive: true,
        profile: {
          create: {
            fullName: input.fullName.trim(),
          },
        },
        staffProfile: {
          create: {
            operatorId,
            staffCode,
            designation: 'CONDUCTOR',
            isActive: true,
          },
        },
      },
      select: {
        id: true,
        email: true,
        phone: true,
        role: true,
        isActive: true,
        createdAt: true,
        profile: { select: { fullName: true } },
        staffProfile: { include: { operator: { select: { id: true, name: true } } } },
      },
    });
    return user;
  });

  const adminId = await resolveAdminId(adminSub);
  if (adminId) {
    await logAdminAction(adminId, 'CREATE_CONDUCTOR', 'User', created.id, {
      staffCode,
      operatorId,
    });
  }
  return created;
}

export async function updateConductor(
  userId: string,
  input: {
    fullName?: string;
    isActive?: boolean;
    password?: string;
    operatorId?: string;
  },
  adminSub: string
) {
  const existing = await prisma.user.findFirst({
    where: { id: userId, role: UserRole.CONDUCTOR, deletedAt: null },
    include: { staffProfile: true },
  });
  if (!existing) throw new NotFoundError('Conductor account not found');

  const passwordHash =
    input.password && input.password.trim().length >= 6
      ? await bcrypt.hash(input.password.trim(), 10)
      : undefined;

  const updated = await prisma.$transaction(async (tx) => {
    await tx.user.update({
      where: { id: userId },
      data: {
        ...(input.isActive !== undefined ? { isActive: input.isActive } : {}),
        ...(passwordHash ? { passwordHash } : {}),
      },
    });
    if (input.fullName?.trim()) {
      await tx.userProfile.updateMany({
        where: { userId },
        data: { fullName: input.fullName.trim() },
      });
    }
    if (existing.staffProfile && (input.isActive !== undefined || input.operatorId)) {
      await tx.staffProfile.update({
        where: { userId },
        data: {
          ...(input.isActive !== undefined ? { isActive: input.isActive } : {}),
          ...(input.operatorId ? { operatorId: input.operatorId } : {}),
        },
      });
    }
    if (input.isActive === false) {
      await tx.refreshToken.updateMany({
        where: { userId, revokedAt: null },
        data: { revokedAt: new Date() },
      });
    }
    return tx.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        email: true,
        phone: true,
        role: true,
        isActive: true,
        createdAt: true,
        profile: { select: { fullName: true } },
        staffProfile: { include: { operator: { select: { id: true, name: true } } } },
      },
    });
  });

  const adminId = await resolveAdminId(adminSub);
  if (adminId) {
    await logAdminAction(adminId, 'UPDATE_CONDUCTOR', 'User', userId, {
      isActive: input.isActive,
      passwordReset: Boolean(passwordHash),
    });
  }
  return updated;
}

export async function assignConductorToSchedule(
  scheduleId: string,
  conductorId: string | null,
  adminSub: string
) {
  return assignScheduleCrew(scheduleId, { conductorId }, adminSub);
}

export async function assignScheduleCrew(
  scheduleId: string,
  input: { conductorId?: string | null; driverId?: string | null },
  adminSub: string
) {
  const schedule = await prisma.busSchedule.findUnique({ where: { id: scheduleId } });
  if (!schedule) throw new NotFoundError('Bus schedule not found');

  const current = await prisma.tripAssignment.findFirst({
    where: { scheduleId, isActive: true },
  });
  const targetConductorId =
    input.conductorId !== undefined ? input.conductorId : (current?.conductorId ?? null);
  const targetDriverId =
    input.driverId !== undefined ? input.driverId : (current?.driverId ?? null);

  if (targetConductorId) {
    const conductor = await prisma.user.findFirst({
      where: { id: targetConductorId, role: UserRole.CONDUCTOR, isActive: true, deletedAt: null },
    });
    if (!conductor) throw new NotFoundError('Active conductor not found');
  }
  if (targetDriverId) {
    const driver = await prisma.user.findFirst({
      where: { id: targetDriverId, role: UserRole.DRIVER, isActive: true, deletedAt: null },
    });
    if (!driver) throw new NotFoundError('Active driver not found');
  }

  const assignment = await prisma.$transaction(async (tx) => {
    await tx.tripAssignment.updateMany({
      where: { scheduleId, isActive: true },
      data: { isActive: false },
    });
    if (!targetConductorId && !targetDriverId) return null;

    return tx.tripAssignment.create({
      data: {
        scheduleId,
        conductorId: targetConductorId,
        driverId: targetDriverId,
        assignedByUserId: adminSub,
        isActive: true,
      },
      include: {
        conductor: {
          select: {
            id: true,
            phone: true,
            email: true,
            profile: { select: { fullName: true } },
            staffProfile: true,
          },
        },
        driver: {
          select: {
            id: true,
            phone: true,
            email: true,
            profile: { select: { fullName: true } },
            staffProfile: true,
          },
        },
      },
    });
  });

  const adminId = await resolveAdminId(adminSub);
  if (adminId) {
    await logAdminAction(adminId, 'ASSIGN_CREW', 'BusSchedule', scheduleId, {
      conductorId: targetConductorId,
      driverId: targetDriverId,
    });
  }

  return assignment;
}

export async function listStaffByRole(
  role: 'CONDUCTOR' | 'DRIVER' | 'COUNTER_STAFF',
  operatorId?: string | null
) {
  return prisma.user.findMany({
    where: {
      role: UserRole[role],
      deletedAt: null,
      ...(operatorId ? { operatorId } : {}),
    },
    select: {
      id: true,
      email: true,
      phone: true,
      role: true,
      operatorId: true,
      isActive: true,
      isVerified: true,
      createdAt: true,
      profile: { select: { fullName: true } },
      staffProfile: {
        include: { operator: { select: { id: true, name: true } } },
      },
    },
    orderBy: { createdAt: 'desc' },
  });
}

export async function createStaffMember(
  input: {
    role: 'CONDUCTOR' | 'DRIVER' | 'COUNTER_STAFF';
    fullName: string;
    phone?: string;
    email?: string;
    password: string;
    operatorId?: string;
    staffCode?: string;
    licenseNumber?: string;
    branchId?: string;
    counterId?: string;
  },
  adminSub: string
) {
  const cleanPhone = input.phone?.trim() || undefined;
  const cleanEmail = input.email?.trim().toLowerCase() || undefined;
  if (!cleanPhone && !cleanEmail) {
    throw new BadRequestError(`Provide phone or email for ${input.role.toLowerCase()} login`);
  }

  let operatorId = input.operatorId;
  if (!operatorId) {
    const firstOp = await prisma.busOperator.findFirst({
      where: { isActive: true },
      orderBy: { createdAt: 'asc' },
    });
    if (!firstOp) throw new NotFoundError('No active bus operator found');
    operatorId = firstOp.id;
  }

  const orConditions: Prisma.UserWhereInput[] = [];
  if (cleanPhone) orConditions.push({ phone: cleanPhone });
  if (cleanEmail) orConditions.push({ email: cleanEmail });

  const existing = await prisma.user.findFirst({
    where: { OR: orConditions, deletedAt: null },
  });
  if (existing) {
    throw new ConflictError('A user with this phone or email already exists', 'USER_EXISTS');
  }

  const prefix =
    input.role === 'DRIVER' ? 'DRV' : input.role === 'COUNTER_STAFF' ? 'CNT' : 'COND';
  const staffCode =
    input.staffCode?.trim().toUpperCase() ||
    `${prefix}-${Math.floor(1000 + Math.random() * 9000)}`;
  const dupCode = await prisma.staffProfile.findUnique({ where: { staffCode } });
  if (dupCode) {
    throw new ConflictError(`Staff code ${staffCode} is already in use`, 'STAFF_CODE_EXISTS');
  }

  const passwordHash = await bcrypt.hash(input.password, 10);
  const created = await prisma.user.create({
    data: {
      phone: cleanPhone,
      email: cleanEmail,
      passwordHash,
      role: UserRole[input.role],
      operatorId,
      branchId: input.branchId || null,
      counterId: input.counterId || null,
      isVerified: true,
      isActive: true,
      profile: { create: { fullName: input.fullName.trim() } },
      staffProfile: {
        create: {
          operatorId,
          branchId: input.branchId || null,
          counterId: input.counterId || null,
          staffCode,
          designation: input.role,
          licenseNumber: input.licenseNumber || null,
          isActive: true,
        },
      },
    },
    select: {
      id: true,
      email: true,
      phone: true,
      role: true,
      operatorId: true,
      isActive: true,
      createdAt: true,
      profile: { select: { fullName: true } },
      staffProfile: { include: { operator: { select: { id: true, name: true } } } },
    },
  });

  const adminId = await resolveAdminId(adminSub);
  if (adminId) {
    await logAdminAction(adminId, `CREATE_${input.role}`, 'User', created.id, {
      staffCode,
      operatorId,
    });
  }
  return created;
}

export async function blockScheduleSeats(
  scheduleId: string,
  input: {
    seatIds: string[];
    reason: string;
    fromStopOrder?: number;
    toStopOrder?: number;
  },
  adminSub: string
) {
  const schedule = await prisma.busSchedule.findUnique({ where: { id: scheduleId } });
  if (!schedule) throw new NotFoundError('Bus schedule not found');
  const { fromStopOrder, toStopOrder } = normalizeSegmentRange(
    input.fromStopOrder,
    input.toStopOrder
  );

  const created = await prisma.$transaction(
    input.seatIds.map((seatId) =>
      prisma.seatBlock.create({
        data: {
          scheduleId,
          seatId,
          fromStopOrder,
          toStopOrder,
          reason: input.reason.trim() || 'Blocked by Operations',
          blockedByUserId: adminSub,
          status: SeatBlockStatus.ACTIVE,
        },
      })
    )
  );

  emitSeatEvent('seat:locked', scheduleId, input.seatIds, {
    blockedByAdmin: true,
    reason: input.reason,
  });
  await redisCache.delByPrefix('search:buses:');
  return created;
}

export async function releaseSeatBlock(blockId: string) {
  const existing = await prisma.seatBlock.findUnique({ where: { id: blockId } });
  if (!existing) throw new NotFoundError('Seat block not found');
  const updated = await prisma.seatBlock.update({
    where: { id: blockId },
    data: { status: SeatBlockStatus.RELEASED, releasedAt: new Date() },
  });
  emitSeatEvent('seat:released', existing.scheduleId, [existing.seatId], {
    reason: 'ADMIN_UNBLOCKED',
  });
  await redisCache.delByPrefix('search:buses:');
  return updated;
}

export async function saveVisualSeatLayout(input: {
  id?: string;
  name: string;
  totalDecks: number;
  rows: number;
  columns: number;
  schemaMetadata?: Record<string, unknown>;
  seats: Array<{
    seatNumber: string;
    deck: DeckType;
    row: number;
    column: number;
    seatType: SeatType;
    berthType: BerthType;
    genderRestriction?: GenderRestriction;
    objectType?: string;
    label?: string;
    priceMultiplier?: number;
    isWindow?: boolean;
  }>;
}) {
  if (!input.seats.length) {
    throw new BadRequestError('Seat layout must include at least one seat or element');
  }

  let targetName = input.name.trim();
  let version = 1;

  if (input.id) {
    const existing = await prisma.seatLayout.findUnique({
      where: { id: input.id },
      include: { buses: { include: { schedules: { include: { bookings: true } } } } },
    });
    if (!existing) throw new NotFoundError('Seat layout not found');

    const hasActiveBookings = existing.buses.some((b) =>
      b.schedules.some((s) => s.bookings.some((bk) => bk.status === BookingStatus.CONFIRMED))
    );
    if (hasActiveBookings) {
      // Version-lock layouts with sold bookings by creating next version instead of mutating sold seats
      version = existing.version + 1;
      targetName = `${existing.name.replace(/\s+v\d+$/, '')} v${version}`;
    } else {
      return prisma.$transaction(async (tx) => {
        await tx.seat.deleteMany({ where: { layoutId: existing.id } });
        return tx.seatLayout.update({
          where: { id: existing.id },
          data: {
            name: targetName,
            version: existing.version + 1,
            totalDecks: input.totalDecks,
            rows: input.rows,
            columns: input.columns,
            schemaMetadata: (input.schemaMetadata ?? {}) as Prisma.InputJsonValue,
            seats: {
              create: input.seats.map((s) => ({
                seatNumber: s.seatNumber,
                deck: s.deck,
                row: s.row,
                column: s.column,
                seatType: s.seatType,
                berthType: s.berthType,
                genderRestriction: s.genderRestriction ?? GenderRestriction.NONE,
                objectType: s.objectType ?? 'SEAT',
                label: s.label ?? null,
                priceMultiplier: s.priceMultiplier ?? 1.0,
                isWindow: s.isWindow ?? false,
              })),
            },
          },
          include: { seats: true },
        });
      });
    }
  }

  return prisma.seatLayout.create({
    data: {
      name: targetName,
      version,
      totalDecks: input.totalDecks,
      rows: input.rows,
      columns: input.columns,
      schemaMetadata: (input.schemaMetadata ?? {}) as Prisma.InputJsonValue,
      seats: {
        create: input.seats.map((s) => ({
          seatNumber: s.seatNumber,
          deck: s.deck,
          row: s.row,
          column: s.column,
          seatType: s.seatType,
          berthType: s.berthType,
          genderRestriction: s.genderRestriction ?? GenderRestriction.NONE,
          objectType: s.objectType ?? 'SEAT',
          label: s.label ?? null,
          priceMultiplier: s.priceMultiplier ?? 1.0,
          isWindow: s.isWindow ?? false,
        })),
      },
    },
    include: { seats: true },
  });
}

export async function updateRouteStops(
  routeId: string,
  input: {
    distanceKm?: number;
    durationMinutes?: number;
    isPopular?: boolean;
    isActive?: boolean;
    stops: Array<{
      stationId: string;
      stopOrder: number;
      offsetMinutes: number;
      landmark?: string;
    }>;
  }
) {
  const route = await prisma.busRoute.findUnique({ where: { id: routeId } });
  if (!route) throw new NotFoundError('Bus route not found');

  return prisma.$transaction(async (tx) => {
    await tx.routeStop.deleteMany({ where: { routeId } });
    if (input.stops.length > 0) {
      await tx.routeStop.createMany({
        data: input.stops.map((st) => ({
          routeId,
          stationId: st.stationId,
          stopOrder: st.stopOrder,
          offsetMinutes: st.offsetMinutes,
          landmark: st.landmark,
        })),
      });
    }
    return tx.busRoute.update({
      where: { id: routeId },
      data: {
        ...(input.distanceKm !== undefined ? { distanceKm: input.distanceKm } : {}),
        ...(input.durationMinutes !== undefined
          ? { durationMinutes: input.durationMinutes }
          : {}),
        ...(input.isPopular !== undefined ? { isPopular: input.isPopular } : {}),
        ...(input.isActive !== undefined ? { isActive: input.isActive } : {}),
      },
      include: {
        originCity: true,
        destinationCity: true,
        stops: { include: { station: true }, orderBy: { stopOrder: 'asc' } },
      },
    });
  });
}

export async function replaceScheduleBus(
  scheduleId: string,
  newBusId: string,
  reason: string,
  adminSub: string
) {
  const [schedule, newBus] = await Promise.all([
    prisma.busSchedule.findUnique({
      where: { id: scheduleId },
      include: {
        bookings: {
          where: { status: { in: [BookingStatus.CONFIRMED, BookingStatus.PARTIALLY_CANCELLED] } },
          select: { id: true, userId: true, pnr: true },
        },
        bookingSeats: {
          where: { status: BookingSeatStatus.CONFIRMED },
          include: { seat: true },
        },
      },
    }),
    prisma.bus.findUnique({
      where: { id: newBusId },
      include: { seatLayout: { include: { seats: { where: { objectType: 'SEAT' } } } } },
    }),
  ]);
  if (!schedule) throw new NotFoundError('Schedule not found');
  if (!newBus || !newBus.isActive) throw new NotFoundError('Replacement bus not found or inactive');

  const newSeats = newBus.seatLayout.seats;
  if (newSeats.length < schedule.bookingSeats.length) {
    throw new BadRequestError(
      `Replacement coach only has ${newSeats.length} seats for ${schedule.bookingSeats.length} already booked passengers`
    );
  }

  const newSeatByNumber = new Map(newSeats.map((s) => [s.seatNumber, s]));
  const usedNewSeatIds = new Set<string>();
  const mappings: Array<{ bookingSeatId: string; oldSeatNumber: string; newSeatId: string; newSeatNumber: string }> = [];

  for (const bs of schedule.bookingSeats) {
    const exactMatch = newSeatByNumber.get(bs.seat.seatNumber);
    let chosen = exactMatch && !usedNewSeatIds.has(exactMatch.id) ? exactMatch : undefined;
    if (!chosen) {
      chosen = newSeats.find((s) => !usedNewSeatIds.has(s.id));
    }
    if (!chosen) {
      throw new BadRequestError('Unable to map all seats onto the replacement bus');
    }
    usedNewSeatIds.add(chosen.id);
    mappings.push({
      bookingSeatId: bs.id,
      oldSeatNumber: bs.seat.seatNumber,
      newSeatId: chosen.id,
      newSeatNumber: chosen.seatNumber,
    });
  }

  await prisma.$transaction(async (tx) => {
    for (const m of mappings) {
      await tx.bookingSeat.update({
        where: { id: m.bookingSeatId },
        data: { seatId: m.newSeatId },
      });
    }
    await tx.busSchedule.update({
      where: { id: scheduleId },
      data: {
        busId: newBus.id,
        replacedFromBusId: schedule.busId,
      },
    });
    for (const b of schedule.bookings) {
      await tx.notification.create({
        data: {
          userId: b.userId,
          title: 'Bus Coach Updated',
          body: `Coach for PNR ${b.pnr} updated to ${newBus.name} (${newBus.busNumber}). Reason: ${reason}.`,
          type: 'BUS_REPLACEMENT',
          metadata: { bookingId: b.id, scheduleId, newBusNumber: newBus.busNumber },
        },
      });
    }
  });

  const adminId = await resolveAdminId(adminSub);
  if (adminId) {
    await logAdminAction(adminId, 'REPLACE_SCHEDULE_BUS', 'BusSchedule', scheduleId, {
      oldBusId: schedule.busId,
      newBusId: newBus.id,
      reason,
      mappedSeats: mappings.length,
    });
  }

  for (const b of schedule.bookings) {
    emitUserNotification(b.userId, {
      title: 'Bus Coach Updated',
      pnr: b.pnr,
      newBusNumber: newBus.busNumber,
    });
  }
  await redisCache.delByPrefix('search:buses:');
  return {
    scheduleId,
    newBusId: newBus.id,
    newBusNumber: newBus.busNumber,
    remappedCount: mappings.length,
    mappings,
  };
}

export async function updateBusPhotoManifest(
  busId: string,
  photos: Array<{
    category: 'FRONT' | 'SIDE' | 'REAR' | 'INTERIOR' | 'BERTH' | 'WASHROOM';
    url: string;
    isActual: boolean;
    caption?: string;
    verifiedAt?: string;
  }>
) {
  const existing = await prisma.bus.findUnique({ where: { id: busId } });
  if (!existing) throw new NotFoundError('Bus not found');
  const manifest = photos.map((p) => ({
    ...p,
    verifiedAt: p.verifiedAt ?? new Date().toISOString(),
  }));
  return prisma.bus.update({
    where: { id: busId },
    data: {
      photoManifest: manifest as never,
      images: manifest.map((m) => m.url) as never,
    },
  });
}

export async function listTripIncidents(operatorId?: string | null) {
  return prisma.tripIncident.findMany({
    where: operatorId ? { schedule: { bus: { operatorId } } } : {},
    include: {
      reportedBy: {
        select: { id: true, role: true, profile: { select: { fullName: true } } },
      },
      schedule: {
        select: {
          id: true,
          departureTime: true,
          bus: { select: { name: true, busNumber: true } },
          route: {
            select: {
              originCity: { select: { name: true } },
              destinationCity: { select: { name: true } },
            },
          },
        },
      },
    },
    orderBy: { createdAt: 'desc' },
  });
}

export async function resolveTripIncident(incidentId: string, status: IncidentStatus) {
  return prisma.tripIncident.update({
    where: { id: incidentId },
    data: {
      status,
      resolvedAt: status === IncidentStatus.RESOLVED ? new Date() : null,
    },
  });
}

export async function listLiveFleetTelemetry(operatorId?: string | null) {
  const schedules = await prisma.busSchedule.findMany({
    where: {
      isActive: true,
      ...(operatorId ? { bus: { operatorId } } : {}),
    },
    include: {
      bus: { include: { operator: true } },
      route: { include: { originCity: true, destinationCity: true } },
      gpsLocations: { orderBy: { recordedAt: 'desc' }, take: 1 },
      incidents: { where: { status: { not: IncidentStatus.RESOLVED } } },
    },
    orderBy: { departureTime: 'asc' },
    take: 40,
  });

  return schedules.map((s) => {
    const ping = s.gpsLocations[0] ?? null;
    const staleSeconds = ping
      ? Math.floor((Date.now() - ping.recordedAt.getTime()) / 1000)
      : null;
    return {
      scheduleId: s.id,
      status: s.status,
      departureTime: s.departureTime,
      busName: s.bus.name,
      busNumber: s.bus.busNumber,
      serviceNumber: s.bus.serviceNumber,
      operatorName: s.bus.operator.name,
      route: `${s.route.originCity.name} → ${s.route.destinationCity.name}`,
      latestPing: ping,
      staleSeconds,
      isStale: !ping || (staleSeconds ?? 999) > 180,
      openIncidentsCount: s.incidents.length,
    };
  });
}

function cleanOptionalText(val: unknown): string | null | undefined {
  if (val === undefined) return undefined;
  const s = String(val ?? '').trim();
  return s.length > 0 ? s : null;
}

const ADMIN_PANEL_ROLES: UserRole[] = [
  UserRole.SUPER_ADMIN,
  UserRole.ADMIN,
  UserRole.OPERATOR_ADMIN,
  UserRole.COUNTER_STAFF,
];

export async function listAdminRoleAccounts(operatorId?: string | null) {
  return prisma.user.findMany({
    where: {
      role: { in: ADMIN_PANEL_ROLES },
      deletedAt: null,
      ...(operatorId ? { operatorId } : {}),
    },
    select: {
      id: true,
      email: true,
      phone: true,
      role: true,
      operatorId: true,
      isActive: true,
      isVerified: true,
      createdAt: true,
      profile: { select: { fullName: true } },
      adminUser: { select: { id: true, department: true } },
      staffProfile: {
        select: {
          staffCode: true,
          designation: true,
          operator: { select: { id: true, name: true } },
        },
      },
    },
    orderBy: { createdAt: 'desc' },
  });
}

export async function createAdminRoleAccount(
  input: {
    fullName: string;
    email?: string;
    phone?: string;
    password: string;
    role: 'SUPER_ADMIN' | 'ADMIN' | 'OPERATOR_ADMIN' | 'COUNTER_STAFF';
    department?: string;
    operatorId?: string;
  },
  adminSub: string
) {
  const fullName = String(input.fullName ?? '').trim();
  if (fullName.length < 2) {
    throw new BadRequestError('Full name is required');
  }
  const cleanEmail = input.email?.trim().toLowerCase() || undefined;
  const cleanPhone = input.phone?.trim() || undefined;
  if (!cleanEmail && !cleanPhone) {
    throw new BadRequestError('Provide an email or mobile number for login');
  }
  if (!input.password || input.password.trim().length < 6) {
    throw new BadRequestError('Password must be at least 6 characters');
  }
  const targetRole = UserRole[input.role];
  if (!targetRole || !ADMIN_PANEL_ROLES.includes(targetRole)) {
    throw new BadRequestError('Invalid admin panel role');
  }

  if (cleanEmail) {
    const existingEmail = await prisma.user.findUnique({ where: { email: cleanEmail } });
    if (existingEmail && !existingEmail.deletedAt) {
      throw new ConflictError('An account with this email already exists');
    }
  }
  if (cleanPhone) {
    const existingPhone = await prisma.user.findUnique({ where: { phone: cleanPhone } });
    if (existingPhone && !existingPhone.deletedAt) {
      throw new ConflictError('An account with this phone number already exists');
    }
  }

  const department =
    input.department?.trim() ||
    (targetRole === UserRole.COUNTER_STAFF
      ? 'Counter Desk'
      : targetRole === UserRole.OPERATOR_ADMIN
        ? 'Fleet & Operator'
        : 'Operations');

  let resolvedOperatorId: string | null = input.operatorId?.trim() || null;
  if (
    !resolvedOperatorId &&
    (targetRole === UserRole.OPERATOR_ADMIN || targetRole === UserRole.COUNTER_STAFF)
  ) {
    const firstOp = await prisma.busOperator.findFirst({ select: { id: true } });
    resolvedOperatorId = firstOp?.id ?? null;
  }

  const passwordHash = await bcrypt.hash(input.password.trim(), 10);

  const created = await prisma.$transaction(async (tx) => {
    const user = await tx.user.create({
      data: {
        email: cleanEmail,
        phone: cleanPhone,
        passwordHash,
        role: targetRole,
        operatorId: resolvedOperatorId,
        isVerified: true,
        isActive: true,
        profile: { create: { fullName } },
        adminUser: { create: { department } },
        ...(resolvedOperatorId && targetRole === UserRole.COUNTER_STAFF
          ? {
              staffProfile: {
                create: {
                  operatorId: resolvedOperatorId,
                  staffCode: `CTR-${Date.now().toString().slice(-6)}`,
                  designation: 'COUNTER_STAFF',
                },
              },
            }
          : {}),
      },
      select: {
        id: true,
        email: true,
        phone: true,
        role: true,
        operatorId: true,
        isActive: true,
        isVerified: true,
        createdAt: true,
        profile: { select: { fullName: true } },
        adminUser: { select: { id: true, department: true } },
        staffProfile: {
          select: {
            staffCode: true,
            designation: true,
            operator: { select: { id: true, name: true } },
          },
        },
      },
    });
    return user;
  });

  const adminId = await resolveAdminId(adminSub);
  if (adminId) {
    await logAdminAction(adminId, 'CREATE_ADMIN_ROLE', 'User', created.id, {
      role: targetRole,
      department,
    });
  }
  await redisCache.delByPrefix('admin:sidebar_counts:');
  return created;
}

export async function updateAdminRoleAccount(
  userId: string,
  input: {
    role?: 'SUPER_ADMIN' | 'ADMIN' | 'OPERATOR_ADMIN' | 'COUNTER_STAFF';
    department?: string;
    operatorId?: string | null;
    isActive?: boolean;
    password?: string;
  },
  adminSub: string
) {
  const existing = await prisma.user.findFirst({
    where: { id: userId, deletedAt: null },
  });
  if (!existing) throw new NotFoundError('Role account not found');
  if (userId === adminSub && input.isActive === false) {
    throw new BadRequestError('Cannot deactivate your own active admin account');
  }

  let nextRole: UserRole | undefined;
  if (input.role) {
    const candidate = UserRole[input.role];
    if (!candidate || !ADMIN_PANEL_ROLES.includes(candidate)) {
      throw new BadRequestError('Invalid admin panel role');
    }
    nextRole = candidate;
  }

  const passwordHash =
    input.password && input.password.trim().length >= 6
      ? await bcrypt.hash(input.password.trim(), 10)
      : undefined;

  const updated = await prisma.$transaction(async (tx) => {
    await tx.user.update({
      where: { id: userId },
      data: {
        ...(nextRole ? { role: nextRole } : {}),
        ...(input.operatorId !== undefined ? { operatorId: input.operatorId || null } : {}),
        ...(input.isActive !== undefined ? { isActive: Boolean(input.isActive) } : {}),
        ...(passwordHash ? { passwordHash } : {}),
      },
    });

    if (input.department?.trim()) {
      await tx.adminUser.upsert({
        where: { userId },
        update: { department: input.department.trim() },
        create: { userId, department: input.department.trim() },
      });
    }

    return tx.user.findUniqueOrThrow({
      where: { id: userId },
      select: {
        id: true,
        email: true,
        phone: true,
        role: true,
        operatorId: true,
        isActive: true,
        isVerified: true,
        createdAt: true,
        profile: { select: { fullName: true } },
        adminUser: { select: { id: true, department: true } },
        staffProfile: {
          select: {
            staffCode: true,
            designation: true,
            operator: { select: { id: true, name: true } },
          },
        },
      },
    });
  });

  const adminId = await resolveAdminId(adminSub);
  if (adminId) {
    await logAdminAction(adminId, 'UPDATE_ADMIN_ROLE', 'User', userId, {
      role: updated.role,
      isActive: updated.isActive,
    });
  }
  await redisCache.delByPrefix('admin:sidebar_counts:');
  return updated;
}

export async function getSidebarCounts(operatorId?: string | null) {
  const cacheKey = `admin:sidebar_counts:${operatorId ?? 'all'}`;
  const cached = await redisCache.getJson<{
    bookings: number;
    offers: number;
    users: number;
    conductors: number;
    roles: number;
    reports: number;
  }>(cacheKey);
  if (cached) return cached;

  const [bookings, offers, users, conductors, roles, reports] = await Promise.all([
    prisma.booking.count(
      operatorId ? { where: { schedule: { bus: { operatorId } } } } : undefined
    ),
    prisma.coupon.count({
      where: operatorId ? { OR: [{ operatorId }, { operatorId: null }] } : undefined,
    }),
    prisma.user.count({ where: { deletedAt: null } }),
    prisma.user.count({ where: { deletedAt: null, role: UserRole.CONDUCTOR } }),
    prisma.user.count({
      where: {
        deletedAt: null,
        role: { in: ADMIN_PANEL_ROLES },
        ...(operatorId ? { operatorId } : {}),
      },
    }),
    prisma.busOperator.count(),
  ]);

  const counts = { bookings, offers, users, conductors, roles, reports };
  await redisCache.setJson(cacheKey, counts, 20);
  return counts;
}

export async function listAdminBuses(operatorId?: string | null) {
  const cacheKey = `admin:buses:${operatorId ?? 'all'}`;
  const cached = await redisCache.getJson<unknown[]>(cacheKey);
  if (cached) return cached;

  const data = await prisma.bus.findMany({
    where: { deletedAt: null, ...(operatorId ? { operatorId } : {}) },
    include: {
      operator: { select: { id: true, name: true, rating: true } },
      seatLayout: {
        select: { id: true, name: true, totalDecks: true, rows: true, columns: true },
      },
      amenities: true,
    },
    orderBy: { createdAt: 'desc' },
  });
  await redisCache.setJson(cacheKey, data, 20);
  return data;
}

export async function listAdminSchedules(operatorId?: string | null) {
  const cacheKey = `admin:schedules:${operatorId ?? 'all'}`;
  const cached = await redisCache.getJson<unknown[]>(cacheKey);
  if (cached) return cached;

  const data = await prisma.busSchedule.findMany({
    where: operatorId ? { bus: { operatorId } } : undefined,
    include: {
      bus: {
        select: {
          id: true,
          name: true,
          busNumber: true,
          serviceNumber: true,
          operator: { select: { id: true, name: true } },
        },
      },
      route: {
        include: {
          originCity: { select: { id: true, name: true } },
          destinationCity: { select: { id: true, name: true } },
        },
      },
      assignments: {
        where: { isActive: true },
        include: {
          conductor: {
            select: {
              id: true,
              phone: true,
              email: true,
              profile: { select: { fullName: true } },
              staffProfile: { select: { staffCode: true } },
            },
          },
          driver: {
            select: {
              id: true,
              phone: true,
              email: true,
              profile: { select: { fullName: true } },
              staffProfile: { select: { staffCode: true, licenseNumber: true } },
            },
          },
        },
      },
      seatBlocks: { where: { status: SeatBlockStatus.ACTIVE }, select: { id: true, seatId: true } },
    },
    orderBy: { departureTime: 'asc' },
  });
  await redisCache.setJson(cacheKey, data, 15);
  return data;
}

export async function getFleetBootstrap(operatorId?: string | null) {
  const [buses, schedules, layouts, operators] = await Promise.all([
    listAdminBuses(operatorId),
    listAdminSchedules(operatorId),
    prisma.seatLayout.findMany({
      select: {
        id: true,
        name: true,
        totalDecks: true,
        rows: true,
        columns: true,
        _count: { select: { seats: true } },
      },
      orderBy: { name: 'asc' },
    }),
    prisma.busOperator.findMany({
      where: { isActive: true, ...(operatorId ? { id: operatorId } : {}) },
      select: { id: true, name: true, rating: true, kycStatus: true },
      orderBy: { name: 'asc' },
    }),
  ]);

  const [routes, conductors, drivers, cities, stations] = await Promise.all([
    prisma.busRoute.findMany({
      include: {
        originCity: { select: { id: true, name: true } },
        destinationCity: { select: { id: true, name: true } },
        boardingPoints: { orderBy: { offsetMinutes: 'asc' } },
        droppingPoints: { orderBy: { offsetMinutes: 'asc' } },
        stops: { include: { station: true }, orderBy: { stopOrder: 'asc' } },
      },
      orderBy: { createdAt: 'desc' },
    }),
    listConductors(),
    listStaffByRole('DRIVER', operatorId),
    prisma.city.findMany({
      select: { id: true, name: true, state: true, code: true },
      orderBy: { name: 'asc' },
    }),
    prisma.busStation.findMany({
      select: { id: true, cityId: true, name: true, address: true, landmark: true },
      orderBy: { name: 'asc' },
    }),
  ]);

  return { buses, schedules, layouts, operators, routes, conductors, drivers, cities, stations };
}

export async function addBoardingPoint(
  routeId: string,
  input: {
    name: string;
    address: string;
    landmark?: string;
    offsetMinutes?: number;
    reportingMinutes?: number;
    stationId?: string;
  }
) {
  const route = await prisma.busRoute.findUnique({ where: { id: routeId } });
  if (!route) throw new NotFoundError('Bus route not found');
  const created = await prisma.boardingPoint.create({
    data: {
      routeId,
      stationId: input.stationId || null,
      name: String(input.name).trim(),
      address: String(input.address).trim(),
      landmark: cleanOptionalText(input.landmark) ?? null,
      offsetMinutes: Number(input.offsetMinutes ?? 0) || 0,
      reportingMinutes: Number(input.reportingMinutes ?? 15) || 15,
    },
  });
  await Promise.all([
    redisCache.delByPrefix('locations:'),
    redisCache.delByPrefix('search:'),
    redisCache.delByPrefix('schedule:'),
  ]);
  return created;
}

export async function deleteBoardingPoint(routeId: string, pointId: string) {
  await prisma.boardingPoint.deleteMany({ where: { id: pointId, routeId } });
  await Promise.all([
    redisCache.delByPrefix('locations:'),
    redisCache.delByPrefix('search:'),
    redisCache.delByPrefix('schedule:'),
  ]);
  return { id: pointId, deleted: true };
}

export async function addDroppingPoint(
  routeId: string,
  input: {
    name: string;
    address: string;
    landmark?: string;
    offsetMinutes?: number;
    stationId?: string;
  }
) {
  const route = await prisma.busRoute.findUnique({ where: { id: routeId } });
  if (!route) throw new NotFoundError('Bus route not found');
  const created = await prisma.droppingPoint.create({
    data: {
      routeId,
      stationId: input.stationId || null,
      name: String(input.name).trim(),
      address: String(input.address).trim(),
      landmark: cleanOptionalText(input.landmark) ?? null,
      offsetMinutes: Number(input.offsetMinutes ?? 0) || 0,
    },
  });
  await Promise.all([
    redisCache.delByPrefix('locations:'),
    redisCache.delByPrefix('search:'),
    redisCache.delByPrefix('schedule:'),
  ]);
  return created;
}

export async function deleteDroppingPoint(routeId: string, pointId: string) {
  await prisma.droppingPoint.deleteMany({ where: { id: pointId, routeId } });
  await Promise.all([
    redisCache.delByPrefix('locations:'),
    redisCache.delByPrefix('search:'),
    redisCache.delByPrefix('schedule:'),
  ]);
  return { id: pointId, deleted: true };
}

export async function invalidateFleetCaches(busId?: string) {
  await Promise.all([
    busId ? redisCache.del(`bus:details:${busId}`) : Promise.resolve(),
    redisCache.delByPrefix('bus:'),
    redisCache.delByPrefix('search:'),
    redisCache.delByPrefix('schedule:'),
    redisCache.delByPrefix('admin:buses:'),
    redisCache.delByPrefix('admin:schedules:'),
    redisCache.delByPrefix('admin:sidebar_counts:'),
  ]);
}

export async function createBusRecord(body: Record<string, unknown>, adminUserSub: string) {
  const amenitiesRaw = Array.isArray(body.amenities) ? body.amenities : [];
  const parsedRating = body.rating !== undefined ? Number(body.rating) : 4.5;
  const rating = Number.isFinite(parsedRating)
    ? Math.min(5, Math.max(1, Math.round(parsedRating * 10) / 10))
    : 4.5;

  const data = await prisma.bus.create({
    data: {
      operatorId: String(body.operatorId),
      seatLayoutId: String(body.seatLayoutId),
      name: String(body.name ?? '').trim(),
      busNumber: String(body.busNumber ?? '').trim().toUpperCase(),
      serviceNumber: cleanOptionalText(body.serviceNumber)?.toUpperCase() ?? null,
      busModel: cleanOptionalText(body.busModel) ?? null,
      description: cleanOptionalText(body.description) ?? null,
      category: (body.category ?? 'AC_SLEEPER') as never,
      axleType: String(body.axleType ?? 'SINGLE_AXLE'),
      totalSeats: Math.max(1, Number(body.totalSeats) || 30),
      isAc: body.isAc !== false,
      hasSleeper: body.hasSleeper !== false,
      hasSeater: Boolean(body.hasSeater),
      womenFriendly: body.womenFriendly !== false,
      womenAdjacencyRestricted: body.womenAdjacencyRestricted !== false,
      womenAllowCompanionBooking: body.womenAllowCompanionBooking !== false,
      womenPreferenceRequired: Boolean(body.womenPreferenceRequired),
      rating,
      cancellationPolicy: cleanOptionalText(body.cancellationPolicy) ?? null,
      passengerPolicy: cleanOptionalText(body.passengerPolicy) ?? null,
      luggagePolicy: cleanOptionalText(body.luggagePolicy) ?? null,
      gpsDeviceId: cleanOptionalText(body.gpsDeviceId) ?? null,
      isActive: body.isActive !== false,
      ...(amenitiesRaw.length > 0
        ? {
            amenities: {
              create: amenitiesRaw.map((a) => ({
                code: String((a as { code?: unknown }).code ?? '').trim().toUpperCase(),
                label: String((a as { label?: unknown }).label ?? '').trim(),
              })),
            },
          }
        : {}),
    },
    include: {
      operator: { select: { id: true, name: true, rating: true } },
      seatLayout: {
        select: { id: true, name: true, totalDecks: true, rows: true, columns: true },
      },
      amenities: true,
    },
  });

  const adminId = await resolveAdminId(adminUserSub);
  if (adminId) await logAdminAction(adminId, 'CREATE_BUS', 'Bus', data.id);
  await invalidateFleetCaches(data.id);
  return data;
}

export async function updateBusRecord(busId: string, body: Record<string, unknown>) {
  const amenitiesRaw = Array.isArray(body.amenities) ? body.amenities : null;
  const parsedRating = body.rating !== undefined ? Number(body.rating) : undefined;
  const rating =
    parsedRating !== undefined && Number.isFinite(parsedRating)
      ? Math.min(5, Math.max(1, Math.round(parsedRating * 10) / 10))
      : undefined;

  const data = await prisma.$transaction(async (tx) => {
    const updated = await tx.bus.update({
      where: { id: busId },
      data: {
        ...(body.operatorId !== undefined ? { operatorId: String(body.operatorId) } : {}),
        ...(body.seatLayoutId !== undefined ? { seatLayoutId: String(body.seatLayoutId) } : {}),
        ...(body.name !== undefined ? { name: String(body.name).trim() } : {}),
        ...(body.busNumber !== undefined
          ? { busNumber: String(body.busNumber).trim().toUpperCase() }
          : {}),
        ...(body.serviceNumber !== undefined
          ? {
              serviceNumber:
                cleanOptionalText(body.serviceNumber)?.toUpperCase() ?? null,
            }
          : {}),
        ...(body.busModel !== undefined
          ? { busModel: cleanOptionalText(body.busModel) ?? null }
          : {}),
        ...(body.description !== undefined
          ? { description: cleanOptionalText(body.description) ?? null }
          : {}),
        ...(body.category !== undefined ? { category: body.category as never } : {}),
        ...(body.axleType !== undefined ? { axleType: String(body.axleType) } : {}),
        ...(body.totalSeats !== undefined
          ? { totalSeats: Math.max(1, Number(body.totalSeats) || 30) }
          : {}),
        ...(body.isAc !== undefined ? { isAc: Boolean(body.isAc) } : {}),
        ...(body.hasSleeper !== undefined ? { hasSleeper: Boolean(body.hasSleeper) } : {}),
        ...(body.hasSeater !== undefined ? { hasSeater: Boolean(body.hasSeater) } : {}),
        ...(body.womenFriendly !== undefined
          ? { womenFriendly: Boolean(body.womenFriendly) }
          : {}),
        ...(body.womenAdjacencyRestricted !== undefined
          ? { womenAdjacencyRestricted: Boolean(body.womenAdjacencyRestricted) }
          : {}),
        ...(body.womenAllowCompanionBooking !== undefined
          ? { womenAllowCompanionBooking: Boolean(body.womenAllowCompanionBooking) }
          : {}),
        ...(body.womenPreferenceRequired !== undefined
          ? { womenPreferenceRequired: Boolean(body.womenPreferenceRequired) }
          : {}),
        ...(rating !== undefined ? { rating } : {}),
        ...(body.cancellationPolicy !== undefined
          ? { cancellationPolicy: cleanOptionalText(body.cancellationPolicy) ?? null }
          : {}),
        ...(body.passengerPolicy !== undefined
          ? { passengerPolicy: cleanOptionalText(body.passengerPolicy) ?? null }
          : {}),
        ...(body.luggagePolicy !== undefined
          ? { luggagePolicy: cleanOptionalText(body.luggagePolicy) ?? null }
          : {}),
        ...(body.gpsDeviceId !== undefined
          ? { gpsDeviceId: cleanOptionalText(body.gpsDeviceId) ?? null }
          : {}),
        ...(body.isActive !== undefined ? { isActive: Boolean(body.isActive) } : {}),
      },
    });

    if (amenitiesRaw !== null) {
      await tx.busAmenity.deleteMany({ where: { busId } });
      if (amenitiesRaw.length > 0) {
        await tx.busAmenity.createMany({
          data: amenitiesRaw.map((a) => ({
            busId,
            code: String((a as { code?: unknown }).code ?? '').trim().toUpperCase(),
            label: String((a as { label?: unknown }).label ?? '').trim(),
          })),
        });
      }
    }

    return tx.bus.findUniqueOrThrow({
      where: { id: updated.id },
      include: {
        operator: { select: { id: true, name: true, rating: true } },
        seatLayout: {
          select: { id: true, name: true, totalDecks: true, rows: true, columns: true },
        },
        amenities: true,
      },
    });
  });

  await invalidateFleetCaches(busId);
  return data;
}

export async function getWomenSafetyOverview(operatorId?: string | null) {
  const [buses, schedules, safetyBookings, auditLogs] = await Promise.all([
    prisma.bus.findMany({
      where: { deletedAt: null, ...(operatorId ? { operatorId } : {}) },
      select: {
        id: true,
        name: true,
        busNumber: true,
        serviceNumber: true,
        womenFriendly: true,
        womenAdjacencyRestricted: true,
        womenAllowCompanionBooking: true,
        womenPreferenceRequired: true,
        operator: { select: { id: true, name: true } },
        seatLayout: {
          select: {
            id: true,
            name: true,
            totalDecks: true,
            rows: true,
            columns: true,
            seats: {
              orderBy: [{ deck: 'asc' }, { row: 'asc' }, { column: 'asc' }],
              select: {
                id: true,
                seatNumber: true,
                deck: true,
                row: true,
                column: true,
                seatType: true,
                berthType: true,
                objectType: true,
                genderRestriction: true,
              },
            },
          },
        },
      },
      orderBy: { name: 'asc' },
    }),
    prisma.busSchedule.findMany({
      where: {
        isActive: true,
        ...(operatorId ? { bus: { operatorId } } : {}),
      },
      select: {
        id: true,
        busId: true,
        departureTime: true,
        arrivalTime: true,
        womenSafetyEnabled: true,
        womenAdjacencyRestricted: true,
        womenAllowCompanionBooking: true,
        womenPreferenceRequired: true,
        bus: {
          select: {
            id: true,
            name: true,
            busNumber: true,
            womenFriendly: true,
            womenAdjacencyRestricted: true,
            womenAllowCompanionBooking: true,
            womenPreferenceRequired: true,
          },
        },
        route: {
          select: {
            originCity: { select: { name: true } },
            destinationCity: { select: { name: true } },
          },
        },
      },
      orderBy: { departureTime: 'desc' },
      take: 40,
    }),
    prisma.booking.findMany({
      where: {
        ...(operatorId ? { schedule: { bus: { operatorId } } } : {}),
        OR: [
          { safetyPreference: { not: null } },
          { isCompanionBooking: true },
          { safetyOverrideReason: { not: null } },
          { passengers: { some: { gender: 'FEMALE' } } },
        ],
      },
      select: {
        id: true,
        pnr: true,
        bookingRef: true,
        status: true,
        safetyPreference: true,
        isCompanionBooking: true,
        safetyOverrideReason: true,
        createdAt: true,
        contactPhone: true,
        schedule: {
          select: {
            id: true,
            departureTime: true,
            bus: { select: { name: true, busNumber: true } },
            route: {
              select: {
                originCity: { select: { name: true } },
                destinationCity: { select: { name: true } },
              },
            },
          },
        },
        passengers: { select: { fullName: true, gender: true } },
        seats: {
          select: {
            seat: { select: { seatNumber: true } },
          },
        },
      },
      orderBy: { createdAt: 'desc' },
      take: 50,
    }),
    prisma.auditLog.findMany({
      where: {
        action: {
          in: [
            'UPDATE_BUS_WOMEN_SAFETY',
            'UPDATE_SCHEDULE_WOMEN_SAFETY',
            'ADMIN_WOMEN_SAFETY_OVERRIDE',
          ],
        },
      },
      include: {
        adminUser: {
          include: {
            user: {
              select: {
                email: true,
                profile: { select: { fullName: true } },
              },
            },
          },
        },
      },
      orderBy: { createdAt: 'desc' },
      take: 50,
    }),
  ]);

  return { buses, schedules, safetyBookings, auditLogs };
}

export async function updateBusWomenSafety(
  busId: string,
  body: {
    womenFriendly?: boolean;
    womenAdjacencyRestricted?: boolean;
    womenAllowCompanionBooking?: boolean;
    womenPreferenceRequired?: boolean;
    womenReservedSeatIds?: string[];
  },
  adminSub: string
) {
  const existing = await prisma.bus.findFirst({
    where: { id: busId, deletedAt: null },
    select: { id: true, seatLayoutId: true },
  });
  if (!existing) throw new NotFoundError('Bus not found');

  const updated = await prisma.$transaction(async (tx) => {
    const bus = await tx.bus.update({
      where: { id: busId },
      data: {
        ...(body.womenFriendly !== undefined
          ? { womenFriendly: Boolean(body.womenFriendly) }
          : {}),
        ...(body.womenAdjacencyRestricted !== undefined
          ? { womenAdjacencyRestricted: Boolean(body.womenAdjacencyRestricted) }
          : {}),
        ...(body.womenAllowCompanionBooking !== undefined
          ? { womenAllowCompanionBooking: Boolean(body.womenAllowCompanionBooking) }
          : {}),
        ...(body.womenPreferenceRequired !== undefined
          ? { womenPreferenceRequired: Boolean(body.womenPreferenceRequired) }
          : {}),
      },
    });

    if (Array.isArray(body.womenReservedSeatIds)) {
      const reservedSet = new Set(body.womenReservedSeatIds.map(String));
      await tx.seat.updateMany({
        where: { layoutId: existing.seatLayoutId, objectType: 'SEAT' },
        data: { genderRestriction: GenderRestriction.NONE },
      });
      if (reservedSet.size > 0) {
        await tx.seat.updateMany({
          where: {
            layoutId: existing.seatLayoutId,
            objectType: 'SEAT',
            id: { in: Array.from(reservedSet) },
          },
          data: { genderRestriction: GenderRestriction.FEMALE_ONLY },
        });
      }
    }

    return tx.bus.findUniqueOrThrow({
      where: { id: bus.id },
      include: {
        seatLayout: {
          include: {
            seats: { orderBy: [{ deck: 'asc' }, { row: 'asc' }, { column: 'asc' }] },
          },
        },
      },
    });
  });

  const adminId = await resolveAdminId(adminSub);
  if (adminId) {
    await logAdminAction(adminId, 'UPDATE_BUS_WOMEN_SAFETY', 'Bus', busId, {
      womenFriendly: updated.womenFriendly,
      womenAdjacencyRestricted: updated.womenAdjacencyRestricted,
      womenAllowCompanionBooking: updated.womenAllowCompanionBooking,
      womenPreferenceRequired: updated.womenPreferenceRequired,
      womenReservedCount: Array.isArray(body.womenReservedSeatIds)
        ? body.womenReservedSeatIds.length
        : undefined,
    });
  }

  await invalidateFleetCaches(busId);
  return updated;
}

export async function updateScheduleWomenSafety(
  scheduleId: string,
  body: {
    womenSafetyEnabled?: boolean | null;
    womenAdjacencyRestricted?: boolean | null;
    womenAllowCompanionBooking?: boolean | null;
    womenPreferenceRequired?: boolean | null;
  },
  adminSub: string
) {
  const existing = await prisma.busSchedule.findUnique({ where: { id: scheduleId } });
  if (!existing) throw new NotFoundError('Bus schedule not found');

  const toTriState = (v: unknown): boolean | null | undefined => {
    if (v === undefined) return undefined;
    if (v === null) return null;
    return Boolean(v);
  };

  const updated = await prisma.busSchedule.update({
    where: { id: scheduleId },
    data: {
      ...(body.womenSafetyEnabled !== undefined
        ? { womenSafetyEnabled: toTriState(body.womenSafetyEnabled) }
        : {}),
      ...(body.womenAdjacencyRestricted !== undefined
        ? { womenAdjacencyRestricted: toTriState(body.womenAdjacencyRestricted) }
        : {}),
      ...(body.womenAllowCompanionBooking !== undefined
        ? { womenAllowCompanionBooking: toTriState(body.womenAllowCompanionBooking) }
        : {}),
      ...(body.womenPreferenceRequired !== undefined
        ? { womenPreferenceRequired: toTriState(body.womenPreferenceRequired) }
        : {}),
    },
  });

  const adminId = await resolveAdminId(adminSub);
  if (adminId) {
    await logAdminAction(adminId, 'UPDATE_SCHEDULE_WOMEN_SAFETY', 'BusSchedule', scheduleId, {
      womenSafetyEnabled: updated.womenSafetyEnabled,
      womenAdjacencyRestricted: updated.womenAdjacencyRestricted,
      womenAllowCompanionBooking: updated.womenAllowCompanionBooking,
      womenPreferenceRequired: updated.womenPreferenceRequired,
    });
  }

  await invalidateFleetCaches(updated.busId);
  return updated;
}

export async function applyWomenSafetyOverride(
  scheduleId: string,
  body: {
    actionType:
      | 'APPROVE_BOOKING_OVERRIDE'
      | 'MARK_SEAT_WOMEN_RESERVED'
      | 'CLEAR_SEAT_WOMEN_RESERVED'
      | 'RELEASE_SEAT_BLOCKS';
    seatId?: string;
    bookingId?: string;
    reason: string;
  },
  adminSub: string
) {
  const reason = String(body.reason ?? '').trim();
  if (reason.length < 5) {
    throw new BadRequestError(
      'Authorized safety override requires a detailed reason (minimum 5 characters)',
      'OVERRIDE_REASON_REQUIRED'
    );
  }

  const schedule = await prisma.busSchedule.findUnique({
    where: { id: scheduleId },
    include: { bus: true },
  });
  if (!schedule) throw new NotFoundError('Bus schedule not found');

  let affectedEntityId = scheduleId;
  if (body.actionType === 'APPROVE_BOOKING_OVERRIDE') {
    if (!body.bookingId) {
      throw new BadRequestError('bookingId is required for APPROVE_BOOKING_OVERRIDE');
    }
    const updatedBooking = await prisma.booking.update({
      where: { id: body.bookingId },
      data: { safetyOverrideReason: reason },
    });
    affectedEntityId = updatedBooking.id;
  } else if (
    body.actionType === 'MARK_SEAT_WOMEN_RESERVED' ||
    body.actionType === 'CLEAR_SEAT_WOMEN_RESERVED'
  ) {
    if (!body.seatId) {
      throw new BadRequestError('seatId is required for seat reservation restriction override');
    }
    const updatedSeat = await prisma.seat.update({
      where: { id: body.seatId },
      data: {
        genderRestriction:
          body.actionType === 'MARK_SEAT_WOMEN_RESERVED'
            ? GenderRestriction.FEMALE_ONLY
            : GenderRestriction.NONE,
      },
    });
    affectedEntityId = updatedSeat.id;
  } else if (body.actionType === 'RELEASE_SEAT_BLOCKS') {
    if (!body.seatId) {
      throw new BadRequestError('seatId is required for RELEASE_SEAT_BLOCKS');
    }
    await prisma.seatBlock.updateMany({
      where: { scheduleId, seatId: body.seatId, status: SeatBlockStatus.ACTIVE },
      data: { status: SeatBlockStatus.RELEASED, releasedAt: new Date() },
    });
    emitSeatEvent('seat:released', scheduleId, [body.seatId], {
      reason: 'WOMEN_SAFETY_OVERRIDE',
    });
    affectedEntityId = body.seatId;
  }

  const adminId = await resolveAdminId(adminSub);
  if (adminId) {
    await logAdminAction(adminId, 'ADMIN_WOMEN_SAFETY_OVERRIDE', 'BusSchedule', scheduleId, {
      actionType: body.actionType,
      seatId: body.seatId ?? null,
      bookingId: body.bookingId ?? null,
      affectedEntityId,
      reason,
    });
  }

  await invalidateFleetCaches(schedule.busId);
  return {
    scheduleId,
    actionType: body.actionType,
    affectedEntityId,
    reason,
    logged: Boolean(adminId),
  };
}
