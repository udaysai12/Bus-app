import { NextFunction, Request, Response } from 'express';
import { env } from '../config/env';
import { BadRequestError } from '../utils/apiResponse';

export async function verifyTurnstileIfEnabled(
  req: Request,
  _res: Response,
  next: NextFunction
): Promise<void> {
  if (!env.TURNSTILE_ENABLED || !env.TURNSTILE_SECRET_KEY) {
    next();
    return;
  }

  const token = req.headers['cf-turnstile-response'] as string | undefined;
  if (!token) {
    next(new BadRequestError('Turnstile verification token is required', 'TURNSTILE_REQUIRED'));
    return;
  }

  try {
    const body = new URLSearchParams({
      secret: env.TURNSTILE_SECRET_KEY,
      response: token,
      remoteip: req.ip || '',
    });
    const response = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
      method: 'POST',
      body,
    });
    const result = (await response.json()) as { success?: boolean };
    if (!result.success) {
      next(new BadRequestError('Turnstile verification failed', 'TURNSTILE_FAILED'));
      return;
    }
    next();
  } catch (err) {
    next(err);
  }
}
