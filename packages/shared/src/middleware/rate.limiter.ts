/**
 * Rate Limiter Middleware
 *
 * Implements Redis-backed rate limiting for the platform with three strategies:
 * - IP-based rate limiting (100 req/min unauthenticated, 200 req/min authenticated)
 * - Login attempt rate limiting (5 attempts/min with 5-second delay on exceed)
 * - Order creation rate limiting (10 orders/hour with additional verification required)
 *
 * Requirements:
 * - 5.1: Block IP for 10 minutes when > 100 requests/min from single IP
 * - 5.2: Delay response 5 seconds when > 5 login attempts/min
 * - 5.3: Require additional verification when > 10 orders/hour
 * - 5.4: Log all rate-limited requests to Audit_Log
 * - 5.5: Raise limit to 200 req/min for authenticated users
 */

import type { Request, Response, NextFunction } from 'express';
import { getRedisClient, isRedisConnected } from '../cache/redis.client.js';

// ─── Constants ────────────────────────────────────────────────────────────────

/** IP rate limit for unauthenticated users (req/min) */
const IP_RATE_LIMIT_UNAUTHENTICATED = 100;

/** IP rate limit for authenticated users (req/min) */
const IP_RATE_LIMIT_AUTHENTICATED = 200;

/** IP block duration when limit exceeded (seconds = 10 minutes) */
const IP_BLOCK_DURATION_SECONDS = 600;

/** Login attempt limit per minute */
const LOGIN_RATE_LIMIT = 5;

/** Login rate limit window (seconds = 1 minute) */
const LOGIN_WINDOW_SECONDS = 60;

/** Delay in milliseconds when login rate limit is exceeded (5 seconds) */
const LOGIN_DELAY_MS = 5000;

/** Order creation limit per hour */
const ORDER_RATE_LIMIT = 10;

/** Order rate limit window (seconds = 1 hour) */
const ORDER_WINDOW_SECONDS = 3600;

/** Default rate limit window (seconds = 1 minute) */
const DEFAULT_WINDOW_SECONDS = 60;

// ─── Types ────────────────────────────────────────────────────────────────────

/**
 * Rate limit data stored in Redis.
 * Matches the design document's RateLimitData interface.
 */
export interface RateLimitData {
  count: number;
  resetAt: number;
}

/**
 * Result of a rate limit check.
 */
export interface RateLimitResult {
  /** Whether the request is allowed */
  allowed: boolean;
  /** Current request count */
  count: number;
  /** Maximum allowed requests */
  limit: number;
  /** Unix timestamp (ms) when the window resets */
  resetAt: number;
  /** Remaining requests in the current window */
  remaining: number;
}

/**
 * Extended Request type with optional user authentication info.
 */
export interface AuthenticatedRequest extends Request {
  user?: {
    id: string;
    role?: string;
    [key: string]: unknown;
  };
}

// ─── Redis Key Helpers ────────────────────────────────────────────────────────

/**
 * Build a Redis key for rate limiting.
 * Pattern: ratelimit:{identifier}:{endpoint}
 */
function buildRateLimitKey(identifier: string, endpoint: string): string {
  return `ratelimit:${identifier}:${endpoint}`;
}

/**
 * Build a Redis key for IP block tracking.
 * Pattern: ratelimit:blocked:{ipAddress}
 */
function buildBlockKey(ipAddress: string): string {
  return `ratelimit:blocked:${ipAddress}`;
}

// ─── IP Extraction ────────────────────────────────────────────────────────────

/**
 * Extract the client IP address from the request.
 * Checks X-Forwarded-For header first (for proxied requests), then falls back
 * to the socket remote address.
 */
export function extractIpAddress(req: Request): string {
  const forwarded = req.headers['x-forwarded-for'];
  if (typeof forwarded === 'string') {
    // X-Forwarded-For can be a comma-separated list; take the first (client) IP
    return forwarded.split(',')[0].trim();
  }
  return req.socket?.remoteAddress ?? '127.0.0.1';
}

// ─── Audit Logging ────────────────────────────────────────────────────────────

/**
 * Log a rate-limited request to the audit log.
 * Uses structured console logging as the audit log integration point.
 * In production, this would be replaced with a proper audit service call.
 *
 * Requirement 5.4: Log all rate-limited requests to Audit_Log
 */
export function logRateLimitedRequest(params: {
  ipAddress: string;
  endpoint: string;
  limitType: 'ip' | 'login' | 'order';
  count: number;
  limit: number;
  userId?: string;
}): void {
  const auditEntry = {
    timestamp: new Date().toISOString(),
    eventType: 'rate_limit_exceeded',
    limitType: params.limitType,
    ipAddress: params.ipAddress,
    endpoint: params.endpoint,
    count: params.count,
    limit: params.limit,
    userId: params.userId ?? null,
    result: 'blocked',
  };

  console.warn('[AuditLog] Rate limit exceeded:', JSON.stringify(auditEntry));
}

// ─── Core Rate Limit Logic ────────────────────────────────────────────────────

