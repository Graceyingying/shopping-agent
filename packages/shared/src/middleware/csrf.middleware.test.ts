/**
 * Tests for CSRF Protection Middleware
 *
 * Requirements:
 * - 4.1: Generate unique CSRF Token when user loads a page with a form
 * - 4.2: Validate CSRF Token when user submits a form
 * - 4.3: Reject request and return 403 if CSRF Token is invalid or missing
 * - 4.4: Generate different CSRF Token for each Session
 * - 4.5: Invalidate all related CSRF Tokens when Session expires
 *
 * **Validates: Requirements 4.1, 4.2, 4.3, 4.4, 4.5**
 */

import type { Request, Response, NextFunction } from 'express';
import { generateCsrfToken, csrfProtection, injectCsrfToken } from './csrf.middleware.js';
import { getSession, updateSession } from '../cache/session.manager.js';

// ─── Mocks ────────────────────────────────────────────────────────────────────

jest.mock('../cache/session.manager');

const mockGetSession = getSession as jest.MockedFunction<typeof getSession>;
const mockUpdateSession = updateSession as jest.MockedFunction<typeof updateSession>;

// ─── Test Helpers ─────────────────────────────────────────────────────────────

function makeReq(overrides: Partial<{
  method: string;
  headers: Record<string, string>;
  body: Record<string, unknown>;
  cookies: Record<string, string>;
}>= {}): Request {
  const { method = 'GET', headers = {}, body = {}, cookies = {} } = overrides;

  // Build cookie header string from cookies object
  const cookieParts = Object.entries(cookies).map(
    ([k, v]) => `${k}=${encodeURIComponent(v)}`
  );
  const cookieHeader = cookieParts.length > 0 ? cookieParts.join('; ') : undefined;

  return {
    method,
    headers: {
      ...(cookieHeader ? { cookie: cookieHeader } : {}),
      ...headers,
    },
    body,
  } as unknown as Request;
}

interface ResMock {
  res: Response;
  statusCode: () => number;
  body: () => unknown;
  headers: () => Record<string, string>;
}

