/**
 * Tests for Rate Limiter Middleware
 *
 * Requirements:
 * - 5.1: Block IP for 10 minutes when > 100 requests/min from single IP
 * - 5.2: Delay response 5 seconds when > 5 login attempts/min
 * - 5.3: Require additional verification when > 10 orders/hour
 * - 5.4: Log all rate-limited requests to Audit_Log
 * - 5.5: Raise limit to 200 req/min for authenticated users
 *
 * **Validates: Requirements 5.1, 5.2, 5.3, 5.4, 5.5**
 */

import type { Request, Response, NextFunction } from 'express';
import {
  ipRateLimiter,
  loginRateLimiter,
  orderCreationRateLimiter,
  extractIpAddress,
  checkRateLimit,
  isIpBlocked,
  blockIpAddress,
  logRateLimitedRequest,
  RATE_LIMIT_CONFIG,
  type AuthenticatedRequest,
} from './rate.limiter.js';
import { getRedisClient, isRedisConnected } from '../cache/redis.client.js';

// ─── Mocks ────────────────────────────────────────────────────────────────────

jest.mock('../cache/redis.client');

const mockIsRedisConnected = isRedisConnected as jest.MockedFunction<typeof isRedisConnected>;
const mockGetRedisClient = getRedisClient as jest.MockedFunction<typeof getRedisClient>;

// ─── Redis Client Mock ────────────────────────────────────────────────────────

interface MockRedisClient {
  incr: jest.Mock;
  expire: jest.Mock;
  ttl: jest.Mock;
  exists: jest.Mock;
  set: jest.Mock;
}

function createMockRedisClient(overrides: Partial<MockRedisClient> = {}): MockRedisClient {
  return {
    incr: jest.fn().mockResolvedValue(1),
    expire: jest.fn().mockResolvedValue(1),
    ttl: jest.fn().mockResolvedValue(60),
    exists: jest.fn().mockResolvedValue(0),
    set: jest.fn().mockResolvedValue('OK'),
    ...overrides,
  };
}

// ─── Request / Response Helpers ───────────────────────────────────────────────

function makeReq(overrides: Partial<{
  method: string;
  path: string;
  headers: Record<string, string>;
  socket: { remoteAddress: string };
  user: { id: string; role?: string };
}> = {}): AuthenticatedRequest {
  const {
    method = 'GET',
    path = '/test',
    headers = {},
    socket = { remoteAddress: '127.0.0.1' },
    user,
  } = overrides;

  return {
    method,
    path,
    headers,
    socket,
    user,
  } as unknown as AuthenticatedRequest;
}

interface ResMock {
  res: Response;
  statusCode: () => number;
  body: () => unknown;
  headers: () => Record<string, string | number>;
}

function makeRes(): ResMock {
  let _statusCode = 200;
  let _body: unknown = undefined;
  const _headers: Record<string, string | number> = {};

  const res = {
    status(code: number) {
      _statusCode = code;
      return res;
    },
    json(data: unknown) {
      _body = data;
      return res;
    },
    setHeader(name: string, value: string | number) {
      _headers[name.toLowerCase()] = value;
      return res;
    },
  } as unknown as Response;

  return {
    res,
    statusCode: () => _statusCode,
    body: () => _body,
    headers: () => _headers,
  };
}

// ─── extractIpAddress ─────────────────────────────────────────────────────────

describe('extractIpAddress', () => {
  it('returns socket remote address when no X-Forwarded-For header', () => {
    const req = makeReq({ socket: { remoteAddress: '192.168.1.1' } });
    expect(extractIpAddress(req as Request)).toBe('192.168.1.1');
  });

  it('returns first IP from X-Forwarded-For header', () => {
    const req = makeReq({
      headers: { 'x-forwarded-for': '10.0.0.1, 10.0.0.2, 10.0.0.3' },
    });
    expect(extractIpAddress(req as Request)).toBe('10.0.0.1');
  });

  it('trims whitespace from X-Forwarded-For IP', () => {
    const req = makeReq({
      headers: { 'x-forwarded-for': '  203.0.113.1  , 10.0.0.1' },
    });
    expect(extractIpAddress(req as Request)).toBe('203.0.113.1');
  });

  it('falls back to 127.0.0.1 when socket has no remoteAddress', () => {
    const req = { headers: {}, socket: {} } as unknown as Request;
    expect(extractIpAddress(req)).toBe('127.0.0.1');
  });
});