/**
 * Increment the request count for a given key and check against the limit.
 *
 * Uses Redis INCR + EXPIRE for atomic counter management.
 * Falls back to allowing the request if Redis is unavailable (fail-open).
 *
 * @param key - Redis key for this rate limit bucket
 * @param limit - Maximum allowed requests in the window
 * @param windowSeconds - Duration of the rate limit window in seconds
 * @returns Rate limit check result
 */
export async function checkRateLimit(
  key: string,
  limit: number,
  windowSeconds: number,
): Promise<RateLimitResult> {
  if (!isRedisConnected()) {
    // Fail-open: allow request when Redis is unavailable
    console.warn('[RateLimiter] Redis not connected, allowing request (fail-open)');
    return {
      allowed: true,
      count: 0,
      limit,
      resetAt: Date.now() + windowSeconds * 1000,
      remaining: limit,
    };
  }

  const client = getRedisClient();
  const now = Date.now();
  const resetAt = now + windowSeconds * 1000;

  try {
    // Atomically increment and set TTL if key is new
    const count = await client.incr(key);

    if (count === 1) {
      // First request in this window — set the TTL
      await client.expire(key, windowSeconds);
    }

    // Get the actual TTL to compute resetAt accurately
    const ttl = await client.ttl(key);
    const actualResetAt = ttl > 0 ? Date.now() + ttl * 1000 : resetAt;

    const allowed = count <= limit;
    const remaining = Math.max(0, limit - count);

    return {
      allowed,
      count,
      limit,
      resetAt: actualResetAt,
      remaining,
    };
  } catch (error) {
    console.error('[RateLimiter] Redis error during rate limit check:', error);
    // Fail-open on Redis errors
    return {
      allowed: true,
      count: 0,
      limit,
      resetAt,
      remaining: limit,
    };
  }
}

/**
 * Check if an IP address is currently blocked.
 *
 * @param ipAddress - The IP address to check
 * @returns true if the IP is blocked, false otherwise
 */
export async function isIpBlocked(ipAddress: string): Promise<boolean> {
  if (!isRedisConnected()) {
    return false;
  }

  try {
    const client = getRedisClient();
    const blockKey = buildBlockKey(ipAddress);
    const blocked = await client.exists(blockKey);
    return blocked === 1;
  } catch (error) {
    console.error('[RateLimiter] Redis error checking IP block:', error);
    return false;
  }
}

/**
 * Block an IP address for the specified duration.
 *
 * @param ipAddress - The IP address to block
 * @param durationSeconds - How long to block the IP (default: 10 minutes)
 */
export async function blockIpAddress(
  ipAddress: string,
  durationSeconds: number = IP_BLOCK_DURATION_SECONDS,
): Promise<void> {
  if (!isRedisConnected()) {
    return;
  }

  try {
    const client = getRedisClient();
    const blockKey = buildBlockKey(ipAddress);
    await client.set(blockKey, '1', { EX: durationSeconds });
  } catch (error) {
    console.error('[RateLimiter] Redis error blocking IP:', error);
  }
}

// ─── Middleware Factories ─────────────────────────────────────────────────────

/**
 * IP-based rate limiter middleware.
 *
 * - Unauthenticated users: 100 req/min
 * - Authenticated users: 200 req/min (Requirement 5.5)
 * - When exceeded: block IP for 10 minutes (Requirement 5.1)
 * - Returns HTTP 429 with Retry-After header
 *
 * @example
 * ```typescript
 * import { ipRateLimiter } from '@secure-shopping/shared';
 * app.use(ipRateLimiter);
 * ```
 */
