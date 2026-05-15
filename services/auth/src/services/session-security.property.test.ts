/**
 * Property-Based Tests for Session Security
 *
 * **Validates: Requirements 1.7, 16.2, 16.5**
 *
 * Feature: secure-shopping-agent-platform
 * Property 14: Session security
 *
 * For any successful login, the generated Session Cookie must include
 * HttpOnly, Secure, and SameSite attributes.
 * Session ID must be at least 128 bits (16 bytes) of random data.
 */

import * as fc from 'fast-check';
import request from 'supertest';
import express, { Express } from 'express';
import cookieParser from 'cookie-parser';
import { PrismaClient } from '@prisma/client';
import { AuthService } from './auth.service.js';
import { PasswordHasher } from '../utils/password-hasher.js';
import { createAuthRouter } from '../routes/auth.routes.js';
import { generateSessionId } from '@secure-shopping/shared/cache';

// Mock bcrypt to avoid native module compilation requirement
jest.mock('bcrypt', () => ({
  hash: jest.fn().mockResolvedValue('$2b$12$mockedHashValue'),
  compare: jest.fn().mockResolvedValue(true),
  genSalt: jest.fn().mockResolvedValue('$2b$12$mockedSalt'),
}));

// Mock Prisma to avoid database requirement
const mockUser = {
  id: 'test-user-id',
  email: 'test@example.com',
  passwordHash: '$2b$12$mockedHashValue',
  name: 'Test User',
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
};

jest.mock('@prisma/client', () => ({
  PrismaClient: jest.fn().mockImplementation(() => {
    // Shared store so create/findFirst/findUnique/delete are consistent within a test run
    const userStore = new Map<string, typeof mockUser>();

    return {
      user: {
        findUnique: jest.fn().mockImplementation((args: { where: { email?: string; emailVerificationToken?: string } }) => {
          if (args.where.email) {
            const user = userStore.get(args.where.email);
            return Promise.resolve(user ?? null);
          }
          return Promise.resolve(null);
        }),
        // login() uses findFirst with { email, deletedAt: null }
        findFirst: jest.fn().mockImplementation((args: { where: { email?: string; deletedAt?: null } }) => {
          if (args.where.email) {
            const user = userStore.get(args.where.email);
            if (user && (args.where.deletedAt === null || args.where.deletedAt === undefined)) {
              return Promise.resolve(user ?? null);
            }
          }
          return Promise.resolve(null);
        }),
        create: jest.fn().mockImplementation((args: { data: { email: string; name: string; role: string; passwordHash: string; emailVerified: boolean } }) => {
          const user = {
            ...mockUser,
            id: `user-${Date.now()}-${Math.random().toString(36).slice(2)}`,
            ...args.data,
          };
          userStore.set(args.data.email, user);
          return Promise.resolve(user);
        }),
        update: jest.fn().mockImplementation((args: { where: { id: string }; data: object }) => {
          return Promise.resolve({ ...mockUser, ...args.data });
        }),
        delete: jest.fn().mockImplementation((args: { where: { id: string } }) => {
          // Remove from store
          for (const [email, u] of userStore.entries()) {
            if (u.id === args.where.id) userStore.delete(email);
          }
          return Promise.resolve(mockUser);
        }),
      },
      $disconnect: jest.fn().mockResolvedValue(undefined),
      $connect: jest.fn().mockResolvedValue(undefined),
    };
  }),
}));

// Mock dependencies
jest.mock('@secure-shopping/shared/cache', () => {
  // Import the actual generateSessionId from the real module
  const actualModule = jest.requireActual('@secure-shopping/shared/cache');
  return {
    ...actualModule,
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
  };
});

jest.mock('../utils/audit-logger', () => ({
  logLoginSuccess: jest.fn().mockResolvedValue(undefined),
  logLoginFailure: jest.fn().mockResolvedValue(undefined),
  logAccountLocked: jest.fn().mockResolvedValue(undefined),
}));

