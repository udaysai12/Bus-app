import { BookingStatus } from '@prisma/client';
import { env } from '../../config/env';
import { prisma } from '../../config/prisma';
import { BadRequestError, ForbiddenError, NotFoundError } from '../../utils/apiResponse';

export function maskPhoneNumber(phone?: string | null): string {
  const clean = (phone ?? '').trim();
  if (!clean) return 'Dispatch Helpline';
  if (clean.length <= 4) return '****';
  return `${clean.slice(0, 3)}••••${clean.slice(-4)}`;
}

async function sendSmsMessage(to: string, body: string): Promise<{ provider: string; status: string }> {
  if (env.TWILIO_ACCOUNT_SID && env.TWILIO_AUTH_TOKEN && env.TWILIO_FROM_PHONE) {
    try {
      const auth = Buffer.from(
        `${env.TWILIO_ACCOUNT_SID}:${env.TWILIO_AUTH_TOKEN}`,
        'utf8'
      ).toString('base64');
      const res = await fetch(
        `https://api.twilio.com/2010-04-01/Accounts/${env.TWILIO_ACCOUNT_SID}/Messages.json`,
        {
          method: 'POST',
          headers: {
            Authorization: `Basic ${auth}`,
            'Content-Type': 'application/x-www-form-urlencoded',
          },
          body: new URLSearchParams({
            To: to,
            From: env.TWILIO_FROM_PHONE,
            Body: body,
          }).toString(),
        }
      );
      return { provider: 'TWILIO', status: res.ok ? 'SENT' : 'FAILED' };
    } catch {
      return { provider: 'TWILIO', status: 'FAILED' };
    }
  }
  return { provider: 'MOCK', status: 'SENT' };
}

async function sendWhatsAppMessage(
  to: string,
  body: string
): Promise<{ provider: string; status: string }> {
  if (env.WHATSAPP_TOKEN && env.WHATSAPP_PHONE_NUMBER_ID) {
    try {
      const digits = to.replace(/\D/g, '');
      const res = await fetch(
        `https://graph.facebook.com/v19.0/${env.WHATSAPP_PHONE_NUMBER_ID}/messages`,
        {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${env.WHATSAPP_TOKEN}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            messaging_product: 'whatsapp',
            to: digits,
            type: 'text',
            text: { body },
          }),
        }
      );
      return { provider: 'META_WHATSAPP', status: res.ok ? 'SENT' : 'FAILED' };
    } catch {
      return { provider: 'META_WHATSAPP', status: 'FAILED' };
    }
  }
  return { provider: 'MOCK', status: 'SENT' };
}

export async function dispatchTicketDelivery(input: {
  bookingId: string;
  userId: string;
  phone: string;
  pnr: string;
  routeLabel: string;
  departureIso: string;
  channels?: Array<'SMS' | 'WHATSAPP'>;
}) {
  const channels = input.channels && input.channels.length > 0 ? input.channels : ['SMS', 'WHATSAPP'];
  const message = `LSD Travels E-Ticket Confirmed! PNR: ${input.pnr} | Route: ${input.routeLabel} | Departure: ${input.departureIso.slice(0, 16).replace('T', ' ')}. Show your Ticket QR at boarding.`;

  const logs = [];
  for (const ch of channels) {
    const result =
      ch === 'WHATSAPP'
        ? await sendWhatsAppMessage(input.phone, message)
        : await sendSmsMessage(input.phone, message);
    const log = await prisma.communicationLog.create({
      data: {
        bookingId: input.bookingId,
        userId: input.userId,
        channel: ch,
        recipient: input.phone,
        message,
        provider: result.provider,
        status: result.status,
        metadata: { pnr: input.pnr },
      },
    });
    logs.push(log);
  }
  return logs;
}

