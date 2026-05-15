/**
 * Auth Service - Logout Unit Tests
 *
 * Tests for the logout method
 * Requirement 16.3: Invalidate session on logout
 */

// Mock shared database before any imports
jest.mock('@secure-shopping/shared/database', () => ({
  getAuditLogsCollection: jest.fn(),
}));

// Mock shared cache
jest.mock('@secure-shopping/shared/cache', () => ({
  createSession: jest.fn(),
  deleteSession: jest.fn().mockResolvedValue(true),
  deleteUserSessions: jest.fn().mockResolvedValue(0),
  getRedisClient: jest.fn().mockReturnValue({
    setEx: jest.fn().mockResolvedValue('OK'),
    exists: jest.fn().mockResolvedValue(0),
    del: jest.fn().mockResolvedValue(1),
  }),
}));

// Mock audit logger
jest.mock('../utils/audit-logger', () => ({
  logLoginSuccess: jest.fn().mockResolvedValue(undefined),
  logLoginFailure: jest.fn().mockResolvedValue(undefined),
  logAccountLocked: jest.fn().mockResolvedValue(undefined),
  logTokenRefresh: jest.fn().mockResolvedValue(undefined),
  logTokenRefreshFailure: jest.fn().mockResolvedValue(undefined),
  logLogout: jest.fn().mockResolvedValue(undefined),
  logPasswordResetRequest: jest.fn().mockResolvedValue(undefined),
  logPasswordResetSuccess: jest.fn().mockResolvedValue(undefined),
  logPasswordResetFailure: jest.fn().mockResolvedValue(undefined),
}));

// Mock token blacklist
jest.mock('../utils/token-blacklist', () => ({
  addToBlacklist: jest.fn().mockResolvedValue(undefined),
  isBlacklisted: jest.fn().mockResolvedValue(false),
}));

import { PrismaClient } from '@prisma/client';
import { AuthService } from './auth.service.js';
import { PasswordHasher } from '../utils/password-hasher.js';
import { TokenGenerator } from '../utils/token-generator.js';

describe('AuthService.logout', () => {
  let prisma: PrismaClient;
  let passwordHasher: PasswordHasher;
  let authService: AuthService;

  beforeEach(() => {
    prisma = {
      user: {
        findUnique: jest.fn(),
        findFirst: jest.fn(),
        create: jest.fn(),
        update: jest.fn(),
      },
    } as any;

    passwordHasher = new PasswordHasher();
    authService = new AuthService(prisma, passwordHasher);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('Success cases', () => {
    it('should successfully logout with valid refresh token', async () => {
      const refreshToken = TokenGenerator.generateRefreshToken('user-id-1');

      await expect(
        authService.logout({
          refreshToken,
          ipAddress: '127.0.0.1',
          userAgent: 'test-agent',
          requestId: 'req-001',
        })
      ).resolves.toBeUndefined();
    });

    it('should add refresh token to blacklist on logout (Requirement 16.3)', async () => {
      const { addToBlacklist } = require('../utils/token-blacklist');
      const refreshToken = TokenGenerator.generateRefreshToken('user-id-1');

      await authService.logout({
        refreshToken,
        ipAddress: '127.0.0.1',
      });

      expect(addToBlacklist).toHaveBeenCalledWith(
        expect.any(String), // jti
        expect.any(Number)  // TTL
      );
    });

    it('should delete session from Redis when sessionId is provided (Requirement 16.3)', async () => {
      const { deleteSession } = require('@secure-shopping/shared/cache');
      const refreshToken = TokenGenerator.generateRefreshToken('user-id-1');

      await authService.logout({
        refreshToken,
        sessionId: 'test-session-id',
        ipAddress: '127.0.0.1',
      });

      expect(deleteSession).toHaveBeenCalledWith('test-session-id');
    });

    it('should NOT call deleteSession when sessionId is not provided', async () => {
      const { deleteSession } = require('@secure-shopping/shared/cache');
      const refreshToken = TokenGenerator.generateRefreshToken('user-id-1');

      await authService.logout({
        refreshToken,
        ipAddress: '127.0.0.1',
      });

      expect(deleteSession).not.toHaveBeenCalled();
    });

    it('should log logout event to audit log', async () => {
      const { logLogout } = require('../utils/audit-logger');
      const refreshToken = TokenGenerator.generateRefreshToken('user-id-1');

      await authService.logout({
        refreshToken,
        ipAddress: '127.0.0.1',
        userAgent: 'test-agent',
        requestId: 'req-001',
      });

      expect(logLogout).toHaveBeenCalledWith(
        'user-id-1',
        '127.0.0.1',
        'test-agent',
        'req-001',
        undefined
      );
    });
  });

  describe('Error handling', () => {
    it('should not throw when refresh token is invalid (graceful logout)', async () => {
      await expect(
        authService.logout({
          refreshToken: 'invalid-token',
          ipAddress: '127.0.0.1',
        })
      ).resolves.toBeUndefined();
    });

    it('should not throw when refresh token is expired (graceful logout)', async () => {
      const originalVerify = TokenGenerator.verifyRefreshToken;
      TokenGenerator.verifyRefreshToken = jest.fn().mockImplementation(() => {
        throw new Error('Refresh token has expired');
      });

      await expect(
        authService.logout({
          refreshToken: 'expired-token',
          ipAddress: '127.0.0.1',
        })
      ).resolves.toBeUndefined();

      TokenGenerator.verifyRefreshToken = originalVerify;
    });

    it('should not throw when blacklist operation fails', async () => {
      const { addToBlacklist } = require('../utils/token-blacklist');
      addToBlacklist.mockRejectedValueOnce(new Error('Redis error'));

      const refreshToken = TokenGenerator.generateRefreshToken('user-id-1');

      await expect(
        authService.logout({
          refreshToken,
          ipAddress: '127.0.0.1',
        })
      ).resolves.toBeUndefined();
    });
  });
});
