import { Request, Response, NextFunction } from 'express';
import { ZodSchema, ZodError } from 'zod';
import { badRequest } from '../utils/AppError.js';

export const validateBody = (schema: ZodSchema) => (req: Request, _res: Response, next: NextFunction) => {
  const result = schema.safeParse(req.body);
  if (!result.success) {
    return next(badRequest('Validation failed', formatZodError(result.error)));
  }
  req.body = result.data;
  next();
};

export const validateQuery = (schema: ZodSchema) => (req: Request, _res: Response, next: NextFunction) => {
  const result = schema.safeParse(req.query);
  if (!result.success) {
    return next(badRequest('Invalid query parameters', formatZodError(result.error)));
  }
  req.query = result.data as Request['query'];
  next();
};

const formatZodError = (err: ZodError) =>
  err.issues.map((issue) => ({
    field: issue.path.join('.'),
    message: issue.message,
  }));
