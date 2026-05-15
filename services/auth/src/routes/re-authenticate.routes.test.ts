/**
 * Re-Authentication Route Unit Tests
 *
 * Tests for POST /api/auth/re-authenticate
 *
 * Requirement 2.5: When an admin performs a sensitive operation, the Authorization_System
 * SHALL require secondary identity verification.
 */

import request from 'supertest';
import express, { Express } from 'express';
import cookieParser from 'cookie-parser';
import { AuthService } from '../services/auth.service.js';
import { PasswordHasher } from '../utils/password-hasher.js';
import { createAuthRouter } from './auth.routes.js';

// ─── Mock bcrypt ──────────────────────────────────────────────────────────────
jest.mock('bcrypt', () => ({
  hash: jest.fn().mockResolvedValue('$2b$12$mockedHashValue'),
  compare: jest.fn().mockResolvedValue(true),
  genSalt: jest.fn().mockResolvedValue('$2b$12$mockedSalt'),
}));

// ─── Mock Prisma ──────────────────────────────────────────────────────────────
const mockPrismaUser = {
  findFirst: jest.fn(),
  findUnique: jest.fn(),
  create: jest.fn(),
  update: jest.fn(),
};

jest.mock('@prisma/client', () => ({
  PrismaClient: jest.fn().mockImplementation(() => ({
    user: mockPrismaUser,
    $disconnect: jest.fn().mockResolvedValue(undefined),
    $connect: jest.fn().mockResolvedValue(undefined),
  })),
}));

// ─── Mock Redis / session ─────────────────────────────────────────────────────
jest.mock('@secure-shopping/shared/cache', () => ({
  createSession: jest.fn().mockResolvedValue({
    sessionId: 'test-session-id',
    sessionData: {},
  }),
  getRedisClient: jest.fn().mockReturnValue({
    setEx: jest.fn().mockResolvedValue('OK'),
    get: jest.fn().mockResolvedValue(null),
    del: jest.fn().mockResolvedValue(1),
    exists: jest.fn().mockResolvedValue(0),
    ttl: jest.fn().mockResolvedValue(900),
  }),
}));

// ─── Mock step-up token ───────────────────────────────────────────────────────
jest.mock('../utils/step-up-token', () => ({
  createStepUpToken: jest.fn().mockResolvedValue('mock-step-up-token-id'),
  validateStepUpToken: jest.fn().mockResolvedValue(null),
  validateAndConsumeStepUpToken: jest.fn().mockResolvedValue(null),
  revokeStepUpToken: jest.fn().mockResolvedValue(true),
  getStepUpTokenTTL: jest.fn().mockResolvedValue(900),
}));

// ─── Mock audit logger ────────────────────────────────────────────────────────
jest.mock('../utils/audit-logger', () => ({
  logLoginSuccess: jest.fn().mockResolvedValue(undefined),
  logLoginFailure: jest.fn().mockResolvedValue(undefined),
  logAccountLocked: jest.fn().mockResolvedValue(undefined),
  logLogout: jest.fn().mockResolvedValue(undefined),
  logTokenRefresh: jest.fn().mockResolvedValue(undefined),
  logTokenRefreshFailure: jest.fn().mockResolvedValue(undefined),
  logPasswordResetRequest: jest.fn().mockResolvedValue(undefined),
  logPasswordResetSuccess: jest.fn().mockResolvedValue(undefined),
  logPasswordResetFailure: jest.fn().mockResolvedValue(undefined),
  logReAuthSuccess: jest.fn().mockResolvedValue(undefined),
  logReAuthFailure: jest.fn().mockResolvedValue(undefined),
  logStepUpTokenUsed: jest.fn().mockResolvedValue(undefined),
  logAuditEvent: jest.fn().mockResolvedValue(undefined),
}));

// ─── Mock shared database ─────────────────────────────────────────────────────
jest.mock('@secure-shopping/shared/database', () => ({
  getAuditLogsCollection: jest.fn().mockReturnValue({
    insertOne: jest.fn().mockResolvedValue({ insertedId: 'mock-id' }),
  }),
}));

