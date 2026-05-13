/**
 * Session Activity Middleware
 *
 * Automatically updates session activity timestamp on authenticated requests
 *
 * Requirements:
 * - 1.8: Track user last activity time and auto-logout after 30 minutes idle
 * - 16: Session management security
 *
 * This middleware:
 * 1. Extracts sessionId from cookie
 * 2. Updates the lastActivity timestamp in Redis
 * 3. Refreshes the Redis TTL to extend session expiration
 */

import type { Request, Response, NextFunction } from 'express';
import { updateSessionActivity } from '@secure-shopping/shared/cache';

/** Cookie name — must match the name used in auth.routes.ts */
const SESSION_COOKIE_NAME = 'sid';

/**
 * Session activity update middleware
 *
 * Updates the session's lastActivity timestamp and refreshes TTL
 * on each authenticated request.
 *
 * Usage:
 * ```typescript
 * app.use(sessionActivityMiddleware);
 * ```
 *
 * @param req - Express request object
 * @param res - Express response object
 * @param next - Express next function
 */
export async function sessionActivityMiddleware(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    // Extract sessionId from cookie
    const sessionId = req.cookies?.[SESSION_COOKIE_NAME];

    // If no sessionId, skip (user not authenticated)
    if (!sessionId) {
      return next();
    }

    // Update session activity timestamp and refresh TTL
    const updatedSession = await updateSessionActivity(sessionId);

    // If session not found (expired or invalid), clear the cookie
    if (!updatedSession) {
      res.clearCookie(SESSION_COOKIE_NAME, {
        httpOnly: true,
        secure: process.env.NODE_ENV === 'production',
        sameSite: 'strict',
        path: '/',
      });
    }

    // Continue to next middleware/route handler
    next();
  } catch (error) {
    // Log error but don't block the request
    console.error('[SessionActivityMiddleware] Error updating session activity:', error);
    next();
  }
}
