/**
 * Tests for Authorization Middleware
 *
 * Unit tests and property-based tests (Property 16) for:
 * - authenticate middleware
 * - requireRole middleware (Requirement 2.2)
 * - requireOwnership middleware (Requirements 2.3, 2.4)
 * - Audit logging of authorization failures (Requirement 2.6)
 *
 * **Validates: Requirements 2.2, 2.3, 2.4, 2.6**
 */

import { Request, Response, NextFunction } from 'express';
import * as fc from 'fast-check';
import {
  authenticate,
  requireRole,
  requireOwnership,
  UserRole,
  AuthenticatedUser,
} from './authorization.middleware';
import { TokenGenerator } from '../utils/token-generator.js';
import { logAuditEvent } from '../utils/audit-logger.js';

// ─── Mocks ────────────────────────────────────────────────────────────────────

jest.mock('../utils/token-generator', () => ({
  TokenGenerator: {
    verifyAccessToken: jest.fn(),
  },
}));

jest.mock('../utils/audit-logger', () => ({
  logAuditEvent: jest.fn().mockResolvedValue(undefined),
}));

// ─── Helpers ──────────────────────────────────────────────────────────────────

function makeRequest(overrides: Partial<Request> = {}): Partial<Request> {
  return {
    headers: {},
    cookies: {},
    socket: { remoteAddress: '127.0.0.1' } as any,
    path: '/test',
    method: 'GET',
    ...overrides,
  };
}

function makeResponse(): Partial<Response> {
  const res: Partial<Response> = {
    status: jest.fn().mockReturnThis(),
    json: jest.fn().mockReturnThis(),
  };
  return res;
}

function makeNext(): NextFunction {
  return jest.fn();
}

function attachUser(req: Partial<Request>, user: AuthenticatedUser): void {
  (req as any).user = user;
}

// ─── authenticate ─────────────────────────────────────────────────────────────

describe('authenticate middleware', () => {
  let consoleErrorSpy: jest.SpyInstance;

  beforeEach(() => {
    jest.clearAllMocks();
    consoleErrorSpy = jest.spyOn(console, 'error').mockImplementation();
  });

  afterEach(() => {
    consoleErrorSpy.mockRestore();
  });

  it('returns 401 when Authorization header is missing', async () => {
    const req = makeRequest({ headers: {} });
    const res = makeResponse();
    const next = makeNext();

    await authenticate(req as Request, res as Response, next);

    expect(res.status).toHaveBeenCalledWith(401);
    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({ error: expect.objectContaining({ code: 'UNAUTHORIZED' }) })
    );
    expect(next).not.toHaveBeenCalled();
  });

  it('returns 401 when Authorization header does not start with Bearer', async () => {
    const req = makeRequest({ headers: { authorization: 'Basic abc123' } });
    const res = makeResponse();
    const next = makeNext();

    await authenticate(req as Request, res as Response, next);

    expect(res.status).toHaveBeenCalledWith(401);
    expect(next).not.toHaveBeenCalled();
  });

  it('returns 401 when token is invalid', async () => {
    (TokenGenerator.verifyAccessToken as jest.Mock).mockImplementation(() => {
      throw new Error('Invalid access token');
    });

    const req = makeRequest({ headers: { authorization: 'Bearer invalid-token' } });
    const res = makeResponse();
    const next = makeNext();

    await authenticate(req as Request, res as Response, next);

    expect(res.status).toHaveBeenCalledWith(401);
    expect(next).not.toHaveBeenCalled();
  });

  it('attaches user to req and calls next() on valid token', async () => {
    const payload = { userId: 'user-1', role: 'buyer', email: 'buyer@example.com' };
    (TokenGenerator.verifyAccessToken as jest.Mock).mockReturnValue(payload);

    const req = makeRequest({ headers: { authorization: 'Bearer valid-token' } });
    const res = makeResponse();
    const next = makeNext();

    await authenticate(req as Request, res as Response, next);

    expect((req as any).user).toEqual({
      userId: 'user-1',
      role: 'buyer',
      email: 'buyer@example.com',
    });
    expect(next).toHaveBeenCalledTimes(1);
    expect(res.status).not.toHaveBeenCalled();
  });

  it('attaches admin user to req on valid admin token', async () => {
    const payload = { userId: 'admin-1', role: 'admin', email: 'admin@example.com' };
    (TokenGenerator.verifyAccessToken as jest.Mock).mockReturnValue(payload);

    const req = makeRequest({ headers: { authorization: 'Bearer admin-token' } });
    const res = makeResponse();
    const next = makeNext();

    await authenticate(req as Request, res as Response, next);

    expect((req as any).user).toEqual({
      userId: 'admin-1',
      role: 'admin',
      email: 'admin@example.com',
    });
    expect(next).toHaveBeenCalledTimes(1);
  });
});