// ─── Mock token-generator ─────────────────────────────────────────────────────
jest.mock('../utils/token-generator', () => ({
  TokenGenerator: {
    generate: jest.fn().mockReturnValue('mock-token-hex'),
    generateWithExpiry: jest.fn().mockReturnValue({
      token: 'mock-token-hex',
      expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
    }),
    isExpired: jest.fn().mockReturnValue(false),
    generateAccessToken: jest.fn().mockReturnValue('mock-access-token'),
    generateRefreshToken: jest.fn().mockReturnValue('mock-refresh-token'),
    verifyAccessToken: jest.fn().mockReturnValue({
      userId: 'admin-user-id',
      role: 'admin',
      email: 'admin@example.com',
    }),
    verifyRefreshToken: jest.fn().mockReturnValue({ userId: 'admin-user-id', type: 'refresh', jti: 'mock-jti' }),
    getRemainingTTL: jest.fn().mockReturnValue(3600),
    extractTokenId: jest.fn().mockReturnValue('mock-jti'),
    getPublicKey: jest.fn().mockReturnValue('mock-public-key'),
  },
}));

// ─── Mock token-blacklist ─────────────────────────────────────────────────────
jest.mock('../utils/token-blacklist', () => ({
  addToBlacklist: jest.fn().mockResolvedValue(undefined),
  isBlacklisted: jest.fn().mockResolvedValue(false),
}));

// ─── Mock email service ───────────────────────────────────────────────────────
jest.mock('../utils/email.service', () => ({
  sendVerificationEmail: jest.fn().mockResolvedValue(undefined),
  sendPasswordResetEmail: jest.fn().mockResolvedValue(undefined),
}));

// ─── Helpers ──────────────────────────────────────────────────────────────────

function makeAdminUser(overrides: Partial<any> = {}): any {
  return {
    id: 'admin-user-id',
    email: 'admin@example.com',
    passwordHash: '$2b$12$mockedHashValue',
    name: 'Admin User',
    role: 'admin',
    emailVerified: true,
    failedLoginAttempts: 0,
    accountLockedUntil: null,
    deletedAt: null,
    createdAt: new Date(),
    updatedAt: new Date(),
    emailVerificationToken: null,
    emailVerificationExpires: null,
    passwordResetToken: null,
    passwordResetExpires: null,
    ...overrides,
  };
}

// ─── Tests ────────────────────────────────────────────────────────────────────

