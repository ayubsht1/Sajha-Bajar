import type { RequestHandler } from 'express';
import type { ZodType } from 'zod';
import { ApiError } from './api-error.js';

type RequestSource = 'body' | 'params' | 'query';

export function validateRequest(
  schema: ZodType,
  source: RequestSource = 'body'
): RequestHandler {
  return (req, res, next) => {
    const result = schema.safeParse(req[source]);

    if (!result.success) {
      next(
        new ApiError(
          400,
          'VALIDATION_ERROR',
          'Request validation failed.',
          result.error.issues.map((issue) => ({
            path: issue.path,
            message: issue.message,
          }))
        )
      );
      return;
    }

    res.locals.validatedRequest = result.data;
    res.locals.validatedRequests = {
      ...res.locals.validatedRequests,
      [source]: result.data,
    };
    next();
  };
}
