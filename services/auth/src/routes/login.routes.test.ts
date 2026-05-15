/**
 * Login Routes Unit Tests
 *
 * Tests for POST /api/auth/login endpoint
 *
 * Uses in-memory mocks for PrismaClient and Redis so no real database
 * or cache server is required.
 */

import request from 'supertest';
import express, { Express } from 'express';
import { AuthService } from '../services/auth.service.js';
import { PasswordHasher } from '../utils/password-hasher.js';
import { createAuthRouter } from './auth.routes.js';
import cookieParser from 'cookie-parser';

// ─── Mock bcrypt (avoids native module compilation issues in CI) ──────────────
jest.mock('bcrypt', () => ({
  hash: jest.fn().mockResolvedValue('$2b$12$mockedHashValue'),
  compare: jest.fn().mockResolvedValue(true), // default: password matches
  genSalt: jest.fn().mockResolvedValue('$2b$12$mockedSalt'),
}));

// ─── In-memory user store shared across mock methods ─────────────────────────
const userStore = new Map<string, any>();

const mockPrismaUser = {
  findFirst: jest.fn(),
  findUnique: jest.fn(),
  create: jest.fn(),
  update: jest.fn(),
  deleteMany: jest.fn(),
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
    sessionData: {
      userId: 'test-user-id',
      role: 'buyer',
      ipAddress: '127.0.0.1',
      userAgent: 'test-agent',
      createdAt: Date.now(),
      lastActivity: Date.now(),
      csrfToken: 'test-csrf-token',
    },
  }),
}));

// ─── Mock audit logger ────────────────────────────────────────────────────────
jest.mock('../utils/audit-logger', () => ({
  logLoginSuccess: jest.fn().mockResolvedValue(undefined),
  logLoginFailure: jest.fn().mockResolvedValue(undefined),
  logAccountLocked: jest.fn().mockResolvedValue(undefined),
}));

// ─── Mock shared database (MongoDB) so audit logger never touches real DB ────
jest.mock('@secure-shopping/shared/database', () => ({
  getAuditLogsCollection: jest.fn().mockReturnValue({
    insertOne: jest.fn().mockResolvedValue({ insertedId: 'mock-id' }),
  }),
}));

// ─── Mock token-generator to avoid RSA key file I/O at module load time ──────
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
    verifyAccessToken: jest.fn().mockReturnValue({ userId: 'test-user-id', role: 'buyer', email: 'test@example.com' }),
    verifyRefreshToken: jest.fn().mockReturnValue({ userId: 'test-user-id', type: 'refresh', jti: 'mock-jti' }),
    getRemainingTTL: jest.fn().mockReturnValue(3600),
    extractTokenId: jest.fn().mockReturnValue('mock-jti'),
    getPublicKey: jest.fn().mockReturnValue('mock-public-key'),
  },
}));

// ─── Helpers ──────────────────────────────────────────────────────────────────

