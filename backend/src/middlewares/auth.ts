import { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import { UserRole } from '@prisma/client';
import { env } from '../config/env';
import { ForbiddenError, UnauthorizedError } from '../utils/apiResponse';

export interface AuthPayload {
  sub: string;
  role: UserRole;
  operatorId?: string | null;
}

declare global {
  namespace Express {
    interface Request {
      user?: AuthPayload;
    }
  }
}

export function extractBearerToken(req: Request): string | null {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) {
    return null;
  }
  return header.slice(7).trim();
}

export function requireAuth(req: Request, _res: Response, next: NextFunction): void {
  const token = extractBearerToken(req);
  if (!token) {
    next(new UnauthorizedError('Missing bearer token'));
    return;
  }
  try {
    const decoded = jwt.verify(token, env.JWT_ACCESS_SECRET) as AuthPayload;
    req.user = decoded;
    next();
  } catch {
    next(new UnauthorizedError('Invalid or expired access token', 'TOKEN_EXPIRED'));
  }
}

export function optionalAuth(req: Request, _res: Response, next: NextFunction): void {
  const token = extractBearerToken(req);
  if (token) {
    try {
      req.user = jwt.verify(token, env.JWT_ACCESS_SECRET) as AuthPayload;
    } catch {
      // Ignore invalid token for optional auth routes
    }
  }
  next();
}

export function requireRoles(...roles: UserRole[]) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    if (!req.user) {
      next(new UnauthorizedError('Authentication required'));
      return;
    }
    if (!roles.includes(req.user.role)) {
      next(new ForbiddenError(`Access restricted to: ${roles.join(', ')}`));
      return;
    }
    next();
  };
}

export function getScopedOperatorId(user?: AuthPayload): string | null {
  if (!user) return null;
  if (user.role === UserRole.SUPER_ADMIN || user.role === UserRole.ADMIN) {
    return null;
  }
  return user.operatorId ?? null;
}

export function requireAdmin(req: Request, _res: Response, next: NextFunction): void {
  if (!req.user) {
    next(new UnauthorizedError('Authentication required'));
    return;
  }
  if (
    req.user.role !== UserRole.ADMIN &&
    req.user.role !== UserRole.SUPER_ADMIN &&
    req.user.role !== UserRole.OPERATOR_ADMIN
  ) {
    next(new ForbiddenError('Administrator privileges required'));
    return;
  }
  next();
}

export const requireSuperAdmin = requireRoles(UserRole.SUPER_ADMIN, UserRole.ADMIN);
export const requireCounterStaff = requireRoles(
  UserRole.COUNTER_STAFF,
  UserRole.OPERATOR_ADMIN,
  UserRole.ADMIN,
  UserRole.SUPER_ADMIN
);
export const requireConductor = requireRoles(UserRole.CONDUCTOR);
export const requireDriver = requireRoles(UserRole.DRIVER);