// ─── checkRateLimit ───────────────────────────────────────────────────────────

describe('checkRateLimit', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockIsRedisConnected.mockReturnValue(true);
  });

  it('allows request when count is within limit', async () => {
    const mockClient = createMockRedisClient({ incr: jest.fn().mockResolvedValue(1) });
    mockGetRedisClient.mockReturnValue(mockClient as never);

    const result = await checkRateLimit('test:key', 10, 60);

    expect(result.allowed).toBe(true);
    expect(result.count).toBe(1);
    expect(result.remaining).toBe(9);
  });

  it('blocks request when count exceeds limit', async () => {
    const mockClient = createMockRedisClient({ incr: jest.fn().mockResolvedValue(11) });
    mockGetRedisClient.mockReturnValue(mockClient as never);

    const result = await checkRateLimit('test:key', 10, 60);

    expect(result.allowed).toBe(false);
    expect(result.count).toBe(11);
    expect(result.remaining).toBe(0);
  });

  it('blocks request when count equals limit + 1', async () => {
    const mockClient = createMockRedisClient({ incr: jest.fn().mockResolvedValue(101) });
    mockGetRedisClient.mockReturnValue(mockClient as never);

    const result = await checkRateLimit('test:key', 100, 60);

    expect(result.allowed).toBe(false);
  });

  it('allows request when count equals limit exactly', async () => {
    const mockClient = createMockRedisClient({ incr: jest.fn().mockResolvedValue(100) });
    mockGetRedisClient.mockReturnValue(mockClient as never);

    const result = await checkRateLimit('test:key', 100, 60);

    expect(result.allowed).toBe(true);
    expect(result.remaining).toBe(0);
  });

  it('sets TTL on first request (count === 1)', async () => {
    const mockClient = createMockRedisClient({ incr: jest.fn().mockResolvedValue(1) });
    mockGetRedisClient.mockReturnValue(mockClient as never);

    await checkRateLimit('test:key', 10, 60);

    expect(mockClient.expire).toHaveBeenCalledWith('test:key', 60);
  });

  it('does not set TTL on subsequent requests (count > 1)', async () => {
    const mockClient = createMockRedisClient({ incr: jest.fn().mockResolvedValue(5) });
    mockGetRedisClient.mockReturnValue(mockClient as never);

    await checkRateLimit('test:key', 10, 60);

    expect(mockClient.expire).not.toHaveBeenCalled();
  });

  it('fails open when Redis is not connected', async () => {
    mockIsRedisConnected.mockReturnValue(false);

    const result = await checkRateLimit('test:key', 10, 60);

    expect(result.allowed).toBe(true);
    expect(result.count).toBe(0);
    expect(result.remaining).toBe(10);
  });

  it('fails open when Redis throws an error', async () => {
    const mockClient = createMockRedisClient({
      incr: jest.fn().mockRejectedValue(new Error('Redis connection error')),
    });
    mockGetRedisClient.mockReturnValue(mockClient as never);

    const result = await checkRateLimit('test:key', 10, 60);

    expect(result.allowed).toBe(true);
  });
});

// ─── isIpBlocked / blockIpAddress ────────────────────────────────────────────

describe('isIpBlocked', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockIsRedisConnected.mockReturnValue(true);
  });

  it('returns true when IP is blocked', async () => {
    const mockClient = createMockRedisClient({ exists: jest.fn().mockResolvedValue(1) });
    mockGetRedisClient.mockReturnValue(mockClient as never);

    const result = await isIpBlocked('192.168.1.1');

    expect(result).toBe(true);
    expect(mockClient.exists).toHaveBeenCalledWith('ratelimit:blocked:192.168.1.1');
  });

  it('returns false when IP is not blocked', async () => {
    const mockClient = createMockRedisClient({ exists: jest.fn().mockResolvedValue(0) });
    mockGetRedisClient.mockReturnValue(mockClient as never);

    const result = await isIpBlocked('192.168.1.1');

    expect(result).toBe(false);
  });

  it('returns false when Redis is not connected', async () => {
    mockIsRedisConnected.mockReturnValue(false);

    const result = await isIpBlocked('192.168.1.1');

    expect(result).toBe(false);
  });
});

