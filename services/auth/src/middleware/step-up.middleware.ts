/**
 * Step-Up Authentication Middleware
 *
 * Enforces secondary (step-up) authentication for admin-only sensitive operations.
 *
 * Requirement 2.5: When an admin performs a sensitive operation, the Authorization_System
 * SHALL require secondary identity verification.
 *
 * Usage:
 * ```typescript
 * // Protect a sensitive admin route
 * router.delete(
 *   '/admin/users/:id',
 *   authenticate,
 *   requireRole(['admin']),
 *   requireStepUp('delete_user'),
 *   handler
 * );
 * ```
 *
 * The client must:
 * 1. Call POST /api/auth/re-authenticate with their password to obtain a step-up token.
 * 2. Include the token in the `X-Step-Up-Token` request header.
 *
 * The middleware:
 * - Only enforces the check for admin users (non-admins pass through).
 * - Validates the token against Redis (not expired, belongs to the authenticated user).
 * - Logs the step-up token usage to the audit log.
 * - Returns 403 if the token is missing or invalid.
 */

import type { Request, Response, NextFunction } from 'express';
import { validateStepUpToken } from '../utils/step-up-token.js';
import { logStepUpTokenUsed, logAuditEvent } from '../utils/audit-logger.js';

/**
 * Header name used to pass the step-up token
 */
export const STEP_UP_TOKEN_HEADER = 'x-step-up-token';

/**
 * Extract the client IP address from the request.
 */
function extractIpAddress(req: Request): string {
  return (
    (req.headers['x-forwarded-for'] as string)?.split(',')[0]?.trim() ||
    req.socket?.remoteAddress ||
    'unknown'
  );
}

/**
 * requireStepUp middleware factory
 *
 * Returns an Express middleware that requires a valid step-up token for admin users.
 * Non-admin users bypass this check entirely.
 *
 * Requires `authenticate` (and optionally `requireRole`) to have run first so that
 * `req.user` is populated.
 *
 * @param sensitiveOperation - Human-readable name of the sensitive operation (used in audit log)
 */
export function requireStepUp(sensitiveOperation: string = 'sensitive_operation') {
  return async function stepUpMiddleware(
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    // If no authenticated user, let authenticate middleware handle it
    if (!req.user) {
      res.status(401).json({
        error: {
          code: 'UNAUTHORIZED',
          message: 'Authentication required',
          timestamp: new Date().toISOString(),
          requestId: req.headers['x-request-id'] || 'unknown',
        },
      });
      return;
    }

    // Only enforce step-up for admin users (Requirement 2.5)
    if (req.user.role !== 'admin') {
      return next();
    }

    const ipAddress = extractIpAddress(req);
    const userAgent = req.headers['user-agent'];
    const requestId = req.headers['x-request-id'] as string | undefined;
    const { userId } = req.user;

    // Read step-up token from header
    const stepUpToken = req.headers[STEP_UP_TOKEN_HEADER] as string | undefined;

    if (!stepUpToken) {
      // Log the missing token as an authorization failure
      await logAuditEvent({
        userId,
        ipAddress,
        eventType: 'authorization',
        action: 'step_up_required',
        resource: sensitiveOperation,
        result: 'failure',
        ...(userAgent !== undefined ? { userAgent } : {}),
        ...(requestId !== undefined ? { requestId } : {}),
        metadata: {
          reason: 'Step-up token missing',
          sensitiveOperation,
        },
        errorMessage: 'Step-up token is required for this operation',
        errorCode: 'STEP_UP_REQUIRED',
      });

      res.status(403).json({
        error: {
          code: 'STEP_UP_REQUIRED',
          message: 'Secondary authentication is required for this operation. Please re-authenticate.',
          timestamp: new Date().toISOString(),
          requestId: req.headers['x-request-id'] || 'unknown',
        },
      });
      return;
    }

    // Validate the step-up token (non-consuming — token remains valid for 15 min window)
    const tokenData = await validateStepUpToken(userId, stepUpToken);

    if (!tokenData) {
      // Log invalid/expired token
      await logAuditEvent({
        userId,
        ipAddress,
        eventType: 'authorization',
        action: 'step_up_token_invalid',
        resource: sensitiveOperation,
        result: 'failure',
        ...(userAgent !== undefined ? { userAgent } : {}),
        ...(requestId !== undefined ? { requestId } : {}),
        metadata: {
          reason: 'Step-up token invalid or expired',
          sensitiveOperation,
        },
        errorMessage: 'Step-up token is invalid or has expired',
        errorCode: 'INVALID_STEP_UP_TOKEN',
      });

      res.status(403).json({
        error: {
          code: 'INVALID_STEP_UP_TOKEN',
          message: 'Step-up token is invalid or has expired. Please re-authenticate.',
          timestamp: new Date().toISOString(),
          requestId: req.headers['x-request-id'] || 'unknown',
        },
      });
      return;
    }

    // Log successful step-up token usage
    await logStepUpTokenUsed(userId, ipAddress, sensitiveOperation, userAgent, requestId);

    next();
  };
}
