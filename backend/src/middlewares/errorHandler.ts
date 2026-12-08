import { NextFunction, Request, Response } from 'express';
import { Prisma } from '@prisma/client';
import { JsonWebTokenError, TokenExpiredError } from 'jsonwebtoken';
import { ZodError } from 'zod';
import { AppError, NotFoundError } from '../utils/apiResponse';
import { env } from '../config/env';
import { getDatabaseErrorCode, isDatabaseConnectivityError } from '../config/prisma';

export function notFoundHandler(req: Request, _res: Response, next: NextFunction): void {
  next(new NotFoundError(`Endpoint ${req.method} ${req.originalUrl} not found`, 'ROUTE_NOT_FOUND'));
}

export function errorHandler(
  err: unknown,
  req: Request,
  res: Response,
  _next: NextFunction
): void {
  if (res.headersSent) {
    return;
  }

  if (err instanceof AppError) {
    res.status(err.statusCode).json({
      success: false,
      code: err.code,
      message: err.message,
      ...(err.details ? { details: err.details } : {}),
    });
    return;
  }

  if (err instanceof SyntaxError && 'status' in err && (err as { status?: number }).status === 400) {
    res.status(400).json({
      success: false,
      code: 'INVALID_JSON',
      message: 'Malformed JSON request payload.',
    });
    return;
  }

  if (
    typeof err === 'object' &&
    err !== null &&
    'type' in err &&
    (err as { type?: string }).type === 'entity.too.large'
  ) {
    res.status(413).json({
      success: false,
      code: 'PAYLOAD_TOO_LARGE',
      message: 'Request payload exceeds the 10MB limit.',
    });
    return;
  }

  if (err instanceof TokenExpiredError) {
    res.status(401).json({
      success: false,
      code: 'TOKEN_EXPIRED',
      message: 'Authentication token has expired.',
    });
    return;
  }

  if (err instanceof JsonWebTokenError) {
    res.status(401).json({
      success: false,
      code: 'INVALID_TOKEN',
      message: 'Invalid authentication token.',
    });
    return;
  }

  if (err instanceof ZodError) {
    res.status(400).json({
      success: false,
      code: 'VALIDATION_ERROR',
      message: 'Request validation failed',
      details: err.flatten().fieldErrors,
    });
    return;
  }

  if (err instanceof Prisma.PrismaClientKnownRequestError) {
    if (err.code === 'P2002') {
      res.status(409).json({
        success: false,
        code: 'UNIQUE_CONSTRAINT_VIOLATION',
        message: 'A record with these unique fields already exists.',
        ...(err.meta?.target ? { details: { fields: err.meta.target } } : {}),
      });
      return;
    }
    if (err.code === 'P2003') {
      res.status(400).json({
        success: false,
        code: 'FOREIGN_KEY_VIOLATION',
        message: 'Referenced resource does not exist.',
      });
      return;
    }
    if (err.code === 'P2023') {
      res.status(400).json({
        success: false,
        code: 'INVALID_ID_FORMAT',
        message: 'Invalid identifier format.',
      });
      return;
    }
    if (err.code === 'P2025') {
      res.status(404).json({
        success: false,
        code: 'RECORD_NOT_FOUND',
        message: 'Requested record was not found.',
      });
      return;
    }
    if (err.code === 'P2028') {
      if (env.NODE_ENV !== 'test') {
        console.warn(`[PrismaTimeout] ${req.method} ${req.originalUrl}: ${err.message}`);
      }
      res.status(503).json({
        success: false,
        code: 'TRANSACTION_TIMEOUT',
        message: 'Request timed out while processing your booking. Please try again.',
      });
      return;
    }
    if (env.NODE_ENV !== 'test') {
      console.error(`[PrismaError:${err.code}] ${req.method} ${req.originalUrl}:`, err);
    }
    res.status(500).json({
      success: false,
      code: 'DATABASE_ERROR',
      message: 'We could not complete your request due to a server error. Please try again.',
    });
    return;
  }

  if (
    err instanceof Prisma.PrismaClientValidationError ||
    err instanceof Prisma.PrismaClientUnknownRequestError ||
    err instanceof Prisma.PrismaClientInitializationError ||
    err instanceof Prisma.PrismaClientRustPanicError
  ) {
    if (env.NODE_ENV !== 'test') {
      console.error(`[PrismaClientError] ${req.method} ${req.originalUrl}:`, err);
    }
    const isValidation = err instanceof Prisma.PrismaClientValidationError;
    res.status(isValidation ? 400 : 503).json({
      success: false,
      code: isValidation ? 'DATABASE_VALIDATION_ERROR' : 'DATABASE_UNAVAILABLE',
      message: isValidation
        ? 'Invalid request data.'
        : 'Service is temporarily unavailable. Please try again shortly.',
    });
    return;
  }

  if (isDatabaseConnectivityError(err)) {
    const dbCode = getDatabaseErrorCode(err);
    if (env.NODE_ENV !== 'test') {
      console.warn(
        `[DatabaseUnavailable] ${req.method} ${req.originalUrl}${dbCode ? ` (${dbCode})` : ''}`
      );
    }
    res.status(503).json({
      success: false,
      code: 'DATABASE_UNAVAILABLE',
      message: 'Database service is temporarily unavailable. Please try again shortly.',
    });
    return;
  }

  if (env.NODE_ENV !== 'test') {
    console.error(`[ErrorHandler] ${req.method} ${req.originalUrl}:`, err);
  }
  const rawMessage = err instanceof Error ? err.message : '';
  const looksInternal =
    /\/app\/|\\dist\\|Prisma|invocation in|at async |ECONN|ETIMEDOUT/i.test(rawMessage);
  res.status(500).json({
    success: false,
    code: 'INTERNAL_SERVER_ERROR',
    message:
      env.NODE_ENV === 'production' || !rawMessage || looksInternal
        ? 'Something went wrong on our server. Please try again shortly.'
        : rawMessage,
  });
}