describe('POST /api/auth/re-authenticate', () => {
  let app: Express;
  let authService: AuthService;

  beforeAll(() => {
    const { PrismaClient } = require('@prisma/client');
    const prisma = new PrismaClient();
    const passwordHasher = new PasswordHasher();
    authService = new AuthService(prisma, passwordHasher);

    app = express();
    app.use(express.json());
    app.use(cookieParser());
    app.use('/api/auth', createAuthRouter(authService));

    app.use((err: Error, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
      res.status(500).json({ error: { code: 'INTERNAL_SERVER_ERROR', message: err.message } });
    });
  });

  beforeEach(() => {
    jest.clearAllMocks();
  });

  // ── Authentication guard ────────────────────────────────────────────────────

  describe('Authentication guard', () => {
    it('should return 401 when no Authorization header is provided', async () => {
      const res = await request(app)
        .post('/api/auth/re-authenticate')
        .send({ password: 'AdminPass123!' });

      expect(res.status).toBe(401);
      expect(res.body.error.code).toBe('UNAUTHORIZED');
    });
  });

  // ── Role guard ──────────────────────────────────────────────────────────────

  describe('Role guard', () => {
    it('should return 403 when a non-admin user attempts re-authentication', async () => {
      const { TokenGenerator } = require('../utils/token-generator');
      TokenGenerator.verifyAccessToken.mockReturnValueOnce({
        userId: 'buyer-id',
        role: 'buyer',
        email: 'buyer@example.com',
      });

      const res = await request(app)
        .post('/api/auth/re-authenticate')
        .set('Authorization', 'Bearer mock-access-token')
        .send({ password: 'BuyerPass123!' });

      expect(res.status).toBe(403);
    });
  });

  // ── Validation ──────────────────────────────────────────────────────────────

  describe('Validation', () => {
    it('should return 400 when password is missing', async () => {
      const res = await request(app)
        .post('/api/auth/re-authenticate')
        .set('Authorization', 'Bearer mock-access-token')
        .send({});

      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('MISSING_FIELDS');
    });
  });

  // ── Successful re-authentication ────────────────────────────────────────────

  describe('Successful re-authentication', () => {
    it('should return 200 with stepUpToken and expiresIn on valid admin credentials', async () => {
      mockPrismaUser.findFirst.mockResolvedValue(makeAdminUser());

      const res = await request(app)
        .post('/api/auth/re-authenticate')
        .set('Authorization', 'Bearer mock-access-token')
        .send({ password: 'AdminPass123!' });

      expect(res.status).toBe(200);
      expect(res.body).toHaveProperty('stepUpToken');
      expect(res.body).toHaveProperty('expiresIn');
      expect(res.body.stepUpToken).toBe('mock-step-up-token-id');
      expect(res.body.expiresIn).toBe(900); // 15 * 60
    });

    it('should call logReAuthSuccess on successful re-authentication', async () => {
      mockPrismaUser.findFirst.mockResolvedValue(makeAdminUser());

      await request(app)
        .post('/api/auth/re-authenticate')
        .set('Authorization', 'Bearer mock-access-token')
        .send({ password: 'AdminPass123!' });

      const { logReAuthSuccess } = require('../utils/audit-logger');
      expect(logReAuthSuccess).toHaveBeenCalledTimes(1);
      const callArgs = logReAuthSuccess.mock.calls[0];
      expect(callArgs[0]).toBe('admin-user-id');
      expect(typeof callArgs[1]).toBe('string'); // ipAddress
    });
  });

  // ── Failed re-authentication ────────────────────────────────────────────────

  describe('Failed re-authentication', () => {
    it('should return 401 when password is incorrect', async () => {
      const bcrypt = require('bcrypt');
      bcrypt.compare.mockResolvedValueOnce(false);

      mockPrismaUser.findFirst.mockResolvedValue(makeAdminUser());

      const res = await request(app)
        .post('/api/auth/re-authenticate')
        .set('Authorization', 'Bearer mock-access-token')
        .send({ password: 'WrongPassword123!' });

      expect(res.status).toBe(401);
      expect(res.body.error.code).toBe('INVALID_CREDENTIALS');
    });

    it('should return 401 when user is not found', async () => {
      mockPrismaUser.findFirst.mockResolvedValue(null);

      const res = await request(app)
        .post('/api/auth/re-authenticate')
        .set('Authorization', 'Bearer mock-access-token')
        .send({ password: 'AdminPass123!' });

      expect(res.status).toBe(401);
      expect(res.body.error.code).toBe('INVALID_CREDENTIALS');
    });

    it('should call logReAuthFailure on failed re-authentication', async () => {
      const bcrypt = require('bcrypt');
      bcrypt.compare.mockResolvedValueOnce(false);

      mockPrismaUser.findFirst.mockResolvedValue(makeAdminUser());

      await request(app)
        .post('/api/auth/re-authenticate')
        .set('Authorization', 'Bearer mock-access-token')
        .send({ password: 'WrongPassword123!' });

      const { logReAuthFailure } = require('../utils/audit-logger');
      expect(logReAuthFailure).toHaveBeenCalledTimes(1);
      const callArgs = logReAuthFailure.mock.calls[0];
      expect(callArgs[0]).toBe('admin-user-id');
      expect(typeof callArgs[1]).toBe('string'); // ipAddress
      expect(callArgs[2]).toBe('Invalid password');
    });
  });
});