describe('blockIpAddress', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockIsRedisConnected.mockReturnValue(true);
  });

  it('sets block key with correct TTL', async () => {
    const mockClient = createMockRedisClient();
    mockGetRedisClient.mockReturnValue(mockClient as never);

    await blockIpAddress('10.0.0.1', 600);

    expect(mockClient.set).toHaveBeenCalledWith(
      'ratelimit:blocked:10.0.0.1',
      '1',
      { EX: 600 },
    );
  });

  it('uses default 10-minute block duration', async () => {
    const mockClient = createMockRedisClient();
    mockGetRedisClient.mockReturnValue(mockClient as never);

    await blockIpAddress('10.0.0.1');

    expect(mockClient.set).toHaveBeenCalledWith(
      'ratelimit:blocked:10.0.0.1',
      '1',
      { EX: 600 },
    );
  });

  it('does nothing when Redis is not connected', async () => {
    mockIsRedisConnected.mockReturnValue(false);

    // Should not throw
    await expect(blockIpAddress('10.0.0.1')).resolves.toBeUndefined();
  });
});

// ─── logRateLimitedRequest ────────────────────────────────────────────────────

describe('logRateLimitedRequest', () => {
  it('logs a structured audit entry to console.warn (Requirement 5.4)', () => {
    const warnSpy = jest.spyOn(console, 'warn').mockImplementation(() => {});

    logRateLimitedRequest({
      ipAddress: '1.2.3.4',
      endpoint: '/api/login',
      limitType: 'login',
      count: 6,
      limit: 5,
      userId: 'user-123',
    });

    expect(warnSpy).toHaveBeenCalledTimes(1);
    const logArg = warnSpy.mock.calls[0][1] as string;
    const parsed = JSON.parse(logArg);

    expect(parsed.eventType).toBe('rate_limit_exceeded');
    expect(parsed.limitType).toBe('login');
    expect(parsed.ipAddress).toBe('1.2.3.4');
    expect(parsed.endpoint).toBe('/api/login');
    expect(parsed.count).toBe(6);
    expect(parsed.limit).toBe(5);
    expect(parsed.userId).toBe('user-123');
    expect(parsed.result).toBe('blocked');
    expect(parsed.timestamp).toBeDefined();

    warnSpy.mockRestore();
  });

  it('logs null userId when not provided', () => {
    const warnSpy = jest.spyOn(console, 'warn').mockImplementation(() => {});

    logRateLimitedRequest({
      ipAddress: '1.2.3.4',
      endpoint: '/api/test',
      limitType: 'ip',
      count: 101,
      limit: 100,
    });

    const logArg = warnSpy.mock.calls[0][1] as string;
    const parsed = JSON.parse(logArg);
    expect(parsed.userId).toBeNull();

    warnSpy.mockRestore();
  });
});

// ─── ipRateLimiter ────────────────────────────────────────────────────────────

