import { NextFunction, Request, Response } from 'express';
import { sendSuccess } from '../../utils/apiResponse';
import { getBusReliabilityScore } from '../finance/operationsErp.service';
import * as searchService from './search.service';

export async function search(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const result = await searchService.searchBuses(req.query as Record<string, unknown>);
    sendSuccess(res, result.items, 'Buses retrieved', 200, result.meta);
  } catch (err) {
    next(err);
  }
}

export async function busDetails(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const data = await searchService.getBusDetails(String(req.params.busId));
    sendSuccess(res, data, 'Bus details retrieved');
  } catch (err) {
    next(err);
  }
}

export async function scheduleDetails(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const data = await searchService.getScheduleDetails(String(req.params.scheduleId));
    sendSuccess(res, data, 'Schedule details retrieved');
  } catch (err) {
    next(err);
  }
}

export async function liveTracking(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const data = await searchService.getLiveTracking(String(req.params.scheduleId));
    sendSuccess(res, data, 'Live tracking status retrieved');
  } catch (err) {
    next(err);
  }
}

export async function roundTripOptions(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const data = await searchService.searchRoundTripOptions(
      req.query as Record<string, unknown>
    );
    sendSuccess(res, data, 'Round-trip & smart return options retrieved');
  } catch (err) {
    next(err);
  }
}

export async function busReliability(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const data = await getBusReliabilityScore(String(req.params.busId));
    sendSuccess(res, data, 'Service reliability score retrieved');
  } catch (err) {
    next(err);
  }
}
