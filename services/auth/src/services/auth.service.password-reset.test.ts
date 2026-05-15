/**
 * Auth Service - Password Reset Unit Tests
 *
 * Tests for the forgot-password and reset-password flows
 * Requirement 16.4: Password reset with 1-hour token expiry and session invalidation
 */

// Mock shared database before any imports
jest.mock('@secure-shopping/shared/database', () => ({
  getAuditLogsCollection: jest.fn(),
}));

// Mock email service — prevents real SMTP calls during unit tests
jest.mock('../utils/email.service', () => ({
  sendVerificationEmail: jest.fn().mockResolvedValue(undefined),
  sendPasswordResetEmail: jest.fn().mockResolvedValue(undefined),
}));

import crypto from 'crypto';
import { PrismaClient } from '@prisma/client';
import { AuthService } from './auth.service.js';
import { PasswordHasher } from '../utils/password-hasher.js';

// Mock shared cache module
jest.mock('@secure-shopping/shared/cache', () => ({
  createSession: jest.fn().mockResolvedValue({
    sessionId: 'test-session-id',
    sessionData: {},
  }),
  deleteSession: jest.fn().mockResolvedValue(true),
  deleteUserSessions: jest.fn().mockResolvedValue(2),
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

// Mock Prisma Client
const mockPrismaClient = {
  user: {
    findUnique: jest.fn(),
    findFirst: jest.fn(),
    create: jest.fn(),
    update: jest.fn(),
  },
} as unknown as PrismaClient;

// Mock Password Hasher
const mockPasswordHasher = {
  hash: jest.fn(),
  verify: jest.fn(),
} as unknown as PasswordHasher;

describe('AuthService - Password Reset (Requirement 16.4)', () => {
  let authService: AuthService;

  beforeEach(() => {
    authService = new AuthService(mockPrismaClient, mockPasswordHasher);
    jest.clearAllMocks();
  });

  // =========================================================================
  // forgotPassword
  // =========================================================================
  describe('forgotPassword', () => {
    const validRequest = {
      email: 'user@example.com',
      ipAddress: '127.0.0.1',
      userAgent: 'test-agent',
      requestId: 'req-001',
    };

    it('should succeed silently when user exists and store hashed token', async () => {
      const mockUser = {
        id: 'user-id-1',
        email: 'user@example.com',
        deletedAt: null,
      };

      (mockPrismaClient.user.findUnique as jest.Mock).mockResolvedValue(mockUser);
      (mockPrismaClient.user.update as jest.Mock).mockResolvedValue(mockUser);

      await expect(authService.forgotPassword(validRequest)).resolves.toBeUndefined();

      // Should update user with hashed token and expiry
      expect(mockPrismaClient.user.update).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: 'user-id-1' },
          data: expect.objectContaining({
            passwordResetToken: expect.any(String),
            passwordResetExpires: expect.any(Date),
          }),
        })
      );
    });

    it('should store a SHA-256 hash of the token (not plaintext)', async () => {
      const mockUser = {
        id: 'user-id-1',
        email: 'user@example.com',
        deletedAt: null,
      };

      (mockPrismaClient.user.findUnique as jest.Mock).mockResolvedValue(mockUser);
      (mockPrismaClient.user.update as jest.Mock).mockResolvedValue(mockUser);

      await authService.forgotPassword(validRequest);

      const updateCall = (mockPrismaClient.user.update as jest.Mock).mock.calls[0][0];
      const storedToken: string = updateCall.data.passwordResetToken;

      // SHA-256 hex digest is always 64 characters
      expect(storedToken).toHaveLength(64);
      // Should be a valid hex string
      expect(storedToken).toMatch(/^[0-9a-f]{64}$/);
    });

    it('should set token expiry to approximately 1 hour from now', async () => {
      const mockUser = {
        id: 'user-id-1',
        email: 'user@example.com',
        deletedAt: null,
      };

      (mockPrismaClient.user.findUnique as jest.Mock).mockResolvedValue(mockUser);
      (mockPrismaClient.user.update as jest.Mock).mockResolvedValue(mockUser);

      const before = new Date();
      await authService.forgotPassword(validRequest);
      const after = new Date();

      const updateCall = (mockPrismaClient.user.update as jest.Mock).mock.calls[0][0];
      const expiresAt: Date = updateCall.data.passwordResetExpires;

      const oneHourMs = 60 * 60 * 1000;
      const expiryMs = expiresAt.getTime();

      expect(expiryMs).toBeGreaterThanOrEqual(before.getTime() + oneHourMs - 1000);
      expect(expiryMs).toBeLessThanOrEqual(after.getTime() + oneHourMs + 1000);
    });

    it('should return silently when user does not exist (prevent email enumeration)', async () => {
      (mockPrismaClient.user.findUnique as jest.Mock).mockResolvedValue(null);

      await expect(authService.forgotPassword(validRequest)).resolves.toBeUndefined();

      // Should NOT update any user
      expect(mockPrismaClient.user.update).not.toHaveBeenCalled();
    });

    it('should return silently when user is soft-deleted (prevent email enumeration)', async () => {
      const deletedUser = {
        id: 'user-id-1',
        email: 'user@example.com',
        deletedAt: new Date('2024-01-01'),
      };

      (mockPrismaClient.user.findUnique as jest.Mock).mockResolvedValue(deletedUser);

      await expect(authService.forgotPassword(validRequest)).resolves.toBeUndefined();

      expect(mockPrismaClient.user.update).not.toHaveBeenCalled();
    });

    it('should return silently for invalid email format (prevent enumeration)', async () => {
      const invalidEmailRequest = { ...validRequest, email: 'not-an-email' };

      await expect(authService.forgotPassword(invalidEmailRequest)).resolves.toBeUndefined();

      expect(mockPrismaClient.user.findUnique).not.toHaveBeenCalled();
      expect(mockPrismaClient.user.update).not.toHaveBeenCalled();
    });

    it('should normalize email to lowercase before lookup', async () => {
      const upperCaseRequest = { ...validRequest, email: 'User@Example.COM' };

      (mockPrismaClient.user.findUnique as jest.Mock).mockResolvedValue(null);

      await authService.forgotPassword(upperCaseRequest);

      expect(mockPrismaClient.user.findUnique).toHaveBeenCalledWith({
        where: { email: 'user@example.com' },
      });
    });
  });

  // =========================================================================
  // resetPassword
  // =========================================================================
  describe('resetPassword', () => {
    /**
     * Helper: generate a valid plaintext token and its SHA-256 hash
     */
    function makeToken() {
      const plain = crypto.randomBytes(32).toString('hex');
      const hash = crypto.createHash('sha256').update(plain).digest('hex');
      return { plain, hash };
    }

    const validNewPassword = 'NewSecurePass123!';

    it('should successfully reset password with valid token', async () => {
      const { plain, hash } = makeToken();
      const futureExpiry = new Date(Date.now() + 30 * 60 * 1000); // 30 min from now

      const mockUser = {
        id: 'user-id-1',
        email: 'user@example.com',
        passwordResetToken: hash,
        passwordResetExpires: futureExpiry,
      };

      (mockPrismaClient.user.findFirst as jest.Mock).mockResolvedValue(mockUser);
      (mockPrismaClient.user.update as jest.Mock).mockResolvedValue(mockUser);
      (mockPasswordHasher.hash as jest.Mock).mockResolvedValue('new-hashed-password');

      await expect(
        authService.resetPassword({
          token: plain,
          newPassword: validNewPassword,
          ipAddress: '127.0.0.1',
        })
      ).resolves.toBeUndefined();

      // Should update password and clear reset token fields
      expect(mockPrismaClient.user.update).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: 'user-id-1' },
          data: expect.objectContaining({
            passwordHash: 'new-hashed-password',
            passwordResetToken: null,
            passwordResetExpires: null,
            failedLoginAttempts: 0,
            accountLockedUntil: null,
          }),
        })
      );
    });

    it('should invalidate all user sessions after password reset (Requirement 16.4)', async () => {
      const { plain, hash } = makeToken();
      const futureExpiry = new Date(Date.now() + 30 * 60 * 1000);

      const mockUser = {
        id: 'user-id-1',
        email: 'user@example.com',
        passwordResetToken: hash,
        passwordResetExpires: futureExpiry,
      };

      (mockPrismaClient.user.findFirst as jest.Mock).mockResolvedValue(mockUser);
      (mockPrismaClient.user.update as jest.Mock).mockResolvedValue(mockUser);
      (mockPasswordHasher.hash as jest.Mock).mockResolvedValue('new-hashed-password');

      const { deleteUserSessions } = require('@secure-shopping/shared/cache');

      await authService.resetPassword({
        token: plain,
        newPassword: validNewPassword,
        ipAddress: '127.0.0.1',
      });

      // deleteUserSessions must be called with the user's ID
      expect(deleteUserSessions).toHaveBeenCalledWith('user-id-1');
    });

    it('should reject invalid (non-existent) token', async () => {
      (mockPrismaClient.user.findFirst as jest.Mock).mockResolvedValue(null);

      await expect(
        authService.resetPassword({
          token: 'invalid-token-value',
          newPassword: validNewPassword,
          ipAddress: '127.0.0.1',
        })
      ).rejects.toThrow('Invalid or expired password reset token');
    });

    it('should reject expired token', async () => {
      const { plain, hash } = makeToken();
      const pastExpiry = new Date(Date.now() - 1000); // Already expired

      const mockUser = {
        id: 'user-id-1',
        email: 'user@example.com',
        passwordResetToken: hash,
        passwordResetExpires: pastExpiry,
      };

      (mockPrismaClient.user.findFirst as jest.Mock).mockResolvedValue(mockUser);

      await expect(
        authService.resetPassword({
          token: plain,
          newPassword: validNewPassword,
          ipAddress: '127.0.0.1',
        })
      ).rejects.toThrow('Invalid or expired password reset token');

      // Should NOT update the user
      expect(mockPrismaClient.user.update).not.toHaveBeenCalled();
    });

    it('should reject weak new password', async () => {
      await expect(
        authService.resetPassword({
          token: 'some-token',
          newPassword: 'weak',
          ipAddress: '127.0.0.1',
        })
      ).rejects.toThrow();

      // Should NOT look up user when password is invalid
      expect(mockPrismaClient.user.findFirst).not.toHaveBeenCalled();
    });

    it('should reject empty token', async () => {
      await expect(
        authService.resetPassword({
          token: '',
          newPassword: validNewPassword,
          ipAddress: '127.0.0.1',
        })
      ).rejects.toThrow('Invalid or expired password reset token');
    });

    it('should hash the new password before storing', async () => {
      const { plain, hash } = makeToken();
      const futureExpiry = new Date(Date.now() + 30 * 60 * 1000);

      const mockUser = {
        id: 'user-id-1',
        email: 'user@example.com',
        passwordResetToken: hash,
        passwordResetExpires: futureExpiry,
      };

      (mockPrismaClient.user.findFirst as jest.Mock).mockResolvedValue(mockUser);
      (mockPrismaClient.user.update as jest.Mock).mockResolvedValue(mockUser);
      (mockPasswordHasher.hash as jest.Mock).mockResolvedValue('bcrypt-hashed-new-password');

      await authService.resetPassword({
        token: plain,
        newPassword: validNewPassword,
        ipAddress: '127.0.0.1',
      });

      // Password hasher must be called with the new plaintext password
      expect(mockPasswordHasher.hash).toHaveBeenCalledWith(validNewPassword);

      // The stored hash must be the result from the hasher, not the plaintext
      const updateCall = (mockPrismaClient.user.update as jest.Mock).mock.calls[0][0];
      expect(updateCall.data.passwordHash).toBe('bcrypt-hashed-new-password');
    });

    it('should look up user by SHA-256 hash of the provided token', async () => {
      const { plain, hash } = makeToken();
      const futureExpiry = new Date(Date.now() + 30 * 60 * 1000);

      const mockUser = {
        id: 'user-id-1',
        email: 'user@example.com',
        passwordResetToken: hash,
        passwordResetExpires: futureExpiry,
      };

      (mockPrismaClient.user.findFirst as jest.Mock).mockResolvedValue(mockUser);
      (mockPrismaClient.user.update as jest.Mock).mockResolvedValue(mockUser);
      (mockPasswordHasher.hash as jest.Mock).mockResolvedValue('new-hash');

      await authService.resetPassword({
        token: plain,
        newPassword: validNewPassword,
        ipAddress: '127.0.0.1',
      });

      // findFirst must be called with the SHA-256 hash of the plain token
      expect(mockPrismaClient.user.findFirst).toHaveBeenCalledWith({
        where: { passwordResetToken: hash },
      });
    });

    it('should reset failed login attempts and unlock account on password reset', async () => {
      const { plain, hash } = makeToken();
      const futureExpiry = new Date(Date.now() + 30 * 60 * 1000);

      const mockUser = {
        id: 'user-id-1',
        email: 'user@example.com',
        passwordResetToken: hash,
        passwordResetExpires: futureExpiry,
        failedLoginAttempts: 5,
        accountLockedUntil: new Date(Date.now() + 10 * 60 * 1000),
      };

      (mockPrismaClient.user.findFirst as jest.Mock).mockResolvedValue(mockUser);
      (mockPrismaClient.user.update as jest.Mock).mockResolvedValue(mockUser);
      (mockPasswordHasher.hash as jest.Mock).mockResolvedValue('new-hash');

      await authService.resetPassword({
        token: plain,
        newPassword: validNewPassword,
        ipAddress: '127.0.0.1',
      });

      const updateCall = (mockPrismaClient.user.update as jest.Mock).mock.calls[0][0];
      expect(updateCall.data.failedLoginAttempts).toBe(0);
      expect(updateCall.data.accountLockedUntil).toBeNull();
    });
  });
});
