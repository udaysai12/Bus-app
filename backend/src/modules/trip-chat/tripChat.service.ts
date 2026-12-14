import { UserRole } from '@prisma/client';
import { prisma } from '../../config/prisma';
import { ForbiddenError, NotFoundError } from '../../utils/apiResponse';
import { emitTripChatMessage, emitUserNotification } from '../../realtime/socket';

async function authorizeBookingChat(userId: string, role: UserRole, bookingId: string) {
  const booking = await prisma.booking.findUnique({
    where: { id: bookingId },
    include: {
      user: { select: { id: true, profile: { select: { fullName: true } } } },
      schedule: {
        include: {
          bus: true,
          route: { include: { originCity: true, destinationCity: true } },
          assignments: {
            where: { isActive: true },
            include: {
              conductor: {
                select: {
                  id: true,
                  phone: true,
                  profile: { select: { fullName: true } },
                },
              },
            },
          },
        },
      },
    },
  });

  if (!booking) throw new NotFoundError('Booking not found');

  const isPassenger = booking.userId === userId;
  const isAssignedConductor =
    role === UserRole.CONDUCTOR &&
    booking.schedule.assignments.some((a) => a.conductorId === userId);
  const isAdmin = role === UserRole.ADMIN || role === UserRole.SUPER_ADMIN;

  if (!isPassenger && !isAssignedConductor && !isAdmin) {
    throw new ForbiddenError('You are not authorized for this trip conversation');
  }

  return booking;
}

export async function listBookingChatMessages(userId: string, role: UserRole, bookingId: string) {
  const booking = await authorizeBookingChat(userId, role, bookingId);
  const messages = await prisma.tripChatMessage.findMany({
    where: { bookingId },
    include: {
      sender: { select: { id: true, role: true, profile: { select: { fullName: true } } } },
    },
    orderBy: { createdAt: 'asc' },
  });

  const assignedConductor = booking.schedule.assignments[0]?.conductor;
  return {
    booking: {
      id: booking.id,
      pnr: booking.pnr,
      scheduleId: booking.scheduleId,
      routeLabel: `${booking.schedule.route.originCity.name} → ${booking.schedule.route.destinationCity.name}`,
      busNumber: booking.schedule.bus.busNumber,
      passengerName: booking.user.profile?.fullName ?? 'Passenger',
      passengerPhone: booking.contactPhone,
      conductorName: assignedConductor?.profile?.fullName ?? 'Bus Conductor',
    },
    messages: messages.map((m) => ({
      id: m.id,
      bookingId: m.bookingId,
      scheduleId: m.scheduleId,
      senderUserId: m.senderUserId,
      senderRole: m.senderRole,
      senderName: m.sender.profile?.fullName ?? (m.senderRole === 'CONDUCTOR' ? 'Conductor' : 'Passenger'),
      message: m.message,
      createdAt: m.createdAt,
    })),
  };
}

export async function sendBookingChatMessage(
  userId: string,
  role: UserRole,
  bookingId: string,
  rawMessage: string
) {
  const text = rawMessage.trim();
  const booking = await authorizeBookingChat(userId, role, bookingId);

  const created = await prisma.tripChatMessage.create({
    data: {
      bookingId: booking.id,
      scheduleId: booking.scheduleId,
      senderUserId: userId,
      senderRole: role,
      message: text,
    },
    include: {
      sender: { select: { id: true, role: true, profile: { select: { fullName: true } } } },
    },
  });

  const recipientIds: string[] = [];
  if (role === UserRole.CONDUCTOR || role === UserRole.ADMIN || role === UserRole.SUPER_ADMIN) {
    recipientIds.push(booking.userId);
  } else {
    for (const a of booking.schedule.assignments) {
      if (a.conductorId) {
        recipientIds.push(a.conductorId);
      }
    }
  }

  const payload = {
    id: created.id,
    bookingId: created.bookingId,
    scheduleId: created.scheduleId,
    senderUserId: created.senderUserId,
    senderRole: created.senderRole,
    senderName:
      created.sender.profile?.fullName ??
      (created.senderRole === UserRole.CONDUCTOR ? 'Conductor' : 'Passenger'),
    message: created.message,
    createdAt: created.createdAt,
  };

  emitTripChatMessage(booking.id, recipientIds, payload);
  for (const rid of recipientIds) {
    emitUserNotification(rid, {
      title: `Message regarding PNR ${booking.pnr}`,
      body: text,
      type: 'CHAT',
      bookingId: booking.id,
    });
  }

  return payload;
}
