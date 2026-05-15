/**
 * CSRF Protection Middleware
 *
 * Provides Cross-Site Request Forgery (CSRF) protection by:
 * - Generating cryptographically secure CSRF tokens per session
 * - Validating tokens on state-changing requests (POST, PUT, DELETE, PATCH)
 * - Returning 403 when token is invalid or missing
 * - Automatically invalidating tokens when session expires (tokens are stored in session)
 *
 * Requirements:
 * - 4.1: Generate unique CSRF Token when user loads a page with a form
 * - 4.2: Validate CSRF Token when user submits a form
 * - 4.3: Reject request and return 403 if CSRF Token is invalid or missing
 * - 4.4: Generate different CSRF Token for each Session
 * - 4.5: Invalidate all related CSRF Tokens when Session expires
 */

import { randomBytes } from 'crypto';
import type { Request, Response, NextFunction } from 'express';
import { getSession, updateSession } from '../cache/session.manager.js';

// ─── Constants ────────────────────────────────────────────────────────────────

/**
 * HTTP methods that mutate state and require CSRF validation.
 * Safe methods (GET, HEAD, OPTIONS, TRACE) are exempt per RFC 7231.
 */
const UNSAFE_METHODS = new Set(['POST', 'PUT', 'DELETE', 'PATCH']);

/**
 * Header name used to transmit the CSRF token to/from clients.
 */
const CSRF_HEADER = 'x-csrf-token';

/**
 * Body field name used as an alternative to the header.
 */
const CSRF_BODY_FIELD = '_csrf';

/**
 * Cookie name used to read the session ID.
 */
const SESSION_COOKIE_NAME = 'sessionId';

// ─── Token Generation ─────────────────────────────────────────────────────────

/**
 * Generate a cryptographically secure CSRF token.
 *
 * Uses 32 random bytes (256 bits) encoded as a 64-character hex string,
 * satisfying the ≥ 128-bit entropy requirement.
 *
 * @returns A 64-character hex string CSRF token
 */
export function generateCsrfToken(): string {
  return randomBytes(32).toString('hex');
}

// ─── Session ID Extraction ────────────────────────────────────────────────────

/**
 * Extract the session ID from the request.
 *
 * Checks (in order):
 * 1. Cookie named `sessionId`
 * 2. `x-session-id` request header
 *
 * @param req - Express request object
 * @returns Session ID string or null if not found
 */
function extractSessionId(req: Request): string | null {
  // Check cookie first
  const cookieHeader = req.headers.cookie;
  if (cookieHeader) {
    const cookies = parseCookies(cookieHeader);
    if (cookies[SESSION_COOKIE_NAME]) {
      return cookies[SESSION_COOKIE_NAME];
    }
  }

  // Fall back to header
  const headerSessionId = req.headers['x-session-id'];
  if (typeof headerSessionId === 'string' && headerSessionId.length > 0) {
    return headerSessionId;
  }

  return null;
}

/**
 * Parse a raw Cookie header string into a key-value map.
 *
 * @param cookieHeader - Raw Cookie header value
 * @returns Map of cookie name → value
 */
function parseCookies(cookieHeader: string): Record<string, string> {
  const cookies: Record<string, string> = {};
  for (const part of cookieHeader.split(';')) {
    const eqIdx = part.indexOf('=');
    if (eqIdx === -1) continue;
    const name = part.slice(0, eqIdx).trim();
    const value = part.slice(eqIdx + 1).trim();
    if (name) {
      cookies[name] = decodeURIComponent(value);
    }
  }
  return cookies;
}

// ─── Token Extraction from Request ───────────────────────────────────────────

/**
 * Extract the CSRF token submitted by the client.
 *
 * Checks (in order):
 * 1. `X-CSRF-Token` request header
 * 2. `_csrf` field in the request body
 *
 * @param req - Express request object
 * @returns CSRF token string or null if not present
 */
