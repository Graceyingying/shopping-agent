/**
 * Auth Service - Refresh Token Tests
 *
 * Unit tests for the refreshToken method
 * Task 3.3.2: Test refresh token functionality
 */

import { PrismaClient } from '@prisma/client';
import { PasswordHasher } from '../utils/password-hasher.js';
import { TokenGenerator } from '../utils/token-generator.js';
import { AuthService } from './auth.service.js';

// Mock dependencies
jest.mock('@secure-shopping/shared/cache');
jest.mock('@secure-shopping/shared/database', () => ({
  getAuditLogsCollection: jest.fn(),
}));
jest.mock('../utils/audit-logger', () => ({
  logTokenRefresh: jest.fn(),
  logTokenRefreshFailure: jest.fn(),
}));
jest.mock('../utils/token-blacklist', () => ({
  isBlacklisted: jest.fn().mockResolvedValue(false),
  addToBlacklist: jest.fn().mockResolvedValue(undefined),
}));

describe('AuthService.refreshToken', () => {
  let prisma: PrismaClient;
  let passwordHasher: PasswordHasher;
  let authService: AuthService;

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

  beforeEach(() => {
    // Create mock Prisma client
    prisma = {
      user: {
        findUnique: jest.fn(),
      },
    } as any;

    passwordHasher = new PasswordHasher();
    authService = new AuthService(prisma, passwordHasher);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('Success cases', () => {
    it('should generate new access token with valid refresh token', async () => {
      (prisma.user.findUnique as jest.Mock).mockResolvedValue(testUser);

      const refreshToken = TokenGenerator.generateRefreshToken(testUser.id);

      const result = await authService.refreshToken({
        refreshToken,
        ipAddress: '127.0.0.1',
        userAgent: 'test-agent',
        requestId: 'test-request-id',
      });

      expect(result).toHaveProperty('accessToken');
      expect(typeof result.accessToken).toBe('string');

      // Verify the new access token
      const decoded = TokenGenerator.verifyAccessToken(result.accessToken);
      expect(decoded.userId).toBe(testUser.id);
      expect(decoded.role).toBe(testUser.role);
      expect(decoded.email).toBe(testUser.email);
    });

    it('should log token refresh event on success', async () => {
      const { logTokenRefresh } = require('../utils/audit-logger');
      (prisma.user.findUnique as jest.Mock).mockResolvedValue(testUser);

      const refreshToken = TokenGenerator.generateRefreshToken(testUser.id);

      await authService.refreshToken({
        refreshToken,
        ipAddress: '127.0.0.1',
        userAgent: 'test-agent',
        requestId: 'test-request-id',
      });

      expect(logTokenRefresh).toHaveBeenCalledWith(
        testUser.id,
        '127.0.0.1',
        'test-agent',
        'test-request-id'
      );
    });
  });

  describe('Token validation', () => {
    it('should reject invalid refresh token', async () => {
      await expect(
        authService.refreshToken({
          refreshToken: 'invalid-token',
          ipAddress: '127.0.0.1',
        })
      ).rejects.toThrow('Invalid refresh token');
    });

    it('should reject expired refresh token', async () => {
      // Mock the verify function to throw expired error
      const originalVerify = TokenGenerator.verifyRefreshToken;
      TokenGenerator.verifyRefreshToken = jest.fn().mockImplementation(() => {
        throw new Error('Refresh token has expired');
      });

      await expect(
        authService.refreshToken({
          refreshToken: 'expired-token',
          ipAddress: '127.0.0.1',
        })
      ).rejects.toThrow('Refresh token has expired');

      // Restore
      TokenGenerator.verifyRefreshToken = originalVerify;
    });

    it('should log failure when token is invalid', async () => {
      const { logTokenRefreshFailure } = require('../utils/audit-logger');

      await expect(
        authService.refreshToken({
          refreshToken: 'invalid-token',
          ipAddress: '127.0.0.1',
          userAgent: 'test-agent',
          requestId: 'test-request-id',
        })
      ).rejects.toThrow();

      expect(logTokenRefreshFailure).toHaveBeenCalled();
    });
  });

  describe('User validation', () => {
    it('should reject if user does not exist', async () => {
      (prisma.user.findUnique as jest.Mock).mockResolvedValue(null);

      const refreshToken = TokenGenerator.generateRefreshToken('non-existent-user');

      await expect(
        authService.refreshToken({
          refreshToken,
          ipAddress: '127.0.0.1',
        })
      ).rejects.toThrow('Invalid refresh token');
    });

    it('should reject if user account is deleted', async () => {
      const deletedUser = {
        ...testUser,
        deletedAt: new Date(),
      };
      (prisma.user.findUnique as jest.Mock).mockResolvedValue(deletedUser);

      const refreshToken = TokenGenerator.generateRefreshToken(testUser.id);

      await expect(
        authService.refreshToken({
          refreshToken,
          ipAddress: '127.0.0.1',
        })
      ).rejects.toThrow('Invalid refresh token');
    });

    it('should reject if email is not verified', async () => {
      const unverifiedUser = {
        ...testUser,
        emailVerified: false,
      };
      (prisma.user.findUnique as jest.Mock).mockResolvedValue(unverifiedUser);

      const refreshToken = TokenGenerator.generateRefreshToken(testUser.id);

      await expect(
        authService.refreshToken({
          refreshToken,
          ipAddress: '127.0.0.1',
        })
      ).rejects.toThrow('Email not verified');
    });

    it('should reject if account is locked', async () => {
      const lockedUser = {
        ...testUser,
        accountLockedUntil: new Date(Date.now() + 30 * 60 * 1000),
      };
      (prisma.user.findUnique as jest.Mock).mockResolvedValue(lockedUser);

      const refreshToken = TokenGenerator.generateRefreshToken(testUser.id);

      await expect(
        authService.refreshToken({
          refreshToken,
          ipAddress: '127.0.0.1',
        })
      ).rejects.toThrow('Account is locked');
    });

    it('should log failure when user validation fails', async () => {
      const { logTokenRefreshFailure } = require('../utils/audit-logger');
      (prisma.user.findUnique as jest.Mock).mockResolvedValue(null);

      const refreshToken = TokenGenerator.generateRefreshToken('non-existent-user');

      await expect(
        authService.refreshToken({
          refreshToken,
          ipAddress: '127.0.0.1',
          userAgent: 'test-agent',
          requestId: 'test-request-id',
        })
      ).rejects.toThrow();

      expect(logTokenRefreshFailure).toHaveBeenCalledWith(
        '127.0.0.1',
        'User not found',
        'test-agent',
        'test-request-id'
      );
    });
  });

  describe('Token properties', () => {
    it('should generate access token with 15 minute expiry', async () => {
      (prisma.user.findUnique as jest.Mock).mockResolvedValue(testUser);

      const refreshToken = TokenGenerator.generateRefreshToken(testUser.id);

      const result = await authService.refreshToken({
        refreshToken,
        ipAddress: '127.0.0.1',
      });

      // Decode without verification to check expiry
      const jwt = require('jsonwebtoken');
      const decoded = jwt.decode(result.accessToken) as any;

      // Check that token expires in approximately 15 minutes (900 seconds)
      const expiresIn = decoded.exp - decoded.iat;
      expect(expiresIn).toBe(900); // 15 minutes = 900 seconds
    });

    it('should include correct user information in access token', async () => {
      (prisma.user.findUnique as jest.Mock).mockResolvedValue(testUser);

      const refreshToken = TokenGenerator.generateRefreshToken(testUser.id);

      const result = await authService.refreshToken({
        refreshToken,
        ipAddress: '127.0.0.1',
      });

      const decoded = TokenGenerator.verifyAccessToken(result.accessToken);

      expect(decoded).toMatchObject({
        userId: testUser.id,
        role: testUser.role,
        email: testUser.email,
      });
    });
  });
});
