/**
 * Refresh Token Route Tests
 *
 * Tests for POST /api/auth/refresh endpoint
 * Task 3.3.2: Test refresh token functionality
 */

// Mock shared database before any imports
jest.mock('@secure-shopping/shared/database', () => ({
  getAuditLogsCollection: jest.fn(),
}));

import request from 'supertest';
import { Express } from 'express';
import { PrismaClient } from '@prisma/client';
import { PasswordHasher } from '../utils/password-hasher.js';
import { TokenGenerator } from '../utils/token-generator.js';
import { AuthService } from '../services/auth.service.js';
import express from 'express';
import { createAuthRouter } from './auth.routes.js';

// Mock dependencies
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
  getRedisClient: jest.fn().mockReturnValue({
    setEx: jest.fn().mockResolvedValue('OK'),
    exists: jest.fn().mockResolvedValue(0),
    del: jest.fn().mockResolvedValue(1),
  }),
}));

jest.mock('../utils/audit-logger', () => ({
  logLoginSuccess: jest.fn(),
  logLoginFailure: jest.fn(),
  logAccountLocked: jest.fn(),
  logTokenRefresh: jest.fn(),
  logTokenRefreshFailure: jest.fn(),
}));

jest.mock('../utils/token-blacklist', () => ({
  isBlacklisted: jest.fn().mockResolvedValue(false),
  addToBlacklist: jest.fn().mockResolvedValue(undefined),
}));