describe('Property 14: Session security', () => {
  let app: Express;
  let prisma: PrismaClient;
  let authService: AuthService;
  let passwordHasher: PasswordHasher;

  beforeAll(() => {
    prisma = new PrismaClient();
    passwordHasher = new PasswordHasher();
    authService = new AuthService(prisma, passwordHasher);

    app = express();
    app.use(express.json());
    app.use(cookieParser());
    app.use('/api/auth', createAuthRouter(authService));
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  /**
   * Property: Session cookie always has HttpOnly attribute
   *
   * For any successful login, the session cookie must have HttpOnly=true
   * to prevent JavaScript access and XSS attacks.
   */
  it('should always set HttpOnly attribute on session cookie', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.record({
          name: fc.string({ minLength: 1, maxLength: 50 }).filter(s => s.trim().length > 0),
          role: fc.constantFrom('buyer', 'seller'),
        }),
        async (userData) => {
          const testEmail = `session-${Date.now()}-${Math.random()}@example.com`;
          const password = 'TestPassword123!';
          const hashedPassword = await passwordHasher.hash(password);

          const user = await prisma.user.create({
            data: {
              email: testEmail,
              passwordHash: hashedPassword,
              name: userData.name,
              role: userData.role,
              emailVerified: true,
            },
          });

          try {
            const response = await request(app)
              .post('/api/auth/login')
              .send({
                email: testEmail,
                password: password,
              });

            expect(response.status).toBe(200);

            // Property: Session cookie must have HttpOnly attribute
            const cookies = response.headers['set-cookie'];
            expect(cookies).toBeDefined();
            expect(Array.isArray(cookies)).toBe(true);

            const sessionCookie = cookies.find((cookie: string) =>
              cookie.startsWith('sid=')
            );
            expect(sessionCookie).toBeDefined();
            expect(sessionCookie).toContain('HttpOnly');
          } finally {
            // Cleanup
            await prisma.user.delete({ where: { id: user.id } });
          }
        }
      ),
      { numRuns: 100 }
    );
  });

  /**
   * Property: Session cookie has SameSite attribute
   *
   * For any successful login, the session cookie must have SameSite attribute
   * to prevent CSRF attacks.
   */
  it('should always set SameSite attribute on session cookie', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.record({
          name: fc.string({ minLength: 1, maxLength: 50 }).filter(s => s.trim().length > 0),
          role: fc.constantFrom('buyer', 'seller'),
        }),
        async (userData) => {
          const testEmail = `samesite-${Date.now()}-${Math.random()}@example.com`;
          const password = 'TestPassword123!';
          const hashedPassword = await passwordHasher.hash(password);

          const user = await prisma.user.create({
            data: {
              email: testEmail,
              passwordHash: hashedPassword,
              name: userData.name,
              role: userData.role,
              emailVerified: true,
            },
          });

          try {
            const response = await request(app)
              .post('/api/auth/login')
              .send({
                email: testEmail,
                password: password,
              });

            expect(response.status).toBe(200);

            // Property: Session cookie must have SameSite attribute
            const cookies = response.headers['set-cookie'];
            const sessionCookie = cookies.find((cookie: string) =>
              cookie.startsWith('sid=')
            );
            expect(sessionCookie).toBeDefined();
            expect(sessionCookie).toMatch(/SameSite=(Strict|Lax|None)/i);
          } finally {
            // Cleanup
            await prisma.user.delete({ where: { id: user.id } });
          }
        }
      ),
      { numRuns: 100 }
    );
  });

  /**
   * Property: Session cookie has appropriate Max-Age
   *
   * For any successful login, the session cookie should have a Max-Age
   * of 30 minutes (1800 seconds) as per requirement 1.8.
   */
  it('should set session cookie with 30 minute expiration', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.record({
          name: fc.string({ minLength: 1, maxLength: 50 }).filter(s => s.trim().length > 0),
          role: fc.constantFrom('buyer', 'seller'),
        }),
        async (userData) => {
          const testEmail = `maxage-${Date.now()}-${Math.random()}@example.com`;
          const password = 'TestPassword123!';
          const hashedPassword = await passwordHasher.hash(password);

          const user = await prisma.user.create({
            data: {
              email: testEmail,
              passwordHash: hashedPassword,
              name: userData.name,
              role: userData.role,
              emailVerified: true,
            },
          });

          try {
            const response = await request(app)
              .post('/api/auth/login')
              .send({
                email: testEmail,
                password: password,
              });

            expect(response.status).toBe(200);

            // Property: Session cookie must have Max-Age of 30 minutes (1800 seconds)
            const cookies = response.headers['set-cookie'];
            const sessionCookie = cookies.find((cookie: string) =>
              cookie.startsWith('sid=')
            );
            expect(sessionCookie).toBeDefined();
            expect(sessionCookie).toMatch(/Max-Age=1800/);
          } finally {
            // Cleanup
            await prisma.user.delete({ where: { id: user.id } });
          }
        }
      ),
      { numRuns: 100 }
    );
  });

  /**
   * Property: JWT tokens are always generated on successful login
   *
   * For any successful login, both accessToken and refreshToken must be
   * present in the response.
   */
  it('should always generate JWT tokens on successful login', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.record({
          name: fc.string({ minLength: 1, maxLength: 50 }).filter(s => s.trim().length > 0),
          role: fc.constantFrom('buyer', 'seller'),
        }),
        async (userData) => {
          const testEmail = `jwt-${Date.now()}-${Math.random()}@example.com`;
          const password = 'TestPassword123!';
          const hashedPassword = await passwordHasher.hash(password);

          const user = await prisma.user.create({
            data: {
              email: testEmail,
              passwordHash: hashedPassword,
              name: userData.name,
              role: userData.role,
              emailVerified: true,
            },
          });

          try {
            const response = await request(app)
              .post('/api/auth/login')
              .send({
                email: testEmail,
                password: password,
              });

            expect(response.status).toBe(200);

            // Property: Both tokens must be present
            expect(response.body).toHaveProperty('accessToken');
            expect(response.body).toHaveProperty('refreshToken');

            // Property: Tokens must be non-empty strings
            expect(typeof response.body.accessToken).toBe('string');
            expect(typeof response.body.refreshToken).toBe('string');
            expect(response.body.accessToken.length).toBeGreaterThan(0);
            expect(response.body.refreshToken.length).toBeGreaterThan(0);

            // Property: Tokens must be different
            expect(response.body.accessToken).not.toBe(response.body.refreshToken);
          } finally {
            // Cleanup
            await prisma.user.delete({ where: { id: user.id } });
          }
        }
      ),
      { numRuns: 100 }
    );
  });

  /**
   * Property: User information is always returned on successful login
   *
   * For any successful login, the response must include user information
   * (id, email, name, role) and it must match the authenticated user.
   */
  it('should always return correct user information on successful login', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.record({
          name: fc.string({ minLength: 1, maxLength: 50 }).filter(s => s.trim().length > 0),
          role: fc.constantFrom('buyer', 'seller'),
        }),
        async (userData) => {
          const testEmail = `userinfo-${Date.now()}-${Math.random()}@example.com`;
          const password = 'TestPassword123!';
          const hashedPassword = await passwordHasher.hash(password);

          const user = await prisma.user.create({
            data: {
              email: testEmail,
              passwordHash: hashedPassword,
              name: userData.name,
              role: userData.role,
              emailVerified: true,
            },
          });

          try {
            const response = await request(app)
              .post('/api/auth/login')
              .send({
                email: testEmail,
                password: password,
              });

            expect(response.status).toBe(200);

            // Property: User object must be present with correct fields
            expect(response.body).toHaveProperty('user');
            expect(response.body.user).toHaveProperty('id');
            expect(response.body.user).toHaveProperty('email');
            expect(response.body.user).toHaveProperty('name');
            expect(response.body.user).toHaveProperty('role');

            // Property: User information must match the authenticated user
            expect(response.body.user.id).toBe(user.id);
            expect(response.body.user.email).toBe(testEmail);
            expect(response.body.user.name).toBe(userData.name);
            expect(response.body.user.role).toBe(userData.role);
          } finally {
            // Cleanup
            await prisma.user.delete({ where: { id: user.id } });
          }
        }
      ),
      { numRuns: 100 }
    );
  });

  /**
   * Property: Session cookie has Secure attribute in production
   *
   * For any successful login in production environment, the session cookie
   * must have the Secure attribute to prevent transmission over HTTP.
   * In non-production environments, the attribute is optional (environment-aware).
   *
   * **Validates: Requirements 1.7, 16.5**
   */
  it('should set Secure attribute on session cookie in production environment', async () => {
    // Create a production-mode app using config injection (avoids mutating process.env)
    const prodApp = express();
    prodApp.use(express.json());
    prodApp.use(cookieParser());
    prodApp.use('/api/auth', createAuthRouter(authService, { secureCookies: true }));

    await fc.assert(
      fc.asyncProperty(
        fc.record({
          name: fc.string({ minLength: 1, maxLength: 50 }).filter(s => s.trim().length > 0),
          role: fc.constantFrom('buyer', 'seller'),
        }),
        async (userData) => {
          const testEmail = `secure-${Date.now()}-${Math.random()}@example.com`;
          const password = 'TestPassword123!';
          const hashedPassword = await passwordHasher.hash(password);

          const user = await prisma.user.create({
            data: {
              email: testEmail,
              passwordHash: hashedPassword,
              name: userData.name,
              role: userData.role,
              emailVerified: true,
            },
          });

          try {
            const response = await request(prodApp)
              .post('/api/auth/login')
              .send({
                email: testEmail,
                password: password,
              });

            expect(response.status).toBe(200);

            // Property: Session cookie must have Secure attribute when secureCookies=true
            const cookies = response.headers['set-cookie'];
            expect(cookies).toBeDefined();
            expect(Array.isArray(cookies)).toBe(true);

            const sessionCookie = cookies.find((cookie: string) =>
              cookie.startsWith('sid=')
            );
            expect(sessionCookie).toBeDefined();
            expect(sessionCookie).toContain('Secure');
          } finally {
            await prisma.user.delete({ where: { id: user.id } });
          }
        }
      ),
      { numRuns: 100 }
    );
  });

  /**
   * Property: Session ID is at least 128 bits (16 bytes) of random data
   *
   * For any generated session ID, it must contain at least 128 bits of
   * entropy to prevent brute-force session hijacking attacks.
   *
   * **Validates: Requirement 16.2**
   */
  it('should generate session IDs with at least 128 bits of entropy', () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 1, max: 100 }),
        (_iteration) => {
          const sessionId = generateSessionId();

          // Property: Session ID must be a non-empty string
          expect(typeof sessionId).toBe('string');
          expect(sessionId.length).toBeGreaterThan(0);

          // Property: Session ID must be hex-encoded, so 128 bits = 16 bytes = 32 hex chars minimum
          // Our implementation uses 32 bytes = 256 bits = 64 hex chars (exceeds requirement)
          const hexPattern = /^[0-9a-f]+$/i;
          expect(sessionId).toMatch(hexPattern);

          // 128 bits = 16 bytes = 32 hex characters minimum
          const minHexLength = 32; // 128 bits / 4 bits per hex char
          expect(sessionId.length).toBeGreaterThanOrEqual(minHexLength);

          return true;
        }
      ),
      { numRuns: 1000 }
    );
  });

  /**
   * Property: Session IDs are unique across multiple generations
   *
   * For any set of generated session IDs, no two should be identical,
   * ensuring uniqueness and preventing session collision attacks.
   *
   * **Validates: Requirement 16.2**
   */
  it('should generate unique session IDs across multiple calls', () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 2, max: 100 }),
        (count) => {
          const sessionIds = new Set<string>();

          for (let i = 0; i < count; i++) {
            const sessionId = generateSessionId();
            sessionIds.add(sessionId);
          }

          // Property: All generated session IDs must be unique
          expect(sessionIds.size).toBe(count);

          return true;
        }
      ),
      { numRuns: 1000 }
    );
  });
});
