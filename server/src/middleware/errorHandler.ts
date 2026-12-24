import { Request, Response, NextFunction } from 'express';
import mongoose from 'mongoose';
import { AppError } from '../utils/AppError.js';
import { sendError } from '../utils/apiResponse.js';
import { env } from '../config/env.js';

export const notFoundHandler = (req: Request, res: Response) => {
  sendError(res, `Endpoint ${req.method} ${req.originalUrl} not found`, 404, 'ROUTE_NOT_FOUND');
};

export const errorHandler = (
  err: Error,
  _req: Request,
  res: Response,
  _next: NextFunction
) => {
  if (err instanceof AppError) {
    return sendError(res, err.message, err.statusCode, err.code, err.details);
  }

  if (err instanceof mongoose.Error.CastError) {
    return sendError(res, `Invalid identifier format for ${err.path}`, 400, 'INVALID_ID');
  }

  if (err instanceof mongoose.Error.ValidationError) {
    const details = Object.values(err.errors).map((e) => ({
      field: e.path,
      message: e.message,
    }));
    return sendError(res, 'Database validation failed', 400, 'VALIDATION_ERROR', details);
  }

  const mongoErr = err as { code?: number; keyPattern?: Record<string, unknown> };
  if (mongoErr.code === 11000) {
    const fields = Object.keys(mongoErr.keyPattern || {});
    return sendError(
      res,
      `A record with this ${fields.join(', ') || 'value'} already exists`,
      409,
      'DUPLICATE_RECORD'
    );
  }

  console.error('[ERROR]', err.message, env.NODE_ENV === 'development' ? err.stack : '');
  const message = env.NODE_ENV === 'production' ? 'An unexpected server error occurred' : err.message;
  return sendError(res, message, 500, 'INTERNAL_ERROR');
};
