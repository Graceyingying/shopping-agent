/**
 * Input Validation Middleware
 *
 * Generic Zod-based input validation middleware for Express.
 * Can be used across all microservices to validate request body,
 * query parameters, and path parameters.
 *
 * Requirements:
 * - 3.1: Validate data types and formats for all form submissions
 * - 15.4: Return specific validation error messages for invalid input
 * - 15.6: Set appropriate HTTP status codes for all API responses
 */

import type { Request, Response, NextFunction } from 'express';
import { z, ZodError, ZodSchema } from 'zod';

// ─── Types ────────────────────────────────────────────────────────────────────

/**
 * Specifies which parts of the request to validate.
 */
export interface ValidationTargets<
  TBody = unknown,
  TQuery = unknown,
  TParams = unknown,
> {
  /** Zod schema for validating req.body */
  body?: ZodSchema<TBody>;
  /** Zod schema for validating req.query */
  query?: ZodSchema<TQuery>;
  /** Zod schema for validating req.params */
  params?: ZodSchema<TParams>;
}

/**
 * A single field-level validation error.
 */
export interface ValidationFieldError {
  /** Dot-separated path to the invalid field (e.g. "user.email") */
  field: string;
  /** Human-readable description of the validation failure */
  message: string;
  /** The Zod error code (e.g. "invalid_type", "too_small") */
  code: string;
}

/**
 * Structured validation error response body (matches ErrorResponse format).
 */
export interface ValidationErrorResponse {
  error: {
    code: string;
    message: string;
    details: ValidationFieldError[];
    timestamp: string;
    requestId: string;
  };
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

/**
 * Convert a ZodError into a flat list of field-level errors.
 */
function formatZodErrors(error: ZodError): ValidationFieldError[] {
  return error.errors.map((issue) => ({
    field: issue.path.length > 0 ? issue.path.join('.') : '_root',
    message: issue.message,
    code: issue.code,
  }));
}

/**
 * Build a 400 validation error response that matches the platform ErrorResponse format.
 */
function buildValidationErrorResponse(
  errors: ValidationFieldError[],
  requestId: string,
): ValidationErrorResponse {
  return {
    error: {
      code: 'VALIDATION_ERROR',
      message: '輸入資料驗證失敗，請檢查並修正以下欄位',
      details: errors,
      timestamp: new Date().toISOString(),
      requestId,
    },
  };
}

/**
 * Extract the request ID from the request headers.
 */
function getRequestId(req: Request): string {
  return (req.headers['x-request-id'] as string) || 'unknown';
}

// ─── Middleware Factory ───────────────────────────────────────────────────────

/**
 * Creates an Express middleware that validates the request against the
 * provided Zod schemas.
 *
 * Validated (and transformed) values are written back to `req.body`,
 * `req.query`, and `req.params` so downstream handlers receive clean data.
 *
 * Returns HTTP 400 with a structured error body when validation fails.
 *
 * @example
 * ```typescript
 * import { z } from 'zod';
 * import { validateRequest } from '@secure-shopping/shared';
 *
 * const registerSchema = z.object({
 *   email: z.string().email(),
 *   password: z.string().min(12),
 * });
 *
 * router.post(
 *   '/register',
 *   validateRequest({ body: registerSchema }),
 *   registerHandler,
 * );
 * ```
 *
 * @param targets - Object containing optional Zod schemas for body, query, and params
 */
export function validateRequest<
  TBody = unknown,
  TQuery = unknown,
  TParams = unknown,
>(targets: ValidationTargets<TBody, TQuery, TParams>) {
  return function validationMiddleware(
    req: Request,
    res: Response,
    next: NextFunction,
  ): void {
    const allErrors: ValidationFieldError[] = [];

    // ── Validate body ──────────────────────────────────────────────────────
    if (targets.body) {
      const result = targets.body.safeParse(req.body);
      if (!result.success) {
        const fieldErrors = formatZodErrors(result.error).map((e) => ({
          ...e,
          field: `body.${e.field}`,
        }));
        allErrors.push(...fieldErrors);
      } else {
        // Write back transformed/coerced values
        (req as Request & { body: TBody }).body = result.data;
      }
    }

    // ── Validate query params ──────────────────────────────────────────────
    if (targets.query) {
      const result = targets.query.safeParse(req.query);
      if (!result.success) {
        const fieldErrors = formatZodErrors(result.error).map((e) => ({
          ...e,
          field: `query.${e.field}`,
        }));
        allErrors.push(...fieldErrors);
      } else {
        // Write back transformed/coerced values
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        (req as any).query = result.data;
      }
    }

    // ── Validate path params ───────────────────────────────────────────────
    if (targets.params) {
      const result = targets.params.safeParse(req.params);
      if (!result.success) {
        const fieldErrors = formatZodErrors(result.error).map((e) => ({
          ...e,
          field: `params.${e.field}`,
        }));
        allErrors.push(...fieldErrors);
      } else {
        // Write back transformed/coerced values
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        (req as any).params = result.data;
      }
    }

    // ── Return errors or proceed ───────────────────────────────────────────
    if (allErrors.length > 0) {
      res
        .status(400)
        .json(buildValidationErrorResponse(allErrors, getRequestId(req)));
      return;
    }

    next();
  };
}

// ─── Re-export Zod for convenience ───────────────────────────────────────────

export { z };