export async function getMaskedCrewForBooking(bookingId: string, requesterUserId: string) {
  const booking = await prisma.booking.findUnique({
    where: { id: bookingId },
    include: {
      schedule: {
        include: {
          bus: { include: { operator: { select: { name: true, contactPhone: true } } } },
          assignments: {
            where: { isActive: true },
            include: {
              conductor: { include: { profile: { select: { fullName: true } } } },
              driver: { include: { profile: { select: { fullName: true } } } },
            },
          },
        },
      },
    },
  });
  if (!booking) throw new NotFoundError('Booking not found');
  if (booking.userId !== requesterUserId) {
    throw new ForbiddenError('Not authorized for this booking');
  }

  const hoursToDep = (booking.schedule.departureTime.getTime() - Date.now()) / 3_600_000;
  const nearDeparture =
    hoursToDep <= 6 || booking.schedule.status === 'BOARDING' || booking.schedule.status === 'IN_TRANSIT';
  const isCompleted = booking.schedule.status === 'COMPLETED' || booking.status === BookingStatus.CANCELLED;

  const assignment = booking.schedule.assignments[0];
  const operatorHelpline = booking.schedule.bus.operator.contactPhone ?? '+911800102573';

  const toCrewCard = (
    role: 'CONDUCTOR' | 'DRIVER',
    person?: { id: string; phone: string | null; profile: { fullName: string } | null } | null
  ) => {
    if (!person) return null;
    const rawName = person.profile?.fullName?.trim() || role;
    const shortName = rawName.split(' ')[0];
    return {
      role,
      displayName: `${shortName} (${role === 'CONDUCTOR' ? 'Conductor' : 'Driver'})`,
      maskedPhone: nearDeparture && !isCompleted ? maskPhoneNumber(person.phone ?? operatorHelpline) : null,
      dispatchPhone: operatorHelpline,
      canMaskedCall: nearDeparture && !isCompleted,
      canInAppChat: role === 'CONDUCTOR' && !isCompleted,
      availableReason: !nearDeparture
        ? 'Crew contact unlocks 6 hours before departure'
        : isCompleted
          ? 'Trip ended — contact customer support for assistance'
          : 'Ready for trip-scoped masked call or chat',
    };
  };

  return {
    bookingId: booking.id,
    scheduleId: booking.scheduleId,
    nearDeparture,
    conductor: toCrewCard('CONDUCTOR', assignment?.conductor),
    driver: toCrewCard('DRIVER', assignment?.driver),
    operatorDispatchPhone: operatorHelpline,
  };
}

export async function initiateMaskedCall(input: {
  bookingId: string;
  callerUserId: string;
  targetRole: 'CONDUCTOR' | 'DRIVER';
}) {
  const crew = await getMaskedCrewForBooking(input.bookingId, input.callerUserId);
  const target = input.targetRole === 'DRIVER' ? crew.driver : crew.conductor;
  if (!target) {
    throw new BadRequestError(`${input.targetRole} is not yet assigned to this trip`);
  }
  if (!target.canMaskedCall) {
    throw new BadRequestError(target.availableReason);
  }

  const log = await prisma.communicationLog.create({
    data: {
      bookingId: input.bookingId,
      userId: input.callerUserId,
      channel: 'MASKED_CALL',
      recipient: target.maskedPhone ?? crew.operatorDispatchPhone,
      message: `Masked call bridge initiated with ${target.displayName}`,
      provider: env.TWILIO_ACCOUNT_SID ? 'TWILIO' : 'MOCK',
      status: 'SENT',
      metadata: { targetRole: input.targetRole, scheduleId: crew.scheduleId },
    },
  });

  return {
    callId: log.id,
    targetName: target.displayName,
    maskedRecipient: target.maskedPhone ?? crew.operatorDispatchPhone,
    bridgeNumber: crew.operatorDispatchPhone,
    mode: env.TWILIO_ACCOUNT_SID ? 'TWILIO_PROXY' : 'DISPATCH_BRIDGE',
    notice: 'Personal phone numbers remain hidden for passenger and crew privacy.',
  };
}