// ─── requireRole ──────────────────────────────────────────────────────────────

describe('requireRole middleware', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('returns 401 when req.user is not set', async () => {
    const req = makeRequest();
    const res = makeResponse();
    const next = makeNext();

    await requireRole(['admin'])(req as Request, res as Response, next);

    expect(res.status).toHaveBeenCalledWith(401);
    expect(next).not.toHaveBeenCalled();
  });

  it('calls next() when user role is in allowedRoles', async () => {
    const req = makeRequest();
    attachUser(req, { userId: 'u1', role: 'buyer', email: 'b@test.com' });
    const res = makeResponse();
    const next = makeNext();

    await requireRole(['buyer', 'seller'])(req as Request, res as Response, next);

    expect(next).toHaveBeenCalledTimes(1);
    expect(res.status).not.toHaveBeenCalled();
  });

  it('returns 403 when user role is not in allowedRoles', async () => {
    const req = makeRequest();
    attachUser(req, { userId: 'u1', role: 'buyer', email: 'b@test.com' });
    const res = makeResponse();
    const next = makeNext();

    await requireRole(['admin'])(req as Request, res as Response, next);

    expect(res.status).toHaveBeenCalledWith(403);
    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({ error: expect.objectContaining({ code: 'FORBIDDEN' }) })
    );
    expect(next).not.toHaveBeenCalled();
  });

  it('logs authorization failure when role is denied (Requirement 2.6)', async () => {
    const req = makeRequest();
    attachUser(req, { userId: 'u1', role: 'seller', email: 's@test.com' });
    const res = makeResponse();
    const next = makeNext();

    await requireRole(['admin'])(req as Request, res as Response, next);

    expect(logAuditEvent).toHaveBeenCalledWith(
      expect.objectContaining({
        userId: 'u1',
        eventType: 'authorization',
        result: 'failure',
        errorCode: 'AUTHORIZATION_DENIED',
      })
    );
  });

  it('allows admin to access admin-only routes', async () => {
    const req = makeRequest();
    attachUser(req, { userId: 'admin-1', role: 'admin', email: 'admin@test.com' });
    const res = makeResponse();
    const next = makeNext();

    await requireRole(['admin'])(req as Request, res as Response, next);

    expect(next).toHaveBeenCalledTimes(1);
    expect(res.status).not.toHaveBeenCalled();
  });

  it('denies buyer from admin-only routes', async () => {
    const req = makeRequest();
    attachUser(req, { userId: 'buyer-1', role: 'buyer', email: 'buyer@test.com' });
    const res = makeResponse();
    const next = makeNext();

    await requireRole(['admin'])(req as Request, res as Response, next);

    expect(res.status).toHaveBeenCalledWith(403);
    expect(next).not.toHaveBeenCalled();
  });

  it('denies seller from buyer-only routes', async () => {
    const req = makeRequest();
    attachUser(req, { userId: 'seller-1', role: 'seller', email: 'seller@test.com' });
    const res = makeResponse();
    const next = makeNext();

    await requireRole(['buyer'])(req as Request, res as Response, next);

    expect(res.status).toHaveBeenCalledWith(403);
    expect(next).not.toHaveBeenCalled();
  });

  it('allows all three roles when all are in allowedRoles', async () => {
    const roles: UserRole[] = ['buyer', 'seller', 'admin'];

    for (const role of roles) {
      const req = makeRequest();
      attachUser(req, { userId: `${role}-1`, role, email: `${role}@test.com` });
      const res = makeResponse();
      const next = makeNext();

      await requireRole(['buyer', 'seller', 'admin'])(req as Request, res as Response, next);

      expect(next).toHaveBeenCalledTimes(1);
      expect(res.status).not.toHaveBeenCalled();
    }
  });
});

// ─── requireOwnership ─────────────────────────────────────────────────────────

