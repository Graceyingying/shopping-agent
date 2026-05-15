/**
 * Step-Up Middleware Unit Tests
 *
 * Tests for requireStepUp middleware.
 *
 * All Redis and audit-logger interactions are mocked.
 */

import request from 'supertest';
import express, { Express, Request, Response } from 'express';

// ─── Mock step-up token utilities ─────────────────────────────────────────────
const mockValidateStepUpToken = jest.fn();

jest.mock('../utils/step-up-token', () => ({
  validateStepUpToken: (...args: any[]) => mockValidateStepUpToken(...args),
  validateAndConsumeStepUpToken: jest.fn(),
  createStepUpToken: jest.fn(),
  revokeStepUpToken: jest.fn(),
  getStepUpTokenTTL: jest.fn(),
}));

// ─── Mock audit logger ────────────────────────────────────────────────────────
jest.mock('../utils/audit-logger', () => ({
  logAuditEvent: jest.fn().mockResolvedValue(undefined),
  logStepUpTokenUsed: jest.fn().mockResolvedValue(undefined),
  logReAuthSuccess: jest.fn().mockResolvedValue(undefined),
  logReAuthFailure: jest.fn().mockResolvedValue(undefined),
}));

// ─── Mock shared database ─────────────────────────────────────────────────────
jest.mock('@secure-shopping/shared/database', () => ({
  getAuditLogsCollection: jest.fn().mockReturnValue({
    insertOne: jest.fn().mockResolvedValue({ insertedId: 'mock-id' }),
  }),
}));

import { requireStepUp, STEP_UP_TOKEN_HEADER } from './step-up.middleware.js';
import { AuthenticatedUser } from './authorization.middleware.js';

// ─── Helpers ──────────────────────────────────────────────────────────────────

function buildApp(user: AuthenticatedUser | undefined, operation = 'delete_user'): Express {
  const app = express();
  app.use(express.json());

  // Inject user into req.user (simulates authenticate middleware)
  app.use((req: Request, _res: Response, next) => {
    req.user = user;
    next();
  });

  app.delete('/admin/resource', requireStepUp(operation), (_req: Request, res: Response) => {
    res.status(200).json({ message: 'sensitive operation completed' });
  });

  return app;
}

// ─── Tests ────────────────────────────────────────────────────────────────────

describe('requireStepUp middleware', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  // ── Non-admin users bypass step-up ─────────────────────────────────────────

  describe('Non-admin users', () => {
    it('should pass through for buyer role without requiring step-up token', async () => {
      const app = buildApp({ userId: 'buyer-id', role: 'buyer', email: 'buyer@example.com' });

      const res = await request(app).delete('/admin/resource');

      expect(res.status).toBe(200);
      expect(mockValidateStepUpToken).not.toHaveBeenCalled();
    });

    it('should pass through for seller role without requiring step-up token', async () => {
      const app = buildApp({ userId: 'seller-id', role: 'seller', email: 'seller@example.com' });

      const res = await request(app).delete('/admin/resource');

      expect(res.status).toBe(200);
      expect(mockValidateStepUpToken).not.toHaveBeenCalled();
    });
  });

  // ── Unauthenticated requests ────────────────────────────────────────────────

  describe('Unauthenticated requests', () => {
    it('should return 401 when req.user is not set', async () => {
      const app = buildApp(undefined);

      const res = await request(app).delete('/admin/resource');

      expect(res.status).toBe(401);
      expect(res.body.error.code).toBe('UNAUTHORIZED');
    });
  });

  // ── Admin users — missing step-up token ────────────────────────────────────

  describe('Admin users — missing step-up token', () => {
    it('should return 403 with STEP_UP_REQUIRED when header is absent', async () => {
      const app = buildApp({ userId: 'admin-id', role: 'admin', email: 'admin@example.com' });

      const res = await request(app).delete('/admin/resource');

      expect(res.status).toBe(403);
      expect(res.body.error.code).toBe('STEP_UP_REQUIRED');
    });

    it('should not call validateStepUpToken when header is absent', async () => {
      const app = buildApp({ userId: 'admin-id', role: 'admin', email: 'admin@example.com' });

      await request(app).delete('/admin/resource');

      expect(mockValidateStepUpToken).not.toHaveBeenCalled();
    });
  });

  // ── Admin users — invalid / expired step-up token ──────────────────────────

  describe('Admin users — invalid step-up token', () => {
    it('should return 403 with INVALID_STEP_UP_TOKEN when token is not found in Redis', async () => {
      mockValidateStepUpToken.mockResolvedValue(null);

      const app = buildApp({ userId: 'admin-id', role: 'admin', email: 'admin@example.com' });

      const res = await request(app)
        .delete('/admin/resource')
        .set(STEP_UP_TOKEN_HEADER, 'expired-or-invalid-token');

      expect(res.status).toBe(403);
      expect(res.body.error.code).toBe('INVALID_STEP_UP_TOKEN');
    });
  });

  // ── Admin users — valid step-up token ──────────────────────────────────────

  describe('Admin users — valid step-up token', () => {
    it('should call next() and return 200 when token is valid', async () => {
      mockValidateStepUpToken.mockResolvedValue({
        userId: 'admin-id',
        createdAt: Date.now(),
        ipAddress: '127.0.0.1',
      });

      const app = buildApp({ userId: 'admin-id', role: 'admin', email: 'admin@example.com' });

      const res = await request(app)
        .delete('/admin/resource')
        .set(STEP_UP_TOKEN_HEADER, 'valid-step-up-token');

      expect(res.status).toBe(200);
      expect(res.body.message).toBe('sensitive operation completed');
    });

    it('should call validateStepUpToken with the correct userId and token', async () => {
      mockValidateStepUpToken.mockResolvedValue({
        userId: 'admin-id',
        createdAt: Date.now(),
        ipAddress: '127.0.0.1',
      });

      const app = buildApp({ userId: 'admin-id', role: 'admin', email: 'admin@example.com' });

      await request(app)
        .delete('/admin/resource')
        .set(STEP_UP_TOKEN_HEADER, 'my-step-up-token');

      expect(mockValidateStepUpToken).toHaveBeenCalledWith('admin-id', 'my-step-up-token');
    });

    it('should log step-up token usage via logStepUpTokenUsed', async () => {
      mockValidateStepUpToken.mockResolvedValue({
        userId: 'admin-id',
        createdAt: Date.now(),
        ipAddress: '127.0.0.1',
      });

      const { logStepUpTokenUsed } = require('../utils/audit-logger');

      const app = buildApp({ userId: 'admin-id', role: 'admin', email: 'admin@example.com' }, 'delete_user');

      await request(app)
        .delete('/admin/resource')
        .set(STEP_UP_TOKEN_HEADER, 'valid-step-up-token');

      expect(logStepUpTokenUsed).toHaveBeenCalledTimes(1);
      const callArgs = logStepUpTokenUsed.mock.calls[0];
      expect(callArgs[0]).toBe('admin-id');
      expect(typeof callArgs[1]).toBe('string'); // ipAddress
      expect(callArgs[2]).toBe('delete_user');   // sensitiveOperation
    });
  });
});