function makeRes(): ResMock {
  let _statusCode = 200;
  let _body: unknown = undefined;
  const _headers: Record<string, string> = {};

  const res = {
    status(code: number) {
      _statusCode = code;
      return res;
    },
    json(data: unknown) {
      _body = data;
      return res;
    },
    setHeader(name: string, value: string) {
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

function makeSession(csrfToken = 'valid-csrf-token-abc123') {
  return {
    userId: 'user-123',
    role: 'buyer',
    ipAddress: '127.0.0.1',
    userAgent: 'Jest',
    createdAt: Date.now(),
    lastActivity: Date.now(),
    csrfToken,
  };
}

// ─── generateCsrfToken Unit Tests ─────────────────────────────────────────────

describe('generateCsrfToken', () => {
  it('returns a non-empty string', () => {
    const token = generateCsrfToken();
    expect(typeof token).toBe('string');
    expect(token.length).toBeGreaterThan(0);
  });

  it('returns a 64-character hex string (256 bits = 32 bytes)', () => {
    const token = generateCsrfToken();
    expect(token).toHaveLength(64);
    expect(token).toMatch(/^[0-9a-f]{64}$/);
  });

  it('generates unique tokens on each call (Requirement 4.4)', () => {
    const tokens = new Set(Array.from({ length: 20 }, () => generateCsrfToken()));
    // All 20 tokens should be unique
    expect(tokens.size).toBe(20);
  });

  it('generates tokens with sufficient entropy (at least 128 bits)', () => {
    // 32 bytes = 256 bits > 128 bits minimum
    const token = generateCsrfToken();
    const byteLength = token.length / 2; // hex chars → bytes
    expect(byteLength).toBeGreaterThanOrEqual(16); // 16 bytes = 128 bits
  });
});

// ─── csrfProtection — Safe Methods ───────────────────────────────────────────

describe('csrfProtection — safe methods bypass CSRF check', () => {
  const next: NextFunction = jest.fn();

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it.each(['GET', 'HEAD', 'OPTIONS', 'TRACE'])(
    '%s request calls next() without validation',
    async (method) => {
      mockGetSession.mockResolvedValue(null);
      const req = makeReq({ method });
      const mock = makeRes();

      await csrfProtection(req, mock.res, next);

      expect(next).toHaveBeenCalledTimes(1);
      expect(mock.statusCode()).toBe(200); // no error response
    }
  );

  it('GET request sets X-CSRF-Token header when session exists', async () => {
    const session = makeSession('my-csrf-token');
    mockGetSession.mockResolvedValue(session);

    const req = makeReq({
      method: 'GET',
      cookies: { sessionId: 'sess-abc' },
    });
    const mock = makeRes();

    await csrfProtection(req, mock.res, next);

    expect(next).toHaveBeenCalledTimes(1);
    expect(mock.headers()['x-csrf-token']).toBe('my-csrf-token');
  });

  it('GET request calls next() even when session does not exist', async () => {
    mockGetSession.mockResolvedValue(null);

    const req = makeReq({ method: 'GET', cookies: { sessionId: 'missing-sess' } });
    const mock = makeRes();

    await csrfProtection(req, mock.res, next);

    expect(next).toHaveBeenCalledTimes(1);
  });
});

// ─── csrfProtection — Unsafe Methods ─────────────────────────────────────────

describe('csrfProtection — unsafe methods require valid token', () => {
  const next: NextFunction = jest.fn();

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it.each(['POST', 'PUT', 'DELETE', 'PATCH'])(
    '%s with valid token calls next() (Requirement 4.2)',
    async (method) => {
      const session = makeSession('valid-token-xyz');
      mockGetSession.mockResolvedValue(session);

      const req = makeReq({
        method,
        cookies: { sessionId: 'sess-123' },
        headers: { 'x-csrf-token': 'valid-token-xyz' },
      });
      const mock = makeRes();

      await csrfProtection(req, mock.res, next);

      expect(next).toHaveBeenCalledTimes(1);
      expect(mock.statusCode()).toBe(200);
    }
  );

  it('POST with valid token in body field calls next()', async () => {
    const session = makeSession('body-token-abc');
    mockGetSession.mockResolvedValue(session);

    const req = makeReq({
      method: 'POST',
      cookies: { sessionId: 'sess-123' },
      body: { _csrf: 'body-token-abc', name: 'test' },
    });
    const mock = makeRes();

    await csrfProtection(req, mock.res, next);

    expect(next).toHaveBeenCalledTimes(1);
  });

  it('POST with missing token returns 403 (Requirement 4.3)', async () => {
    const session = makeSession('valid-token');
    mockGetSession.mockResolvedValue(session);

    const req = makeReq({
      method: 'POST',
      cookies: { sessionId: 'sess-123' },
      // No CSRF token in headers or body
    });
    const mock = makeRes();

    await csrfProtection(req, mock.res, next);

    expect(next).not.toHaveBeenCalled();
    expect(mock.statusCode()).toBe(403);
  });

  it('POST with invalid token returns 403 (Requirement 4.3)', async () => {
    const session = makeSession('correct-token');
    mockGetSession.mockResolvedValue(session);

    const req = makeReq({
      method: 'POST',
      cookies: { sessionId: 'sess-123' },
      headers: { 'x-csrf-token': 'wrong-token' },
    });
    const mock = makeRes();

    await csrfProtection(req, mock.res, next);

    expect(next).not.toHaveBeenCalled();
    expect(mock.statusCode()).toBe(403);
  });

  it('POST without session cookie returns 403', async () => {
    const req = makeReq({
      method: 'POST',
      headers: { 'x-csrf-token': 'some-token' },
      // No sessionId cookie
    });
    const mock = makeRes();

    await csrfProtection(req, mock.res, next);

    expect(next).not.toHaveBeenCalled();
    expect(mock.statusCode()).toBe(403);
  });

  it('POST with expired/missing session returns 403 (Requirement 4.5)', async () => {
    // Session expired — Redis returns null
    mockGetSession.mockResolvedValue(null);

    const req = makeReq({
      method: 'POST',
      cookies: { sessionId: 'expired-sess' },
      headers: { 'x-csrf-token': 'some-token' },
    });
    const mock = makeRes();

    await csrfProtection(req, mock.res, next);

    expect(next).not.toHaveBeenCalled();
    expect(mock.statusCode()).toBe(403);
  });

  it('POST with valid token sets X-CSRF-Token response header', async () => {
    const session = makeSession('echo-token');
    mockGetSession.mockResolvedValue(session);

    const req = makeReq({
      method: 'POST',
      cookies: { sessionId: 'sess-123' },
      headers: { 'x-csrf-token': 'echo-token' },
    });
    const mock = makeRes();

    await csrfProtection(req, mock.res, next);

    expect(mock.headers()['x-csrf-token']).toBe('echo-token');
  });

  it('invalid token returns error body with CSRF_TOKEN_INVALID code', async () => {
    const session = makeSession('correct-token');
    mockGetSession.mockResolvedValue(session);

    const req = makeReq({
      method: 'POST',
      cookies: { sessionId: 'sess-123' },
      headers: { 'x-csrf-token': 'wrong-token' },
    });
    const mock = makeRes();

    await csrfProtection(req, mock.res, next);

    const body = mock.body() as { error: { code: string } };
    expect(body.error.code).toBe('CSRF_TOKEN_INVALID');
  });

  it('missing token returns error body with CSRF_TOKEN_MISSING code', async () => {
    const session = makeSession('correct-token');
    mockGetSession.mockResolvedValue(session);

    const req = makeReq({
      method: 'POST',
      cookies: { sessionId: 'sess-123' },
    });
    const mock = makeRes();

    await csrfProtection(req, mock.res, next);

    const body = mock.body() as { error: { code: string } };
    expect(body.error.code).toBe('CSRF_TOKEN_MISSING');
  });

  it('session ID can be provided via x-session-id header', async () => {
    const session = makeSession('header-session-token');
    mockGetSession.mockResolvedValue(session);

    const req = makeReq({
      method: 'POST',
      headers: {
        'x-session-id': 'sess-via-header',
        'x-csrf-token': 'header-session-token',
      },
    });
    const mock = makeRes();

    await csrfProtection(req, mock.res, next);

    expect(next).toHaveBeenCalledTimes(1);
    expect(mockGetSession).toHaveBeenCalledWith('sess-via-header');
  });
});

// ─── Token is tied to session ─────────────────────────────────────────────────

describe('CSRF token is tied to session (Requirement 4.4)', () => {
  const next: NextFunction = jest.fn();

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('different sessions have different CSRF tokens', async () => {
    const session1 = makeSession('token-for-session-1');
    const session2 = makeSession('token-for-session-2');

    // First request uses session 1
    mockGetSession.mockResolvedValueOnce(session1);
    const req1 = makeReq({
      method: 'POST',
      cookies: { sessionId: 'sess-1' },
      headers: { 'x-csrf-token': 'token-for-session-1' },
    });
    const mock1 = makeRes();
    await csrfProtection(req1, mock1.res, next);
    expect(next).toHaveBeenCalledTimes(1);

    jest.clearAllMocks();

    // Second request uses session 2 — token from session 1 should NOT work
    mockGetSession.mockResolvedValueOnce(session2);
    const req2 = makeReq({
      method: 'POST',
      cookies: { sessionId: 'sess-2' },
      headers: { 'x-csrf-token': 'token-for-session-1' }, // wrong token for session 2
    });
    const mock2 = makeRes();
    await csrfProtection(req2, mock2.res, next);
    expect(next).not.toHaveBeenCalled();
    expect(mock2.statusCode()).toBe(403);
  });
});

// ─── injectCsrfToken ─────────────────────────────────────────────────────────

describe('injectCsrfToken', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('generates a new token and updates the session', async () => {
    const session = makeSession('old-token');
    mockUpdateSession.mockResolvedValue({ ...session, csrfToken: 'new-token' });

    const token = await injectCsrfToken('sess-123');

    expect(token).not.toBeNull();
    expect(typeof token).toBe('string');
    expect(token).toHaveLength(64); // 32 bytes hex
    expect(mockUpdateSession).toHaveBeenCalledWith('sess-123', { csrfToken: token });
  });

  it('returns null when session does not exist', async () => {
    mockUpdateSession.mockResolvedValue(null);

    const token = await injectCsrfToken('non-existent-sess');

    expect(token).toBeNull();
  });
});
