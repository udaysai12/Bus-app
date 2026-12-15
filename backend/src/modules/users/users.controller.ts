import { NextFunction, Request, Response } from 'express';
import { sendSuccess } from '../../utils/apiResponse';
import * as usersService from './users.service';

export async function getMe(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const user = await usersService.getMyProfile(req.user!.sub);
    sendSuccess(res, user, 'User profile retrieved');
  } catch (err) {
    next(err);
  }
}

export async function updateMe(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const user = await usersService.updateMyProfile(req.user!.sub, req.body);
    sendSuccess(res, user, 'User profile updated');
  } catch (err) {
    next(err);
  }
}

export async function uploadAvatar(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const user = await usersService.uploadMyAvatar(
      req.user!.sub,
      String(req.body.imageBase64),
      req.body.mimeType
    );
    sendSuccess(res, user, 'Profile photo updated');
  } catch (err) {
    next(err);
  }
}

export async function removeAvatar(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const user = await usersService.removeMyAvatar(req.user!.sub);
    sendSuccess(res, user, 'Profile photo removed');
  } catch (err) {
    next(err);
  }
}

export async function deleteMe(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const result = await usersService.deleteMyAccount(req.user!.sub);
    sendSuccess(res, result, 'Account deleted');
  } catch (err) {
    next(err);
  }
}

export async function getLoyalty(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const data = await usersService.getMyLoyaltySummary(req.user!.sub);
    sendSuccess(res, data, 'Loyalty & referral summary retrieved');
  } catch (err) {
    next(err);
  }
}

export async function applyReferral(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const data = await usersService.applyReferralCode(
      req.user!.sub,
      String(req.body.referralCode ?? '')
    );
    sendSuccess(res, data, 'Referral code applied');
  } catch (err) {
    next(err);
  }
}

export async function registerFcmToken(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const token =
      typeof req.body.fcmToken === 'string' && req.body.fcmToken.trim().length > 0
        ? req.body.fcmToken.trim()
        : null;
    const data = await usersService.updateMyFcmToken(req.user!.sub, token);
    sendSuccess(
      res,
      data,
      token ? 'Device FCM token registered' : 'Device FCM token cleared'
    );
  } catch (err) {
    next(err);
  }
}