function makeUser(overrides: Partial<any> = {}): any {
  return {
    id: 'test-user-id',
    email: 'logintest@example.com',
    passwordHash: '$2b$12$mockedHashValue',
    name: 'Login Test User',
    role: 'buyer',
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

describe('POST /api/auth/login', () => {
  let app: Express;
  let authService: AuthService;
  let passwordHasher: PasswordHasher;

  beforeAll(() => {
    const { PrismaClient } = require('@prisma/client');
    const prisma = new PrismaClient();
    passwordHasher = new PasswordHasher();
    authService = new AuthService(prisma, passwordHasher);

    app = express();
    app.use(express.json());
    app.use(cookieParser());
    app.use('/api/auth', createAuthRouter(authService));

    // Global error handler so unhandled errors return 500 JSON (not HTML)
    app.use((err: Error, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
      res.status(500).json({ error: { code: 'INTERNAL_SERVER_ERROR', message: err.message } });
    });
  });

  beforeEach(() => {
    jest.clearAllMocks();
    userStore.clear();
  });

  // ── Validation ──────────────────────────────────────────────────────────────

  describe('Validation', () => {
    it('should return 400 if email is missing', async () => {
      const response = await request(app)
        .post('/api/auth/login')
        .send({ password: 'TestPassword123!' });

      expect(response.status).toBe(400);
      expect(response.body.error.code).toBe('MISSING_FIELDS');
    });

    it('should return 400 if password is missing', async () => {
      const response = await request(app)
        .post('/api/auth/login')
        .send({ email: 'test@example.com' });

      expect(response.status).toBe(400);
      expect(response.body.error.code).toBe('MISSING_FIELDS');
    });

    it('should return 401 if email format is invalid', async () => {
      // No user lookup needed - email validation fails before DB query
      const response = await request(app)
        .post('/api/auth/login')
        .send({ email: 'invalid-email', password: 'TestPassword123!' });

      // Debug: log the actual response body if not 401
      if (response.status !== 401) {
        console.error('Unexpected status:', response.status, response.body);
      }

      expect(response.status).toBe(401);
      expect(response.body.error.code).toBe('INVALID_CREDENTIALS');
    });
  });

  // ── Authentication ──────────────────────────────────────────────────────────

  describe('Authentication', () => {
    it('should return 401 if user does not exist', async () => {
      mockPrismaUser.findFirst.mockResolvedValue(null);

      const response = await request(app)
        .post('/api/auth/login')
        .send({ email: 'nonexistent@example.com', password: 'TestPassword123!' });

      expect(response.status).toBe(401);
      expect(response.body.error.code).toBe('INVALID_CREDENTIALS');
      expect(response.body.error.message).toBe('Invalid email or password');
    });

    it('should return 401 if password is incorrect', async () => {
      const bcrypt = require('bcrypt');
      bcrypt.compare.mockResolvedValueOnce(false);

      mockPrismaUser.findFirst.mockResolvedValue(makeUser());
      mockPrismaUser.update.mockResolvedValue(makeUser({ failedLoginAttempts: 1 }));

      const response = await request(app)
        .post('/api/auth/login')
        .send({ email: 'logintest@example.com', password: 'WrongPassword123!' });

      expect(response.status).toBe(401);
      expect(response.body.error.code).toBe('INVALID_CREDENTIALS');
    });

    it('should return 403 if email is not verified', async () => {
      mockPrismaUser.findFirst.mockResolvedValue(makeUser({ emailVerified: false }));

      const response = await request(app)
        .post('/api/auth/login')
        .send({ email: 'logintest@example.com', password: 'TestPassword123!' });

      expect(response.status).toBe(403);
      expect(response.body.error.code).toBe('EMAIL_NOT_VERIFIED');
    });

    it('should return 200 and tokens on successful login', async () => {
      mockPrismaUser.findFirst.mockResolvedValue(makeUser());
      mockPrismaUser.update.mockResolvedValue(makeUser());

      const response = await request(app)
        .post('/api/auth/login')
        .send({ email: 'logintest@example.com', password: 'TestPassword123!' });

      expect(response.status).toBe(200);
      expect(response.body).toHaveProperty('accessToken');
      expect(response.body).toHaveProperty('refreshToken');
      expect(response.body).toHaveProperty('user');
      expect(response.body.user.email).toBe('logintest@example.com');
      expect(response.body.user.role).toBe('buyer');

      // Check session cookie is set with security attributes
      const cookies = response.headers['set-cookie'] as string[];
      expect(cookies).toBeDefined();
      const sidCookie = cookies.find((c: string) => c.startsWith('sid='));
      expect(sidCookie).toBeDefined();
      expect(sidCookie).toContain('HttpOnly');
    });

    it('should reset failed login attempts on successful login', async () => {
      const userWithAttempts = makeUser({ failedLoginAttempts: 3 });
      mockPrismaUser.findFirst.mockResolvedValue(userWithAttempts);
      mockPrismaUser.update.mockResolvedValue(makeUser({ failedLoginAttempts: 0 }));

      const response = await request(app)
        .post('/api/auth/login')
        .send({ email: 'logintest@example.com', password: 'TestPassword123!' });

      expect(response.status).toBe(200);

      // Verify update was called to reset failed attempts
      expect(mockPrismaUser.update).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({ failedLoginAttempts: 0, accountLockedUntil: null }),
        })
      );
    });

    it('should not allow login for soft-deleted users', async () => {
      // findFirst with deletedAt: null filter returns null for deleted users
      mockPrismaUser.findFirst.mockResolvedValue(null);

      const response = await request(app)
        .post('/api/auth/login')
        .send({ email: 'deleted@example.com', password: 'TestPassword123!' });

      expect(response.status).toBe(401);
      expect(response.body.error.code).toBe('INVALID_CREDENTIALS');
    });
  });

  // ── Account Locking (Requirement 1.6) ──────────────────────────────────────

  describe('Account Locking (Requirement 1.6)', () => {
    it('should increment failed login attempts on wrong password', async () => {
      const bcrypt = require('bcrypt');
      bcrypt.compare.mockResolvedValueOnce(false);

      mockPrismaUser.findFirst.mockResolvedValue(makeUser());
      mockPrismaUser.update.mockResolvedValue(makeUser({ failedLoginAttempts: 1 }));

      await request(app)
        .post('/api/auth/login')
        .send({ email: 'locktest@example.com', password: 'WrongPassword123!' });

      expect(mockPrismaUser.update).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({ failedLoginAttempts: 1 }),
        })
      );
    });

    it('should lock account after 5 failed attempts', async () => {
      const bcrypt = require('bcrypt');
      bcrypt.compare.mockResolvedValue(false);

      // Simulate 4 previous failures, 5th triggers lock
      mockPrismaUser.findFirst.mockResolvedValue(makeUser({ failedLoginAttempts: 4 }));
      mockPrismaUser.update.mockResolvedValue(
        makeUser({ failedLoginAttempts: 5, accountLockedUntil: new Date(Date.now() + 30 * 60 * 1000) })
      );

      await request(app)
        .post('/api/auth/login')
        .send({ email: 'locktest@example.com', password: 'WrongPassword123!' });

      // Verify update was called with a lock time
      expect(mockPrismaUser.update).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            failedLoginAttempts: 5,
            accountLockedUntil: expect.any(Date),
          }),
        })
      );
    });

    it('should return 403 when trying to login with locked account', async () => {
      const lockUntil = new Date(Date.now() + 30 * 60 * 1000);
      mockPrismaUser.findFirst.mockResolvedValue(
        makeUser({ failedLoginAttempts: 5, accountLockedUntil: lockUntil })
      );

      const response = await request(app)
        .post('/api/auth/login')
        .send({ email: 'locktest@example.com', password: 'TestPassword123!' });

      expect(response.status).toBe(403);
      expect(response.body.error.code).toBe('ACCOUNT_LOCKED');
      expect(response.body.error.message).toContain('locked');
    });

    it('should allow login after lock period expires', async () => {
      const bcrypt = require('bcrypt');
      bcrypt.compare.mockResolvedValueOnce(true); // correct password

      // Lock expired 1 minute ago
      const expiredLock = new Date(Date.now() - 60 * 1000);
      mockPrismaUser.findFirst.mockResolvedValue(
        makeUser({ failedLoginAttempts: 5, accountLockedUntil: expiredLock })
      );
      mockPrismaUser.update.mockResolvedValue(makeUser());

      const response = await request(app)
        .post('/api/auth/login')
        .send({ email: 'locktest@example.com', password: 'TestPassword123!' });

      expect(response.status).toBe(200);
      expect(response.body).toHaveProperty('accessToken');
    });
  });
});
