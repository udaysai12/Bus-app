import { NextFunction, Request, Response } from 'express';
import { sendSuccess } from '../../utils/apiResponse';
import * as seatService from './seatReservations.service';

export async function getSeats(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const fromStopOrder = req.query.fromStopOrder ? Number(req.query.fromStopOrder) : undefined;
    const toStopOrder = req.query.toStopOrder ? Number(req.query.toStopOrder) : undefined;
    const passengerGender =
      typeof req.query.passengerGender === 'string' ? req.query.passengerGender : undefined;
    const safetyPreference =
      typeof req.query.safetyPreference === 'string' ? req.query.safetyPreference : undefined;
    const isCompanionBooking = req.query.isCompanionBooking === 'true';
    const data = await seatService.getScheduleSeats(
      String(req.params.scheduleId),
      req.user?.sub,
      fromStopOrder,
      toStopOrder,
      {
        passengerGender: passengerGender as any,
        safetyPreference: safetyPreference as any,
        isCompanionBooking,
      }
    );
    sendSuccess(res, data, 'Seat layout retrieved');
  } catch (err) {
    next(err);
  }
}

export async function reserve(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const idempotencyKey =
      (req.headers['idempotency-key'] as string | undefined) ?? req.body.idempotencyKey;
    const data = await seatService.reserveSeats(
      String(req.params.scheduleId),
      req.user!.sub,
      req.body.seatIds,
      idempotencyKey,
      req.body.fromStopOrder,
      req.body.toStopOrder,
      {
        passengerGender: req.body.passengerGender,
        passengerGenders: req.body.passengerGenders,
        safetyPreference: req.body.safetyPreference,
        isCompanionBooking: req.body.isCompanionBooking,
      }
    );
    sendSuccess(res, data, 'Seats temporarily reserved', 201);
  } catch (err) {
    next(err);
  }
}

export async function getOne(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const data = await seatService.getReservation(
      String(req.params.reservationId),
      req.user!.sub
    );
    sendSuccess(res, data, 'Reservation retrieved');
  } catch (err) {
    next(err);
  }
}

export async function remove(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const data = await seatService.releaseReservation(
      String(req.params.reservationId),
      req.user!.sub
    );
    sendSuccess(res, data, 'Reservation released');
  } catch (err) {
    next(err);
  }
}