describe('ipRateLimiter', () => {
  const next: NextFunction = jest.fn();

  beforeEach(() => {
    jest.clearAllMocks();
    mockIsRedisConnected.mockReturnValue(true);
  });

  it('allows request when under the limit', async () => {
    const mockClient = createMockRedisClient({
      incr: jest.fn().mockResolvedValue(50),
      exists: jest.fn().mockResolvedValue(0),
    });
    mockGetRedisClient.mockReturnValue(mockClient as never);

    const req = makeReq({ socket: { remoteAddress: '1.2.3.4' } });
    const mock = makeRes();

    await ipRateLimiter(req, mock.res, next);

    expect(next).toHaveBeenCalledTimes(1);
    expect(mock.statusCode()).toBe(200);
  });

  it('returns 429 and blocks IP when unauthenticated limit exceeded (Requirement 5.1)', async () => {
    const mockClient = createMockRedisClient({
      incr: jest.fn().mockResolvedValue(101),
      exists: jest.fn().mockResolvedValue(0),
    });
    mockGetRedisClient.mockReturnValue(mockClient as never);

    const req = makeReq({ socket: { remoteAddress: '1.2.3.4' } });
    const mock = makeRes();

    await ipRateLimiter(req, mock.res, next);

    expect(next).not.toHaveBeenCalled();
    expect(mock.statusCode()).toBe(429);

    const body = mock.body() as { error: { code: string } };
    expect(body.error.code).toBe('RATE_LIMIT_EXCEEDED');
  });

  it('uses 200 req/min limit for authenticated users (Requirement 5.5)', async () => {
    const mockClient = createMockRedisClient({
      // Count is 150 — over unauthenticated limit (100) but under authenticated (200)
      incr: jest.fn().mockResolvedValue(150),
      exists: jest.fn().mockResolvedValue(0),
    });
    mockGetRedisClient.mockReturnValue(mockClient as never);

    const req = makeReq({
      socket: { remoteAddress: '1.2.3.4' },
      user: { id: 'user-123' },
    });
    const mock = makeRes();

    await ipRateLimiter(req, mock.res, next);

    // Should be allowed because authenticated limit is 200
    expect(next).toHaveBeenCalledTimes(1);
    expect(mock.statusCode()).toBe(200);
  });

  it('blocks authenticated user at 200 req/min (Requirement 5.5)', async () => {
    const mockClient = createMockRedisClient({
      incr: jest.fn().mockResolvedValue(201),
      exists: jest.fn().mockResolvedValue(0),
    });
    mockGetRedisClient.mockReturnValue(mockClient as never);

    const req = makeReq({
      socket: { remoteAddress: '1.2.3.4' },
      user: { id: 'user-123' },
    });
    const mock = makeRes();

    await ipRateLimiter(req, mock.res, next);

    expect(next).not.toHaveBeenCalled();
    expect(mock.statusCode()).toBe(429);
  });

  it('returns 429 immediately when IP is already blocked (Requirement 5.1)', async () => {
    const mockClient = createMockRedisClient({
      exists: jest.fn().mockResolvedValue(1), // IP is blocked
    });
    mockGetRedisClient.mockReturnValue(mockClient as never);

    const req = makeReq({ socket: { remoteAddress: '1.2.3.4' } });
    const mock = makeRes();

    await ipRateLimiter(req, mock.res, next);

    expect(next).not.toHaveBeenCalled();
    expect(mock.statusCode()).toBe(429);

    const body = mock.body() as { error: { code: string } };
    expect(body.error.code).toBe('IP_BLOCKED');
  });

  it('sets X-RateLimit headers on allowed requests', async () => {
    const mockClient = createMockRedisClient({
      incr: jest.fn().mockResolvedValue(10),
      exists: jest.fn().mockResolvedValue(0),
      ttl: jest.fn().mockResolvedValue(50),
    });
    mockGetRedisClient.mockReturnValue(mockClient as never);

    const req = makeReq({ socket: { remoteAddress: '1.2.3.4' } });
    const mock = makeRes();

    await ipRateLimiter(req, mock.res, next);

    expect(mock.headers()['x-ratelimit-limit']).toBe(100);
    expect(mock.headers()['x-ratelimit-remaining']).toBe(90);
  });

  it('sets Retry-After header when limit exceeded', async () => {
    const mockClient = createMockRedisClient({
      incr: jest.fn().mockResolvedValue(101),
      exists: jest.fn().mockResolvedValue(0),
    });
    mockGetRedisClient.mockReturnValue(mockClient as never);

    const req = makeReq({ socket: { remoteAddress: '1.2.3.4' } });
    const mock = makeRes();

    await ipRateLimiter(req, mock.res, next);

    expect(mock.headers()['retry-after']).toBe(600); // 10 minutes
  });

  it('logs rate-limited request to audit log (Requirement 5.4)', async () => {
    const warnSpy = jest.spyOn(console, 'warn').mockImplementation(() => {});
    const mockClient = createMockRedisClient({
      incr: jest.fn().mockResolvedValue(101),
      exists: jest.fn().mockResolvedValue(0),
    });
    mockGetRedisClient.mockReturnValue(mockClient as never);

    const req = makeReq({ socket: { remoteAddress: '1.2.3.4' } });
    const mock = makeRes();

    await ipRateLimiter(req, mock.res, next);

    expect(warnSpy).toHaveBeenCalled();
    const logArg = warnSpy.mock.calls[0][1] as string;
    const parsed = JSON.parse(logArg);
    expect(parsed.limitType).toBe('ip');

    warnSpy.mockRestore();
  });
});

// ─── loginRateLimiter ─────────────────────────────────────────────────────────

