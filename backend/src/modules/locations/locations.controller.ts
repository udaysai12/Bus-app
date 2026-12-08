import { NextFunction, Request, Response } from 'express';
import { sendSuccess } from '../../utils/apiResponse';
import * as locationsService from './locations.service';

export async function search(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const q = String(req.query.q ?? '');
    const data = await locationsService.searchLocations(q);
    sendSuccess(res, data, 'Locations fetched');
  } catch (err) {
    next(err);
  }
}

export async function popular(_req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const data = await locationsService.getPopularLocations();
    sendSuccess(res, data, 'Popular locations and routes fetched');
  } catch (err) {
    next(err);
  }
}

export async function recent(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const data = await locationsService.getRecentLocations(req.user?.sub);
    sendSuccess(res, data, 'Recent searches fetched');
  } catch (err) {
    next(err);
  }
}

export async function saveRecent(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const data = await locationsService.recordRecentSearch(req.user!.sub, req.body);
    sendSuccess(res, data, 'Recent search saved');
  } catch (err) {
    next(err);
  }
}
