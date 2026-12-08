import { BookingStatus, PaymentStatus, Prisma } from '@prisma/client';
import { prisma } from '../../config/prisma';
import { NotFoundError } from '../../utils/apiResponse';
import { emitUserNotification } from '../../realtime/socket';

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
    select: { id: true },
  });
  if (users.length === 0) return { sentCount: 0 };

  await prisma.notification.createMany({
    data: users.map((u) => ({
      userId: u.id,
      title,
      body,
      type,
    })),
  });

  for (const u of users) {
    emitUserNotification(u.id, { title, body, type });
  }
  return { sentCount: users.length };
}

export async function updateSupportTicketStatus(
  ticketId: string,
  status: 'OPEN' | 'IN_PROGRESS' | 'RESOLVED' | 'CLOSED'
) {
  const existing = await prisma.supportTicket.findUnique({ where: { id: ticketId } });
  if (!existing) throw new NotFoundError('Support ticket not found');
  return prisma.supportTicket.update({ where: { id: ticketId }, data: { status } });
}
