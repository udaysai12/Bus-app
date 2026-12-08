import { NextFunction, Request, Response } from 'express';
import { sendSuccess } from '../../utils/apiResponse';
import * as passengersService from './passengers.service';

export async function list(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const data = await passengersService.listPassengers(req.user!.sub);
    sendSuccess(res, data, 'Saved passengers retrieved');
  } catch (err) {
    next(err);
  }
}

export async function create(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const data = await passengersService.createPassenger(req.user!.sub, req.body);
    sendSuccess(res, data, 'Passenger saved', 201);
  } catch (err) {
    next(err);
  }
}

export async function update(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const data = await passengersService.updatePassenger(
      req.user!.sub,
      String(req.params.passengerId),
      req.body
    );
    sendSuccess(res, data, 'Passenger updated');
  } catch (err) {
    next(err);
  }
}

export async function remove(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const data = await passengersService.deletePassenger(
      req.user!.sub,
      String(req.params.passengerId)
    );
    sendSuccess(res, data, 'Passenger removed');
  } catch (err) {
    next(err);
  }
}