describe('loginRateLimiter', () => {
  const next: NextFunction = jest.fn();

  beforeEach(() => {
    jest.clearAllMocks();
    mockIsRedisConnected.mockReturnValue(true);
    jest.useFakeTimers();
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it('allows login when under the limit', async () => {
    const mockClient = createMockRedisClient({
      incr: jest.fn().mockResolvedValue(3),
    });
    mockGetRedisClient.mockReturnValue(mockClient as never);

    const req = makeReq({ path: '/api/auth/login', socket: { remoteAddress: '1.2.3.4' } });
    const mock = makeRes();

    const promise = loginRateLimiter(req as Request, mock.res, next);
    jest.runAllTimers();
    await promise;

    expect(next).toHaveBeenCalledTimes(1);
    expect(mock.statusCode()).toBe(200);
  });

  it('returns 429 with delay when login limit exceeded (Requirement 5.2)', async () => {
    const mockClient = createMockRedisClient({
      incr: jest.fn().mockResolvedValue(6),
    });
    mockGetRedisClient.mockReturnValue(mockClient as never);

    const req = makeReq({ path: '/api/auth/login', socket: { remoteAddress: '1.2.3.4' } });
    const mock = makeRes();

    // Start the middleware — it will pause at the 5-second delay
    const promise = loginRateLimiter(req as Request, mock.res, next);
    // Advance fake timers to resolve the setTimeout inside delay()
    await jest.runAllTimersAsync();
    await promise;

    expect(next).not.toHaveBeenCalled();
    expect(mock.statusCode()).toBe(429);

    const body = mock.body() as { error: { code: string } };
    expect(body.error.code).toBe('LOGIN_RATE_LIMIT_EXCEEDED');
  }, 10000);

  it('sets X-RateLimit headers', async () => {
    const mockClient = createMockRedisClient({
      incr: jest.fn().mockResolvedValue(2),
    });
    mockGetRedisClient.mockReturnValue(mockClient as never);

    const req = makeReq({ path: '/api/auth/login', socket: { remoteAddress: '1.2.3.4' } });
    const mock = makeRes();

    const promise = loginRateLimiter(req as Request, mock.res, next);
    jest.runAllTimers();
    await promise;

    expect(mock.headers()['x-ratelimit-limit']).toBe(5);
    expect(mock.headers()['x-ratelimit-remaining']).toBe(3);
  });

  it('logs rate-limited login to audit log (Requirement 5.4)', async () => {
    const warnSpy = jest.spyOn(console, 'warn').mockImplementation(() => {});
    const mockClient = createMockRedisClient({
      incr: jest.fn().mockResolvedValue(6),
    });
    mockGetRedisClient.mockReturnValue(mockClient as never);

    const req = makeReq({ path: '/api/auth/login', socket: { remoteAddress: '1.2.3.4' } });
    const mock = makeRes();

    const promise = loginRateLimiter(req as Request, mock.res, next);
    await jest.runAllTimersAsync();
    await promise;

    expect(warnSpy).toHaveBeenCalled();
    const logArg = warnSpy.mock.calls[0][1] as string;
    const parsed = JSON.parse(logArg);
    expect(parsed.limitType).toBe('login');

    warnSpy.mockRestore();
  }, 10000);
});

// ─── orderCreationRateLimiter ─────────────────────────────────────────────────

describe('orderCreationRateLimiter', () => {
  const next: NextFunction = jest.fn();

  beforeEach(() => {
    jest.clearAllMocks();
    mockIsRedisConnected.mockReturnValue(true);
  });

  it('allows order creation when under the limit', async () => {
    const mockClient = createMockRedisClient({
      incr: jest.fn().mockResolvedValue(5),
    });
    mockGetRedisClient.mockReturnValue(mockClient as never);

    const req = makeReq({
      path: '/api/orders',
      socket: { remoteAddress: '1.2.3.4' },
      user: { id: 'user-123' },
    });
    const mock = makeRes();

    await orderCreationRateLimiter(req, mock.res, next);

    expect(next).toHaveBeenCalledTimes(1);
    expect(mock.statusCode()).toBe(200);
  });

  it('returns 429 with additional verification flag when order limit exceeded (Requirement 5.3)', async () => {
    const mockClient = createMockRedisClient({
      incr: jest.fn().mockResolvedValue(11),
    });
    mockGetRedisClient.mockReturnValue(mockClient as never);

    const req = makeReq({
      path: '/api/orders',
      socket: { remoteAddress: '1.2.3.4' },
      user: { id: 'user-123' },
    });
    const mock = makeRes();

    await orderCreationRateLimiter(req, mock.res, next);

    expect(next).not.toHaveBeenCalled();
    expect(mock.statusCode()).toBe(429);

    const body = mock.body() as { error: { code: string; requiresAdditionalVerification: boolean } };
    expect(body.error.code).toBe('ORDER_RATE_LIMIT_EXCEEDED');
    expect(body.error.requiresAdditionalVerification).toBe(true);
  });

  it('uses user ID as identifier for authenticated users', async () => {
    const mockClient = createMockRedisClient({
      incr: jest.fn().mockResolvedValue(1),
    });
    mockGetRedisClient.mockReturnValue(mockClient as never);

    const req = makeReq({
      path: '/api/orders',
      socket: { remoteAddress: '1.2.3.4' },
      user: { id: 'user-abc' },
    });
    const mock = makeRes();

    await orderCreationRateLimiter(req, mock.res, next);

    // Key should use user ID, not IP
    expect(mockClient.incr).toHaveBeenCalledWith('ratelimit:user-abc:order_creation');
  });

  it('falls back to IP for unauthenticated users', async () => {
    const mockClient = createMockRedisClient({
      incr: jest.fn().mockResolvedValue(1),
    });
    mockGetRedisClient.mockReturnValue(mockClient as never);

    const req = makeReq({
      path: '/api/orders',
      socket: { remoteAddress: '5.6.7.8' },
      // No user
    });
    const mock = makeRes();

    await orderCreationRateLimiter(req, mock.res, next);

    expect(mockClient.incr).toHaveBeenCalledWith('ratelimit:5.6.7.8:order_creation');
  });

  it('sets X-RateLimit headers', async () => {
    const mockClient = createMockRedisClient({
      incr: jest.fn().mockResolvedValue(3),
    });
    mockGetRedisClient.mockReturnValue(mockClient as never);

    const req = makeReq({
      path: '/api/orders',
      socket: { remoteAddress: '1.2.3.4' },
      user: { id: 'user-123' },
    });
    const mock = makeRes();

    await orderCreationRateLimiter(req, mock.res, next);

    expect(mock.headers()['x-ratelimit-limit']).toBe(10);
    expect(mock.headers()['x-ratelimit-remaining']).toBe(7);
  });

  it('logs rate-limited order creation to audit log (Requirement 5.4)', async () => {
    const warnSpy = jest.spyOn(console, 'warn').mockImplementation(() => {});
    const mockClient = createMockRedisClient({
      incr: jest.fn().mockResolvedValue(11),
    });
    mockGetRedisClient.mockReturnValue(mockClient as never);

    const req = makeReq({
      path: '/api/orders',
      socket: { remoteAddress: '1.2.3.4' },
      user: { id: 'user-123' },
    });
    const mock = makeRes();

    await orderCreationRateLimiter(req, mock.res, next);

    expect(warnSpy).toHaveBeenCalled();
    const logArg = warnSpy.mock.calls[0][1] as string;
    const parsed = JSON.parse(logArg);
    expect(parsed.limitType).toBe('order');
    expect(parsed.userId).toBe('user-123');

    warnSpy.mockRestore();
  });
});

// ─── RATE_LIMIT_CONFIG ────────────────────────────────────────────────────────

describe('RATE_LIMIT_CONFIG', () => {
  it('exports correct configuration values', () => {
    expect(RATE_LIMIT_CONFIG.IP_RATE_LIMIT_UNAUTHENTICATED).toBe(100);
    expect(RATE_LIMIT_CONFIG.IP_RATE_LIMIT_AUTHENTICATED).toBe(200);
    expect(RATE_LIMIT_CONFIG.IP_BLOCK_DURATION_SECONDS).toBe(600);
    expect(RATE_LIMIT_CONFIG.LOGIN_RATE_LIMIT).toBe(5);
    expect(RATE_LIMIT_CONFIG.LOGIN_WINDOW_SECONDS).toBe(60);
    expect(RATE_LIMIT_CONFIG.LOGIN_DELAY_MS).toBe(5000);
    expect(RATE_LIMIT_CONFIG.ORDER_RATE_LIMIT).toBe(10);
    expect(RATE_LIMIT_CONFIG.ORDER_WINDOW_SECONDS).toBe(3600);
  });
});
