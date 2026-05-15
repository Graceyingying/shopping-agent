/**
 * Auth Service Unit Tests
 *
 * Tests for the authentication service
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

// Mock shared cache
jest.mock('@secure-shopping/shared/cache', () => ({
  createSession: jest.fn().mockResolvedValue({
    sessionId: 'test-session-id',
    sessionData: {},
  }),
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

describe('AuthService', () => {
  let authService: AuthService;

  beforeEach(() => {
    authService = new AuthService(mockPrismaClient, mockPasswordHasher);
    jest.clearAllMocks();
  });

  describe('register', () => {
    const validRegisterData = {
      email: 'test@example.com',
      password: 'SecurePass123!',
      name: 'Test User',
      role: 'buyer' as const,
    };

    it('should successfully register a new user', async () => {
      // Mock: user doesn't exist
      (mockPrismaClient.user.findUnique as jest.Mock).mockResolvedValue(null);

      // Mock: password hashing
      (mockPasswordHasher.hash as jest.Mock).mockResolvedValue('hashed-password');

      // Mock: user creation
      const mockUser = {
        id: 'test-user-id',
        email: 'test@example.com',
        name: 'Test User',
        role: 'buyer',
        emailVerified: false,
        emailVerificationToken: 'test-token',
        emailVerificationExpires: new Date(),
      };
      (mockPrismaClient.user.create as jest.Mock).mockResolvedValue(mockUser);

      const result = await authService.register(validRegisterData);

      expect(result).toEqual({
        userId: 'test-user-id',
        message: 'Registration successful. Please check your email to verify your account.',
      });

      expect(mockPrismaClient.user.findUnique).toHaveBeenCalledWith({
        where: { email: 'test@example.com' },
      });

      expect(mockPasswordHasher.hash).toHaveBeenCalledWith('SecurePass123!');

      expect(mockPrismaClient.user.create).toHaveBeenCalled();
    });

    it('should reject invalid email format', async () => {
      const invalidData = {
        ...validRegisterData,
        email: 'invalid-email',
      };

      await expect(authService.register(invalidData)).rejects.toThrow();
    });

    it('should reject weak password', async () => {
      const invalidData = {
        ...validRegisterData,
        password: 'weak',
      };

      await expect(authService.register(invalidData)).rejects.toThrow();
    });

    it('should reject empty name', async () => {
      const invalidData = {
        ...validRegisterData,
        name: '',
      };

      await expect(authService.register(invalidData)).rejects.toThrow('Name is required');
    });

    it('should reject name exceeding 255 characters', async () => {
      const invalidData = {
        ...validRegisterData,
        name: 'a'.repeat(256),
      };

      await expect(authService.register(invalidData)).rejects.toThrow('Name must not exceed 255 characters');
    });

    it('should reject invalid role', async () => {
      const invalidData = {
        ...validRegisterData,
        role: 'invalid' as any,
      };

      await expect(authService.register(invalidData)).rejects.toThrow('Role must be either buyer or seller');
    });

    it('should reject duplicate email', async () => {
      // Mock: user already exists
      (mockPrismaClient.user.findUnique as jest.Mock).mockResolvedValue({
        id: 'existing-user-id',
        email: 'test@example.com',
      });

      await expect(authService.register(validRegisterData)).rejects.toThrow('User with this email already exists');
    });

    it('should normalize email to lowercase', async () => {
      const dataWithUppercaseEmail = {
        ...validRegisterData,
        email: 'Test@Example.COM',
      };

      (mockPrismaClient.user.findUnique as jest.Mock).mockResolvedValue(null);
      (mockPasswordHasher.hash as jest.Mock).mockResolvedValue('hashed-password');
      (mockPrismaClient.user.create as jest.Mock).mockResolvedValue({
        id: 'test-user-id',
        email: 'test@example.com',
      });

      await authService.register(dataWithUppercaseEmail);

      expect(mockPrismaClient.user.findUnique).toHaveBeenCalledWith({
        where: { email: 'test@example.com' },
      });
    });

    it('should trim whitespace from email and name', async () => {
      const dataWithWhitespace = {
        ...validRegisterData,
        email: '  test@example.com  ',
        name: '  Test User  ',
      };

      (mockPrismaClient.user.findUnique as jest.Mock).mockResolvedValue(null);
      (mockPasswordHasher.hash as jest.Mock).mockResolvedValue('hashed-password');
      (mockPrismaClient.user.create as jest.Mock).mockResolvedValue({
        id: 'test-user-id',
        email: 'test@example.com',
        name: 'Test User',
      });

      await authService.register(dataWithWhitespace);

      expect(mockPrismaClient.user.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            email: 'test@example.com',
            name: 'Test User',
          }),
        })
      );
    });
  });

  describe('verifyEmail', () => {
    it('should successfully verify email with valid token', async () => {
      const mockUser = {
        id: 'test-user-id',
        email: 'test@example.com',
        emailVerified: false,
        emailVerificationToken: 'valid-token',
        emailVerificationExpires: new Date(Date.now() + 24 * 60 * 60 * 1000), // 24 hours from now
      };

      (mockPrismaClient.user.findUnique as jest.Mock).mockResolvedValue(mockUser);
      (mockPrismaClient.user.update as jest.Mock).mockResolvedValue({
        ...mockUser,
        emailVerified: true,
      });

      await authService.verifyEmail('valid-token');

      expect(mockPrismaClient.user.update).toHaveBeenCalledWith({
        where: { id: 'test-user-id' },
        data: {
          emailVerified: true,
          emailVerificationToken: null,
          emailVerificationExpires: null,
        },
      });
    });

    it('should reject invalid token', async () => {
      (mockPrismaClient.user.findUnique as jest.Mock).mockResolvedValue(null);

      await expect(authService.verifyEmail('invalid-token')).rejects.toThrow('Invalid verification token');
    });

    it('should reject expired token', async () => {
      const mockUser = {
        id: 'test-user-id',
        email: 'test@example.com',
        emailVerified: false,
        emailVerificationToken: 'expired-token',
        emailVerificationExpires: new Date(Date.now() - 1000), // Expired
      };

      (mockPrismaClient.user.findUnique as jest.Mock).mockResolvedValue(mockUser);

      await expect(authService.verifyEmail('expired-token')).rejects.toThrow('Verification token has expired');
    });

    it('should reject already verified email', async () => {
      const mockUser = {
        id: 'test-user-id',
        email: 'test@example.com',
        emailVerified: true,
        emailVerificationToken: 'token',
        emailVerificationExpires: new Date(Date.now() + 24 * 60 * 60 * 1000),
      };

      (mockPrismaClient.user.findUnique as jest.Mock).mockResolvedValue(mockUser);

      await expect(authService.verifyEmail('token')).rejects.toThrow('Email already verified');
    });

    it('should reject empty token', async () => {
      await expect(authService.verifyEmail('')).rejects.toThrow('Invalid verification token');
    });
  });

  describe('resendVerificationEmail', () => {
    it('should successfully resend verification email', async () => {
      const mockUser = {
        id: 'test-user-id',
        email: 'test@example.com',
        emailVerified: false,
      };

      (mockPrismaClient.user.findUnique as jest.Mock).mockResolvedValue(mockUser);
      (mockPrismaClient.user.update as jest.Mock).mockResolvedValue(mockUser);

      await authService.resendVerificationEmail('test@example.com');

      expect(mockPrismaClient.user.update).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: 'test-user-id' },
          data: expect.objectContaining({
            emailVerificationToken: expect.any(String),
            emailVerificationExpires: expect.any(Date),
          }),
        })
      );
    });

    it('should reject if user not found', async () => {
      (mockPrismaClient.user.findUnique as jest.Mock).mockResolvedValue(null);

      await expect(authService.resendVerificationEmail('nonexistent@example.com')).rejects.toThrow('User not found');
    });

    it('should reject if email already verified', async () => {
      const mockUser = {
        id: 'test-user-id',
        email: 'test@example.com',
        emailVerified: true,
      };

      (mockPrismaClient.user.findUnique as jest.Mock).mockResolvedValue(mockUser);

      await expect(authService.resendVerificationEmail('test@example.com')).rejects.toThrow('Email already verified');
    });
  });

  describe('login - Account Locking (Requirement 1.6)', () => {
    const validLoginData = {
      email: 'test@example.com',
      password: 'TestPassword123!',
      ipAddress: '127.0.0.1',
      userAgent: 'test-agent',
      requestId: 'test-request-id',
    };

    it('should increment failed login attempts on wrong password', async () => {
      const mockUser = {
        id: 'test-user-id',
        email: 'test@example.com',
        passwordHash: 'hashed-password',
        name: 'Test User',
        role: 'buyer',
        emailVerified: true,
        failedLoginAttempts: 2,
        accountLockedUntil: null,
      };

      (mockPrismaClient.user.findFirst as jest.Mock).mockResolvedValue(mockUser);
      (mockPasswordHasher.verify as jest.Mock).mockResolvedValue(false);

      await expect(authService.login(validLoginData)).rejects.toThrow('Invalid email or password');

      expect(mockPrismaClient.user.update).toHaveBeenCalledWith({
        where: { id: 'test-user-id' },
        data: {
          failedLoginAttempts: 3,
          accountLockedUntil: null,
        },
      });
    });

    it('should lock account after 5 failed attempts', async () => {
      const mockUser = {
        id: 'test-user-id',
        email: 'test@example.com',
        passwordHash: 'hashed-password',
        name: 'Test User',
        role: 'buyer',
        emailVerified: true,
        failedLoginAttempts: 4,
        accountLockedUntil: null,
      };

      (mockPrismaClient.user.findFirst as jest.Mock).mockResolvedValue(mockUser);
      (mockPasswordHasher.verify as jest.Mock).mockResolvedValue(false);

      await expect(authService.login(validLoginData)).rejects.toThrow('Too many failed login attempts');

      expect(mockPrismaClient.user.update).toHaveBeenCalledWith({
        where: { id: 'test-user-id' },
        data: {
          failedLoginAttempts: 5,
          accountLockedUntil: expect.any(Date),
        },
      });

      // Verify lock duration is approximately 30 minutes
      const updateCall = (mockPrismaClient.user.update as jest.Mock).mock.calls[0][0];
      const lockUntil = updateCall.data.accountLockedUntil as Date;
      const lockDuration = lockUntil.getTime() - Date.now();

      expect(lockDuration).toBeGreaterThan(29 * 60 * 1000); // At least 29 minutes
      expect(lockDuration).toBeLessThan(31 * 60 * 1000); // At most 31 minutes
    });

    it('should reject login when account is locked', async () => {
      const lockUntil = new Date();
      lockUntil.setMinutes(lockUntil.getMinutes() + 15); // Locked for 15 more minutes

      const mockUser = {
        id: 'test-user-id',
        email: 'test@example.com',
        passwordHash: 'hashed-password',
        name: 'Test User',
        role: 'buyer',
        emailVerified: true,
        failedLoginAttempts: 5,
        accountLockedUntil: lockUntil,
      };

      (mockPrismaClient.user.findFirst as jest.Mock).mockResolvedValue(mockUser);

      await expect(authService.login(validLoginData)).rejects.toThrow(/locked/i);

      // Should not attempt password verification
      expect(mockPasswordHasher.verify).not.toHaveBeenCalled();
    });

    it('should reset failed attempts on successful login', async () => {
      const mockUser = {
        id: 'test-user-id',
        email: 'test@example.com',
        passwordHash: 'hashed-password',
        name: 'Test User',
        role: 'buyer',
        emailVerified: true,
        failedLoginAttempts: 3,
        accountLockedUntil: null,
      };

      (mockPrismaClient.user.findFirst as jest.Mock).mockResolvedValue(mockUser);
      (mockPasswordHasher.verify as jest.Mock).mockResolvedValue(true);

      // Mock session creation
      jest.mock('@secure-shopping/shared/cache', () => ({
        createSession: jest.fn().mockResolvedValue({
          sessionId: 'test-session-id',
          sessionData: {},
        }),
      }));

      await authService.login(validLoginData);

      // Verify failed attempts were reset
      expect(mockPrismaClient.user.update).toHaveBeenCalledWith({
        where: { id: 'test-user-id' },
        data: {
          failedLoginAttempts: 0,
          accountLockedUntil: null,
        },
      });
    });

    it('should allow login after lock period expires', async () => {
      const lockUntil = new Date();
      lockUntil.setMinutes(lockUntil.getMinutes() - 1); // Lock expired 1 minute ago

      const mockUser = {
        id: 'test-user-id',
        email: 'test@example.com',
        passwordHash: 'hashed-password',
        name: 'Test User',
        role: 'buyer',
        emailVerified: true,
        failedLoginAttempts: 5,
        accountLockedUntil: lockUntil,
      };

      (mockPrismaClient.user.findFirst as jest.Mock).mockResolvedValue(mockUser);
      (mockPasswordHasher.verify as jest.Mock).mockResolvedValue(true);

      // Mock session creation
      jest.mock('@secure-shopping/shared/cache', () => ({
        createSession: jest.fn().mockResolvedValue({
          sessionId: 'test-session-id',
          sessionData: {},
        }),
      }));

      const result = await authService.login(validLoginData);

      expect(result).toHaveProperty('accessToken');
      expect(result).toHaveProperty('refreshToken');
      expect(result).toHaveProperty('sessionId');
    });
  });
});