describe('POST /api/auth/refresh', () => {
  let app: Express;
  let prisma: PrismaClient;
  let authService: AuthService;
  let passwordHasher: PasswordHasher;

  // Test user data
  const testUser = {
    id: 'test-user-id',
    email: 'test@example.com',
    name: 'Test User',
    role: 'buyer',
    passwordHash: 'hashed-password',
    emailVerified: true,
    emailVerificationToken: null,
    emailVerificationExpires: null,
    passwordResetToken: null,
    passwordResetExpires: null,
    failedLoginAttempts: 0,
    accountLockedUntil: null,
    createdAt: new Date(),
    updatedAt: new Date(),
    deletedAt: null,
  };

  beforeAll(() => {
    // Create mock Prisma client
    prisma = {
      user: {
        findUnique: jest.fn(),
        findFirst: jest.fn(),
        create: jest.fn(),
        update: jest.fn(),
      },
      $connect: jest.fn(),
      $disconnect: jest.fn(),
    } as any;

    // Create services
    passwordHasher = new PasswordHasher();
    authService = new AuthService(prisma, passwordHasher);

    // Create Express app
    app = express();
    app.use(express.json());
    app.use((req, res, next) => {
      req.headers['x-request-id'] = 'test-request-id';
      next();
    });
    app.use('/api/auth', createAuthRouter(authService));
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('Success cases', () => {
    it('should refresh access token with valid refresh token', async () => {
      // Mock user lookup
      (prisma.user.findUnique as jest.Mock).mockResolvedValue(testUser);

      // Generate a valid refresh token
      const refreshToken = TokenGenerator.generateRefreshToken(testUser.id);

      const response = await request(app)
        .post('/api/auth/refresh')
        .send({ refreshToken })
        .expect(200);

      expect(response.body).toHaveProperty('accessToken');
      expect(typeof response.body.accessToken).toBe('string');

      // Verify the new access token is valid
      const decoded = TokenGenerator.verifyAccessToken(response.body.accessToken);
      expect(decoded.userId).toBe(testUser.id);
      expect(decoded.role).toBe(testUser.role);
      expect(decoded.email).toBe(testUser.email);
    });

    it('should log token refresh event on success', async () => {
      const { logTokenRefresh } = require('../utils/audit-logger');
      (prisma.user.findUnique as jest.Mock).mockResolvedValue(testUser);

      const refreshToken = TokenGenerator.generateRefreshToken(testUser.id);

      await request(app)
        .post('/api/auth/refresh')
        .send({ refreshToken })
        .expect(200);

      expect(logTokenRefresh).toHaveBeenCalledWith(
        testUser.id,
        expect.any(String), // IP address
        undefined, // User agent (not set in test)
        'test-request-id'
      );
    });
  });

  describe('Validation errors', () => {
    it('should return 400 if refresh token is missing', async () => {
      const response = await request(app)
        .post('/api/auth/refresh')
        .send({})
        .expect(400);

      expect(response.body.error).toMatchObject({
        code: 'MISSING_REFRESH_TOKEN',
        message: 'Refresh token is required',
      });
    });

    it('should return 400 if refresh token is empty string', async () => {
      const response = await request(app)
        .post('/api/auth/refresh')
        .send({ refreshToken: '' })
        .expect(400);

      expect(response.body.error).toMatchObject({
        code: 'MISSING_REFRESH_TOKEN',
        message: 'Refresh token is required',
      });
    });
  });

  describe('Authentication errors', () => {
    it('should return 401 if refresh token is invalid', async () => {
      const response = await request(app)
        .post('/api/auth/refresh')
        .send({ refreshToken: 'invalid-token' })
        .expect(401);

      expect(response.body.error).toMatchObject({
        code: 'INVALID_REFRESH_TOKEN',
      });
    });

    it('should return 401 if refresh token is expired', async () => {
      // Create an expired token by mocking the verify function
      const originalVerify = TokenGenerator.verifyRefreshToken;
      TokenGenerator.verifyRefreshToken = jest.fn().mockImplementation(() => {
        throw new Error('Refresh token has expired');
      });

      const response = await request(app)
        .post('/api/auth/refresh')
        .send({ refreshToken: 'expired-token' })
        .expect(401);

      expect(response.body.error).toMatchObject({
        code: 'INVALID_REFRESH_TOKEN',
        message: 'Refresh token has expired',
      });

      // Restore original function
      TokenGenerator.verifyRefreshToken = originalVerify;
    });

    it('should return 401 if user does not exist', async () => {
      (prisma.user.findUnique as jest.Mock).mockResolvedValue(null);

      const refreshToken = TokenGenerator.generateRefreshToken('non-existent-user-id');

      const response = await request(app)
        .post('/api/auth/refresh')
        .send({ refreshToken })
        .expect(401);

      expect(response.body.error).toMatchObject({
        code: 'INVALID_REFRESH_TOKEN',
        message: 'Invalid refresh token',
      });
    });

    it('should return 401 if user account is deleted', async () => {
      const deletedUser = {
        ...testUser,
        deletedAt: new Date(),
      };
      (prisma.user.findUnique as jest.Mock).mockResolvedValue(deletedUser);

      const refreshToken = TokenGenerator.generateRefreshToken(testUser.id);

      const response = await request(app)
        .post('/api/auth/refresh')
        .send({ refreshToken })
        .expect(401);

      expect(response.body.error).toMatchObject({
        code: 'INVALID_REFRESH_TOKEN',
        message: 'Invalid refresh token',
      });
    });
  });

  describe('Authorization errors', () => {
    it('should return 403 if email is not verified', async () => {
      const unverifiedUser = {
        ...testUser,
        emailVerified: false,
      };
      (prisma.user.findUnique as jest.Mock).mockResolvedValue(unverifiedUser);

      const refreshToken = TokenGenerator.generateRefreshToken(testUser.id);

      const response = await request(app)
        .post('/api/auth/refresh')
        .send({ refreshToken })
        .expect(403);

      expect(response.body.error).toMatchObject({
        code: 'EMAIL_NOT_VERIFIED',
        message: 'Email not verified',
      });
    });

    it('should return 403 if account is locked', async () => {
      const lockedUser = {
        ...testUser,
        accountLockedUntil: new Date(Date.now() + 30 * 60 * 1000), // Locked for 30 minutes
      };
      (prisma.user.findUnique as jest.Mock).mockResolvedValue(lockedUser);

      const refreshToken = TokenGenerator.generateRefreshToken(testUser.id);

      const response = await request(app)
        .post('/api/auth/refresh')
        .send({ refreshToken })
        .expect(403);

      expect(response.body.error).toMatchObject({
        code: 'ACCOUNT_LOCKED',
        message: 'Account is locked',
      });
    });
  });

  describe('Audit logging', () => {
    it('should log failure when refresh token is invalid', async () => {
      const { logTokenRefreshFailure } = require('../utils/audit-logger');

      await request(app)
        .post('/api/auth/refresh')
        .send({ refreshToken: 'invalid-token' })
        .expect(401);

      expect(logTokenRefreshFailure).toHaveBeenCalled();
    });

    it('should log failure when user does not exist', async () => {
      const { logTokenRefreshFailure } = require('../utils/audit-logger');
      (prisma.user.findUnique as jest.Mock).mockResolvedValue(null);

      const refreshToken = TokenGenerator.generateRefreshToken('non-existent-user-id');

      await request(app)
        .post('/api/auth/refresh')
        .send({ refreshToken })
        .expect(401);

      expect(logTokenRefreshFailure).toHaveBeenCalledWith(
        expect.any(String), // IP address
        'User not found',
        undefined, // User agent (not set in test)
        'test-request-id'
      );
    });
  });

  describe('Response format', () => {
    it('should include timestamp and requestId in error responses', async () => {
      const response = await request(app)
        .post('/api/auth/refresh')
        .send({ refreshToken: 'invalid-token' })
        .expect(401);

      expect(response.body.error).toHaveProperty('timestamp');
      expect(response.body.error).toHaveProperty('requestId', 'test-request-id');
    });

    it('should only return accessToken in success response', async () => {
      (prisma.user.findUnique as jest.Mock).mockResolvedValue(testUser);

      const refreshToken = TokenGenerator.generateRefreshToken(testUser.id);

      const response = await request(app)
        .post('/api/auth/refresh')
        .send({ refreshToken })
        .expect(200);

      expect(Object.keys(response.body)).toEqual(['accessToken']);
      expect(response.body).not.toHaveProperty('refreshToken');
      expect(response.body).not.toHaveProperty('user');
    });
  });
});