function extractRequestToken(req: Request): string | null {
  // Check header first
  const headerToken = req.headers[CSRF_HEADER];
  if (typeof headerToken === 'string' && headerToken.length > 0) {
    return headerToken;
  }

  // Check body field
  if (req.body && typeof req.body === 'object') {
    const bodyToken = (req.body as Record<string, unknown>)[CSRF_BODY_FIELD];
    if (typeof bodyToken === 'string' && bodyToken.length > 0) {
      return bodyToken;
    }
  }

  return null;
}

// ─── Middleware ───────────────────────────────────────────────────────────────

/**
 * CSRF protection middleware.
 *
 * For safe HTTP methods (GET, HEAD, OPTIONS, TRACE):
 * - Loads the session and sets the CSRF token in the `X-CSRF-Token` response header
 *   so clients can read it for subsequent state-changing requests.
 *
 * For unsafe HTTP methods (POST, PUT, DELETE, PATCH):
 * - Reads the session from Redis using the session ID from the cookie/header.
 * - Compares the token in the session against the token submitted by the client
 *   (via `X-CSRF-Token` header or `_csrf` body field).
 * - Returns 403 if the session is missing, the token is missing, or the tokens
 *   do not match.
 * - Calls `next()` when validation passes.
 *
 * Token invalidation on session expiry is automatic: the CSRF token is stored
 * inside the session record in Redis. When Redis TTL expires the session (and
 * its embedded token) is deleted, so any subsequent request will fail to find
 * a valid session and will be rejected with 403.
 *
 * @example
 * ```typescript
 * import { csrfProtection } from '@secure-shopping/shared';
 *
 * // Apply globally after session middleware
 * app.use(csrfProtection);
 * ```
 */
export async function csrfProtection(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  const method = req.method.toUpperCase();

  // ── Safe methods: expose token so clients can read it ─────────────────────
  if (!UNSAFE_METHODS.has(method)) {
    const sessionId = extractSessionId(req);
    if (sessionId) {
      try {
        const session = await getSession(sessionId);
        if (session?.csrfToken) {
          res.setHeader('X-CSRF-Token', session.csrfToken);
        }
      } catch {
        // Non-critical: if we can't read the session, just skip setting the header
      }
    }
    next();
    return;
  }

  // ── Unsafe methods: validate token ────────────────────────────────────────
  const sessionId = extractSessionId(req);

  if (!sessionId) {
    res.status(403).json(buildCsrfErrorResponse('CSRF_SESSION_MISSING', 'Session 不存在或已過期'));
    return;
  }

  let session;
  try {
    session = await getSession(sessionId);
  } catch {
    res.status(403).json(buildCsrfErrorResponse('CSRF_SESSION_ERROR', 'Session 讀取失敗'));
    return;
  }

  if (!session) {
    res.status(403).json(buildCsrfErrorResponse('CSRF_SESSION_EXPIRED', 'Session 不存在或已過期'));
    return;
  }

  const requestToken = extractRequestToken(req);

  if (!requestToken) {
    res.status(403).json(buildCsrfErrorResponse('CSRF_TOKEN_MISSING', 'CSRF Token 缺失'));
    return;
  }

  if (requestToken !== session.csrfToken) {
    res.status(403).json(buildCsrfErrorResponse('CSRF_TOKEN_INVALID', 'CSRF Token 無效'));
    return;
  }

  // Token is valid — set it in the response header for convenience
  res.setHeader('X-CSRF-Token', session.csrfToken);
  next();
}

// ─── Token Injection Helper ───────────────────────────────────────────────────

/**
 * Inject a CSRF token into a session.
 *
 * Generates a new token and persists it to the session in Redis.
 * Call this when creating a new session or when you need to rotate the token.
 *
 * @param sessionId - The session ID to inject the token into
 * @returns The newly generated CSRF token, or null if the session was not found
 */
export async function injectCsrfToken(sessionId: string): Promise<string | null> {
  const token = generateCsrfToken();
  const updated = await updateSession(sessionId, { csrfToken: token });
  return updated ? token : null;
}

// ─── Internal Helpers ─────────────────────────────────────────────────────────

/**
 * Build a standardised 403 CSRF error response body.
 */
function buildCsrfErrorResponse(code: string, message: string) {
  return {
    error: {
      code,
      message,
      timestamp: new Date().toISOString(),
    },
  };
}