describe('requireOwnership middleware', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('returns 401 when req.user is not set', async () => {
    const req = makeRequest();
    const res = makeResponse();
    const next = makeNext();

    await requireOwnership({
      resourceName: 'order',
      getResourceOwnerId: async () => 'owner-1',
    })(req as Request, res as Response, next);

    expect(res.status).toHaveBeenCalledWith(401);
    expect(next).not.toHaveBeenCalled();
  });

  it('allows admin to bypass ownership check', async () => {
    const req = makeRequest();
    attachUser(req, { userId: 'admin-1', role: 'admin', email: 'admin@test.com' });
    const res = makeResponse();
    const next = makeNext();
    const getResourceOwnerId = jest.fn().mockResolvedValue('other-user');

    await requireOwnership({
      resourceName: 'order',
      getResourceOwnerId,
    })(req as Request, res as Response, next);

    expect(next).toHaveBeenCalledTimes(1);
    expect(res.status).not.toHaveBeenCalled();
    // Admin bypasses ownership check — getResourceOwnerId should not be called
    expect(getResourceOwnerId).not.toHaveBeenCalled();
  });

  it('allows buyer to access their own order (Requirement 2.3)', async () => {
    const req = makeRequest();
    attachUser(req, { userId: 'buyer-1', role: 'buyer', email: 'buyer@test.com' });
    const res = makeResponse();
    const next = makeNext();

    await requireOwnership({
      resourceName: 'order',
      getResourceOwnerId: async () => 'buyer-1',
    })(req as Request, res as Response, next);

    expect(next).toHaveBeenCalledTimes(1);
    expect(res.status).not.toHaveBeenCalled();
  });

  it('denies buyer from accessing another buyer\'s order (Requirement 2.3)', async () => {
    const req = makeRequest();
    attachUser(req, { userId: 'buyer-1', role: 'buyer', email: 'buyer@test.com' });
    const res = makeResponse();
    const next = makeNext();

    await requireOwnership({
      resourceName: 'order',
      getResourceOwnerId: async () => 'buyer-2', // Different owner
    })(req as Request, res as Response, next);

    expect(res.status).toHaveBeenCalledWith(403);
    expect(next).not.toHaveBeenCalled();
  });

  it('allows seller to modify their own product (Requirement 2.4)', async () => {
    const req = makeRequest();
    attachUser(req, { userId: 'seller-1', role: 'seller', email: 'seller@test.com' });
    const res = makeResponse();
    const next = makeNext();

    await requireOwnership({
      resourceName: 'product',
      getResourceOwnerId: async () => 'seller-1',
    })(req as Request, res as Response, next);

    expect(next).toHaveBeenCalledTimes(1);
    expect(res.status).not.toHaveBeenCalled();
  });

  it('denies seller from modifying another seller\'s product (Requirement 2.4)', async () => {
    const req = makeRequest();
    attachUser(req, { userId: 'seller-1', role: 'seller', email: 'seller@test.com' });
    const res = makeResponse();
    const next = makeNext();

    await requireOwnership({
      resourceName: 'product',
      getResourceOwnerId: async () => 'seller-2', // Different owner
    })(req as Request, res as Response, next);

    expect(res.status).toHaveBeenCalledWith(403);
    expect(next).not.toHaveBeenCalled();
  });

  it('returns 403 (not 404) when resource is not found — avoids leaking existence', async () => {
    const req = makeRequest();
    attachUser(req, { userId: 'buyer-1', role: 'buyer', email: 'buyer@test.com' });
    const res = makeResponse();
    const next = makeNext();

    await requireOwnership({
      resourceName: 'order',
      getResourceOwnerId: async () => null, // Resource not found
    })(req as Request, res as Response, next);

    expect(res.status).toHaveBeenCalledWith(403);
    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({ error: expect.objectContaining({ code: 'FORBIDDEN' }) })
    );
    expect(next).not.toHaveBeenCalled();
  });

  it('returns 403 when getResourceOwnerId returns undefined', async () => {
    const req = makeRequest();
    attachUser(req, { userId: 'buyer-1', role: 'buyer', email: 'buyer@test.com' });
    const res = makeResponse();
    const next = makeNext();

    await requireOwnership({
      resourceName: 'order',
      getResourceOwnerId: async () => undefined,
    })(req as Request, res as Response, next);

    expect(res.status).toHaveBeenCalledWith(403);
    expect(next).not.toHaveBeenCalled();
  });

  it('logs authorization failure when ownership check fails (Requirement 2.6)', async () => {
    const req = makeRequest();
    attachUser(req, { userId: 'buyer-1', role: 'buyer', email: 'buyer@test.com' });
    const res = makeResponse();
    const next = makeNext();

    await requireOwnership({
      resourceName: 'order',
      getResourceOwnerId: async () => 'buyer-2',
    })(req as Request, res as Response, next);

    expect(logAuditEvent).toHaveBeenCalledWith(
      expect.objectContaining({
        userId: 'buyer-1',
        eventType: 'authorization',
        result: 'failure',
        errorCode: 'AUTHORIZATION_DENIED',
        resource: 'order',
      })
    );
  });

  it('logs authorization failure when resource is not found (Requirement 2.6)', async () => {
    const req = makeRequest();
    attachUser(req, { userId: 'buyer-1', role: 'buyer', email: 'buyer@test.com' });
    const res = makeResponse();
    const next = makeNext();

    await requireOwnership({
      resourceName: 'order',
      getResourceOwnerId: async () => null,
    })(req as Request, res as Response, next);

    expect(logAuditEvent).toHaveBeenCalledWith(
      expect.objectContaining({
        userId: 'buyer-1',
        eventType: 'authorization',
        result: 'failure',
        errorCode: 'AUTHORIZATION_DENIED',
      })
    );
  });

  it('returns 403 and logs when getResourceOwnerId throws an error', async () => {
    const consoleErrorSpy = jest.spyOn(console, 'error').mockImplementation();
    const req = makeRequest();
    attachUser(req, { userId: 'buyer-1', role: 'buyer', email: 'buyer@test.com' });
    const res = makeResponse();
    const next = makeNext();

    await requireOwnership({
      resourceName: 'order',
      getResourceOwnerId: async () => {
        throw new Error('Database error');
      },
    })(req as Request, res as Response, next);

    expect(res.status).toHaveBeenCalledWith(403);
    expect(next).not.toHaveBeenCalled();
    expect(logAuditEvent).toHaveBeenCalled();
    consoleErrorSpy.mockRestore();
  });
});