export async function ipRateLimiter(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> {
  const ipAddress = extractIpAddress(req);
  const isAuthenticated = !!req.user;

  // Check if IP is already blocked (Requirement 5.1)
  const blocked = await isIpBlocked(ipAddress);
  if (blocked) {
    logRateLimitedRequest({
      ipAddress,
      endpoint: req.path,
      limitType: 'ip',
      count: -1,
      limit: isAuthenticated ? IP_RATE_LIMIT_AUTHENTICATED : IP_RATE_LIMIT_UNAUTHENTICATED,
      userId: req.user?.id,
    });

    res.status(429).json(buildRateLimitErrorResponse(
      'IP_BLOCKED',
      'IP 位址已被暫時封鎖，請稍後再試',
      IP_BLOCK_DURATION_SECONDS,
    ));
    return;
  }

  // Determine limit based on authentication status (Requirement 5.5)
  const limit = isAuthenticated ? IP_RATE_LIMIT_AUTHENTICATED : IP_RATE_LIMIT_UNAUTHENTICATED;
  const key = buildRateLimitKey(ipAddress, 'global');

  const result = await checkRateLimit(key, limit, DEFAULT_WINDOW_SECONDS);

  // Set rate limit headers
  res.setHeader('X-RateLimit-Limit', limit);
  res.setHeader('X-RateLimit-Remaining', result.remaining);
  res.setHeader('X-RateLimit-Reset', Math.ceil(result.resetAt / 1000));

  if (!result.allowed) {
    // Block the IP for 10 minutes (Requirement 5.1)
    await blockIpAddress(ipAddress, IP_BLOCK_DURATION_SECONDS);

    logRateLimitedRequest({
      ipAddress,
      endpoint: req.path,
      limitType: 'ip',
      count: result.count,
      limit,
      userId: req.user?.id,
    });

    res.setHeader('Retry-After', IP_BLOCK_DURATION_SECONDS);
    res.status(429).json(buildRateLimitErrorResponse(
      'RATE_LIMIT_EXCEEDED',
      `請求頻率超過限制（${limit} 次/分鐘），IP 已被封鎖 10 分鐘`,
      IP_BLOCK_DURATION_SECONDS,
    ));
    return;
  }

  next();
}

/**
 * Login attempt rate limiter middleware.
 *
 * - Limit: 5 attempts/min per IP
 * - When exceeded: add 5-second delay before responding (Requirement 5.2)
 * - Returns HTTP 429 after the delay
 *
 * @example
 * ```typescript
 * import { loginRateLimiter } from '@secure-shopping/shared';
 * router.post('/login', loginRateLimiter, loginHandler);
 * ```
 */
export async function loginRateLimiter(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  const ipAddress = extractIpAddress(req);
  const key = buildRateLimitKey(ipAddress, 'login');

  const result = await checkRateLimit(key, LOGIN_RATE_LIMIT, LOGIN_WINDOW_SECONDS);

  // Set rate limit headers
  res.setHeader('X-RateLimit-Limit', LOGIN_RATE_LIMIT);
  res.setHeader('X-RateLimit-Remaining', result.remaining);
  res.setHeader('X-RateLimit-Reset', Math.ceil(result.resetAt / 1000));

  if (!result.allowed) {
    logRateLimitedRequest({
      ipAddress,
      endpoint: req.path,
      limitType: 'login',
      count: result.count,
      limit: LOGIN_RATE_LIMIT,
    });

    // Delay response by 5 seconds (Requirement 5.2)
    await delay(LOGIN_DELAY_MS);

    res.setHeader('Retry-After', LOGIN_WINDOW_SECONDS);
    res.status(429).json(buildRateLimitErrorResponse(
      'LOGIN_RATE_LIMIT_EXCEEDED',
      '登入嘗試次數過多，請稍後再試',
      LOGIN_WINDOW_SECONDS,
    ));
    return;
  }

  next();
}

/**
 * Order creation rate limiter middleware.
 *
 * - Limit: 10 orders/hour per user (or IP if unauthenticated)
 * - When exceeded: require additional verification (Requirement 5.3)
 * - Returns HTTP 429 with a flag indicating additional verification is required
 *
 * @example
 * ```typescript
 * import { orderCreationRateLimiter } from '@secure-shopping/shared';
 * router.post('/orders', orderCreationRateLimiter, createOrderHandler);
 * ```
 */
export async function orderCreationRateLimiter(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> {
  const ipAddress = extractIpAddress(req);
  // Use user ID if authenticated, otherwise fall back to IP
  const identifier = req.user?.id ?? ipAddress;
  const key = buildRateLimitKey(identifier, 'order_creation');

  const result = await checkRateLimit(key, ORDER_RATE_LIMIT, ORDER_WINDOW_SECONDS);

  // Set rate limit headers
  res.setHeader('X-RateLimit-Limit', ORDER_RATE_LIMIT);
  res.setHeader('X-RateLimit-Remaining', result.remaining);
  res.setHeader('X-RateLimit-Reset', Math.ceil(result.resetAt / 1000));

  if (!result.allowed) {
    logRateLimitedRequest({
      ipAddress,
      endpoint: req.path,
      limitType: 'order',
      count: result.count,
      limit: ORDER_RATE_LIMIT,
      userId: req.user?.id,
    });

    res.setHeader('Retry-After', ORDER_WINDOW_SECONDS);
    res.status(429).json({
      error: {
        code: 'ORDER_RATE_LIMIT_EXCEEDED',
        message: '訂單建立次數超過限制（10 次/小時），需要額外驗證',
        requiresAdditionalVerification: true,
        retryAfter: ORDER_WINDOW_SECONDS,
        timestamp: new Date().toISOString(),
      },
    });
    return;
  }

  next();
}

// ─── Internal Helpers ─────────────────────────────────────────────────────────

/**
 * Build a standardised 429 rate limit error response body.
 */
function buildRateLimitErrorResponse(code: string, message: string, retryAfter: number) {
  return {
    error: {
      code,
      message,
      retryAfter,
      timestamp: new Date().toISOString(),
    },
  };
}

/**
 * Promisified delay helper.
 */
function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

// ─── Exported Constants (for testing and configuration) ───────────────────────

export const RATE_LIMIT_CONFIG = {
  IP_RATE_LIMIT_UNAUTHENTICATED,
  IP_RATE_LIMIT_AUTHENTICATED,
  IP_BLOCK_DURATION_SECONDS,
  LOGIN_RATE_LIMIT,
  LOGIN_WINDOW_SECONDS,
  LOGIN_DELAY_MS,
  ORDER_RATE_LIMIT,
  ORDER_WINDOW_SECONDS,
  DEFAULT_WINDOW_SECONDS,
} as const;
