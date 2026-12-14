import { NextFunction, Request, Response } from 'express';
import { sendSuccess } from '../../utils/apiResponse';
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