// ─── Property-Based Tests: Property 16 ───────────────────────────────────────

/**
 * Property 16: Resource Access Authorization Check
 *
 * For any user attempting to access a resource, the system should verify
 * whether the user has access rights to that resource, and deny unauthorized access.
 *
 * **Validates: Requirements 2.2, 2.3, 2.4**
 */
describe('Property 16: Resource Access Authorization Check', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  /**
   * Property 16a: requireRole — role authorization is consistent
   *
   * For any user with role R and any set of allowed roles A:
   * - If R ∈ A → access is granted (next() called, no 403)
   * - If R ∉ A → access is denied (403 returned, next() not called)
   *
   * **Validates: Requirements 2.2**
   */
  it('Property 16a: requireRole grants access iff user role is in allowedRoles', async () => {
    await fc.assert(
      fc.asyncProperty(
        // Arbitrary user role
        fc.constantFrom<UserRole>('buyer', 'seller', 'admin'),
        // Arbitrary non-empty subset of roles as the allowed list
        fc.subarray(['buyer', 'seller', 'admin'] as UserRole[], { minLength: 1 }),
        async (userRole, allowedRoles) => {
          const req = makeRequest();
          attachUser(req, { userId: 'user-1', role: userRole, email: 'u@test.com' });
          const res = makeResponse();
          const next = makeNext();

          await requireRole(allowedRoles)(req as Request, res as Response, next);

          const shouldAllow = allowedRoles.includes(userRole);

          if (shouldAllow) {
            expect(next).toHaveBeenCalledTimes(1);
            expect(res.status).not.toHaveBeenCalled();
          } else {
            expect(res.status).toHaveBeenCalledWith(403);
            expect(next).not.toHaveBeenCalled();
          }
        }
      ),
      { numRuns: 100 }
    );
  });

  /**
   * Property 16b: requireOwnership — ownership check is consistent
   *
   * For any non-admin user with ID U and resource owned by O:
   * - If U === O → access is granted
   * - If U !== O → access is denied (403)
   *
   * **Validates: Requirements 2.3, 2.4**
   */
  it('Property 16b: requireOwnership grants access iff user owns the resource', async () => {
    await fc.assert(
      fc.asyncProperty(
        // Non-admin user role
        fc.constantFrom<UserRole>('buyer', 'seller'),
        // User ID (UUID-like string)
        fc.uuid(),
        // Resource owner ID (UUID-like string)
        fc.uuid(),
        async (role, userId, ownerId) => {
          const req = makeRequest();
          attachUser(req, { userId, role, email: `${userId}@test.com` });
          const res = makeResponse();
          const next = makeNext();

          await requireOwnership({
            resourceName: 'resource',
            getResourceOwnerId: async () => ownerId,
          })(req as Request, res as Response, next);

          const shouldAllow = userId === ownerId;

          if (shouldAllow) {
            expect(next).toHaveBeenCalledTimes(1);
            expect(res.status).not.toHaveBeenCalled();
          } else {
            expect(res.status).toHaveBeenCalledWith(403);
            expect(next).not.toHaveBeenCalled();
          }
        }
      ),
      { numRuns: 200 }
    );
  });

  /**
   * Property 16c: Admin always bypasses ownership check
   *
   * For any admin user and any resource owner, access is always granted.
   *
   * **Validates: Requirements 2.2**
   */
  it('Property 16c: admin always bypasses ownership check regardless of resource owner', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.uuid(), // admin user ID
        fc.uuid(), // resource owner ID (different from admin)
        async (adminId, ownerId) => {
          const req = makeRequest();
          attachUser(req, { userId: adminId, role: 'admin', email: 'admin@test.com' });
          const res = makeResponse();
          const next = makeNext();

          await requireOwnership({
            resourceName: 'resource',
            getResourceOwnerId: async () => ownerId,
          })(req as Request, res as Response, next);

          // Admin always gets access
          expect(next).toHaveBeenCalledTimes(1);
          expect(res.status).not.toHaveBeenCalled();
        }
      ),
      { numRuns: 50 }
    );
  });

  /**
   * Property 16d: Authorization failures are always logged (Requirement 2.6)
   *
   * For any non-admin user denied access (role mismatch or ownership mismatch),
   * an audit log entry must be created.
   *
   * **Validates: Requirement 2.6**
   */
  it('Property 16d: every authorization denial is logged to the audit log', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.constantFrom<UserRole>('buyer', 'seller'),
        fc.uuid(), // user ID
        fc.uuid(), // different owner ID
        async (role, userId, ownerId) => {
          // Ensure userId !== ownerId to guarantee denial
          fc.pre(userId !== ownerId);

          jest.clearAllMocks();

          const req = makeRequest();
          attachUser(req, { userId, role, email: `${userId}@test.com` });
          const res = makeResponse();
          const next = makeNext();

          await requireOwnership({
            resourceName: 'order',
            getResourceOwnerId: async () => ownerId,
          })(req as Request, res as Response, next);

          // Audit log must have been called with a failure event
          expect(logAuditEvent).toHaveBeenCalledWith(
            expect.objectContaining({
              userId,
              eventType: 'authorization',
              result: 'failure',
              errorCode: 'AUTHORIZATION_DENIED',
            })
          );
        }
      ),
      { numRuns: 100 }
    );
  });

  /**
   * Property 16e: Missing resource always returns 403 (not 404)
   *
   * For any non-admin user accessing a non-existent resource,
   * the response must be 403 (not 404) to avoid leaking resource existence.
   *
   * **Validates: Requirements 2.3, 2.4 (information non-disclosure)**
   */
  it('Property 16e: missing resource always returns 403 to avoid leaking existence', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.constantFrom<UserRole>('buyer', 'seller'),
        fc.uuid(),
        async (role, userId) => {
          const req = makeRequest();
          attachUser(req, { userId, role, email: `${userId}@test.com` });
          const res = makeResponse();
          const next = makeNext();

          await requireOwnership({
            resourceName: 'order',
            getResourceOwnerId: async () => null, // Resource not found
          })(req as Request, res as Response, next);

          expect(res.status).toHaveBeenCalledWith(403);
          expect(next).not.toHaveBeenCalled();
          // Must NOT return 404
          expect(res.status).not.toHaveBeenCalledWith(404);
        }
      ),
      { numRuns: 50 }
    );
  });

  /**
   * Property 16f: requireRole with empty allowedRoles always denies access
   *
   * For any user role, if allowedRoles is empty, access must always be denied.
   *
   * **Validates: Requirements 2.2**
   */
  it('Property 16f: empty allowedRoles always denies access for any role', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.constantFrom<UserRole>('buyer', 'seller', 'admin'),
        async (role) => {
          const req = makeRequest();
          attachUser(req, { userId: 'user-1', role, email: 'u@test.com' });
          const res = makeResponse();
          const next = makeNext();

          await requireRole([])(req as Request, res as Response, next);

          expect(res.status).toHaveBeenCalledWith(403);
          expect(next).not.toHaveBeenCalled();
        }
      ),
      { numRuns: 30 }
    );
  });
});
