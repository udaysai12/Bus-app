import { NextFunction, Request, Response } from 'express';
import { prisma } from '../../config/prisma';
import { ForbiddenError, NotFoundError, sendSuccess } from '../../utils/apiResponse';
import {
  dispatchTicketDelivery,
  getMaskedCrewForBooking,
  initiateMaskedCall,
} from '../notifications/messaging.service';
import * as bookingsService from './bookings.service';

export async function create(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const idempotencyKey =
      (req.headers['idempotency-key'] as string | undefined) ?? req.body.idempotencyKey;
    const data = await bookingsService.createBooking(req.user!.sub, {
      ...req.body,
      idempotencyKey,
    });
    sendSuccess(res, data, 'Booking initialized', 201);
  } catch (err) {
    next(err);
  }
}

export async function list(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const tab = req.query.tab ? String(req.query.tab) : undefined;
    const data = await bookingsService.listUserBookings(req.user!.sub, tab);
    sendSuccess(res, data, 'Bookings retrieved');
  } catch (err) {
    next(err);
  }
}

export async function details(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const data = await bookingsService.getBookingDetails(
      String(req.params.bookingId),
      req.user!.sub
    );
    sendSuccess(res, data, 'Booking details retrieved');
  } catch (err) {
    next(err);
  }
}

export async function ticket(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const data = await bookingsService.getOrGenerateTicket(
      String(req.params.bookingId),
      req.user!.sub
    );
    sendSuccess(res, data, 'Ticket generated');
  } catch (err) {
    next(err);
  }
}

export async function createRoundTrip(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const data = await bookingsService.createRoundTripBookings(req.user!.sub, req.body);
    sendSuccess(res, data, 'Round-trip booking initialized', 201);
  } catch (err) {
    next(err);
  }
}

export async function reschedule(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const data = await bookingsService.rescheduleBooking(
      String(req.params.bookingId),
      req.user!.sub,
      req.body
    );
    sendSuccess(res, data, 'Booking rescheduled');
  } catch (err) {
    next(err);
  }
}

export async function shareJourney(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const data = await bookingsService.createJourneyShare(
      String(req.params.bookingId),
      req.user!.sub
    );
    sendSuccess(res, data, 'Journey share link created', 201);
  } catch (err) {
    next(err);
  }
}

export async function createLuggage(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const data = await bookingsService.createLuggageTag(
      String(req.params.bookingId),
      req.user!.sub,
      req.body.description
    );
    sendSuccess(res, data, 'Luggage tag generated', 201);
  } catch (err) {
    next(err);
  }
}

export async function listLuggage(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const data = await bookingsService.listBookingLuggageTags(
      String(req.params.bookingId),
      req.user!.sub
    );
    sendSuccess(res, data, 'Luggage tags retrieved');
  } catch (err) {
    next(err);
  }
}

export async function getCrew(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const data = await getMaskedCrewForBooking(String(req.params.bookingId), req.user!.sub);
    sendSuccess(res, data, 'Trip crew card retrieved');
  } catch (err) {
    next(err);
  }
}

export async function maskedCall(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const role = String(req.body.targetRole ?? 'CONDUCTOR').toUpperCase() === 'DRIVER'
      ? 'DRIVER'
      : 'CONDUCTOR';
    const data = await initiateMaskedCall({
      bookingId: String(req.params.bookingId),
      callerUserId: req.user!.sub,
      targetRole: role,
    });
    sendSuccess(res, data, 'Masked call bridge created', 201);
  } catch (err) {
    next(err);
  }
}

export async function resendTicket(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const booking = await prisma.booking.findUnique({
      where: { id: String(req.params.bookingId) },
      include: {
        schedule: {
          include: { route: { include: { originCity: true, destinationCity: true } } },
        },
      },
    });
    if (!booking) throw new NotFoundError('Booking not found');
    if (booking.userId !== req.user!.sub) throw new ForbiddenError('Not authorized');
    const channels = Array.isArray(req.body.channels)
      ? req.body.channels.map((c: unknown) => (String(c).toUpperCase() === 'WHATSAPP' ? 'WHATSAPP' : 'SMS'))
      : undefined;
    const logs = await dispatchTicketDelivery({
      bookingId: booking.id,
      userId: booking.userId,
      phone: booking.contactPhone,
      pnr: booking.pnr,
      routeLabel: `${booking.schedule.route.originCity.name} -> ${booking.schedule.route.destinationCity.name}`,
      departureIso: booking.schedule.departureTime.toISOString(),
      channels,
    });
    sendSuccess(res, logs, 'Ticket re-sent via SMS/WhatsApp', 201);
  } catch (err) {
    next(err);
  }
}
