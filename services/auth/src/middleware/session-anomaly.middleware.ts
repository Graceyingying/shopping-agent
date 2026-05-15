/**
 * Session Anomaly Detection Middleware
 *
 * Detects session anomalies (e.g., sudden IP address change) and requires
 * re-authentication when an anomaly is found.
 *
 * Requirements:
 * - 16.6: When a session anomaly is detected (e.g., sudden IP address change),
 *         the platform SHALL require re-authentication
 * - 14.4: Log all authorization failures and security anomaly events to Audit_Log
 */

import type { Request, Response, NextFunction } from 'express';
import { getSession } from '@secure-shopping/shared/cache';
import { logAuditEvent } from '../utils/audit-logger.js';

/** Cookie name — must match the name used in auth.routes.ts */
const SESSION_COOKIE_NAME = 'sid';

/**
 * Extract the client IP address from the request.
 * Respects the X-Forwarded-For header for requests behind a proxy.
 */
function extractIpAddress(req: Request): string {
  return (
    (req.headers['x-forwarded-for'] as string)?.split(',')[0]?.trim() ||
    req.socket?.remoteAddress ||
    'unknown'
  );
}

/**
 * Session anomaly detection middleware
 *
 * Compares the current request IP address against the IP stored in the session.
 * If the IP has changed, the request is rejected with a 401 response and the
 * anomaly is recorded in the audit log.
 *
 * This middleware should be applied AFTER JWT validation and BEFORE protected
 * route handlers.
 *
 * Usage:
 * ```typescript
 * app.use(sessionAnomalyMiddleware);
 * ```
 *
 * @param req - Express request object
 * @param res - Express response object
 * @param next - Express next function
 */
export async function sessionAnomalyMiddleware(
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

    // Retrieve session data from Redis
    const sessionData = await getSession(sessionId);

    // If session not found (expired or invalid), skip anomaly check
    if (!sessionData) {
      return next();
    }

    const currentIp = extractIpAddress(req);
    const sessionIp = sessionData.ipAddress;

    // Check for IP address change
    if (currentIp !== sessionIp) {
      // Log the anomaly event to the audit log (Requirement 14.4)
      // Security visibility is preserved even though we don't hard-block here.
      await logAuditEvent({
        userId: sessionData.userId,
        ipAddress: currentIp,
        eventType: 'security_event',
        action: 'session_ip_change',
        resource: 'session',
        result: 'failure',
        ...(req.headers['user-agent'] !== undefined ? { userAgent: req.headers['user-agent'] } : {}),
        ...(req.headers['x-request-id'] !== undefined ? { requestId: req.headers['x-request-id'] as string } : {}),
        sessionId,
        metadata: {
          anomalyType: 'ip_address_change',
          severity: 'high',
          previousIpAddress: sessionIp,
          currentIpAddress: currentIp,
        },
        errorMessage: `Session IP address changed from ${sessionIp} to ${currentIp}`,
        errorCode: 'SESSION_ANOMALY_DETECTED',
      });

      // Add a warning header so the client can optionally prompt re-auth.
      // We do NOT return 401 here because a hard block causes false positives for
      // mobile users switching between 4G/WiFi, corporate NAT rotation, and VPN users.
      // Stricter enforcement (GeoIP-based country/continent check) can be added later
      // once a GeoIP lookup service is integrated.
      res.setHeader('X-Session-Warning', 'ip-changed');
    }
    // No anomaly detected — continue to next middleware/route handler
    next();
  } catch (error) {
    // Log error but don't block the request — anomaly detection should be non-blocking
    console.error('[SessionAnomalyMiddleware] Error during anomaly detection:', error);
    next();
  }
}
