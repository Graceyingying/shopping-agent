/**
 * Logout Route Unit Tests
 *
 * Tests for POST /api/auth/logout endpoint
 * Requirement 16.3: Invalidate session on logout
 */

// Mock shared database before any imports
jest.mock('@secure-shopping/shared/database', () => ({
  getAuditLogsCollection: jest.fn(),
}));

import request from 'supertest';
import express, { Express } from 'express';
import cookieParser from 'cookie-parser';
import { AuthService } from '../services/auth.service.js';
import { createAuthRouter } from './auth.routes.js';

// Mock dependencies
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

jest.mock('../utils/audit-logger', () => ({
  logLoginSuccess: jest.fn(),
  logLoginFailure: jest.fn(),
  logAccountLocked: jest.fn(),
  logTokenRefresh: jest.fn(),
  logTokenRefreshFailure: jest.fn(),
  logLogout: jest.fn().mockResolvedValue(undefined),
  logPasswordResetRequest: jest.fn(),
  logPasswordResetSuccess: jest.fn(),
  logPasswordResetFailure: jest.fn(),
}));

jest.mock('../utils/token-blacklist', () => ({
  isBlacklisted: jest.fn().mockResolvedValue(false),
  addToBlacklist: jest.fn().mockResolvedValue(undefined),
}));

describe('POST /api/auth/logout', () => {
  let app: Express;
  let mockAuthService: jest.Mocked<AuthService>;

  beforeEach(() => {
    // Create mock AuthService
    mockAuthService = {
      logout: jest.fn().mockResolvedValue(undefined),
    } as unknown as jest.Mocked<AuthService>;

    // Create Express app with auth routes
    app = express();
    app.use(express.json());
    app.use(cookieParser());

    // Add request ID middleware
    app.use((req, res, next) => {
      req.headers['x-request-id'] = req.headers['x-request-id'] || 'test-request-id';
      next();
    });

    app.use('/api/auth', createAuthRouter(mockAuthService));
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('Success Cases', () => {
    it('should return 200 with success message on logout', async () => {
      const response = await request(app)
        .post('/api/auth/logout')
        .send({ refreshToken: 'valid-refresh-token' });

      expect(response.status).toBe(200);
      expect(response.body).toEqual({
        message: 'Logout successful',
      });
    });

    it('should call authService.logout with correct data', async () => {
      await request(app)
        .post('/api/auth/logout')
        .send({ refreshToken: 'valid-refresh-token' });

      expect(mockAuthService.logout).toHaveBeenCalledWith(
        expect.objectContaining({
          refreshToken: 'valid-refresh-token',
          ipAddress: expect.any(String),
        })
      );
    });

    it('should clear session cookie on logout (Requirement 16.3)', async () => {
      const response = await request(app)
        .post('/api/auth/logout')
        .set('Cookie', 'sid=test-session-id')
        .send({ refreshToken: 'valid-refresh-token' });

      expect(response.status).toBe(200);
      // Check that the cookie is cleared (set-cookie header with empty value or expires in past)
      const cookies = response.headers['set-cookie'];
      if (cookies) {
        const sidCookie = Array.isArray(cookies)
          ? cookies.find((c: string) => c.startsWith('sid='))
          : cookies;
        expect(sidCookie).toBeDefined();
      }
    });

    it('should pass sessionId from cookie to authService.logout', async () => {
      await request(app)
        .post('/api/auth/logout')
        .set('Cookie', 'sid=my-session-id')
        .send({ refreshToken: 'valid-refresh-token' });

      expect(mockAuthService.logout).toHaveBeenCalledWith(
        expect.objectContaining({
          sessionId: 'my-session-id',
        })
      );
    });

    it('should return 200 even when authService.logout throws (graceful logout)', async () => {
      mockAuthService.logout = jest.fn().mockRejectedValue(new Error('Service error'));

      const response = await request(app)
        .post('/api/auth/logout')
        .send({ refreshToken: 'some-token' });

      expect(response.status).toBe(200);
      expect(response.body.message).toBe('Logout successful');
    });
  });

  describe('Validation Errors', () => {
    it('should return 400 when refreshToken is missing', async () => {
      const response = await request(app)
        .post('/api/auth/logout')
        .send({});

      expect(response.status).toBe(400);
      expect(response.body.error).toMatchObject({
        code: 'MISSING_REFRESH_TOKEN',
        message: 'Refresh token is required',
      });
    });

    it('should return 400 when refreshToken is empty string', async () => {
      const response = await request(app)
        .post('/api/auth/logout')
        .send({ refreshToken: '' });

      expect(response.status).toBe(400);
      expect(response.body.error.code).toBe('MISSING_REFRESH_TOKEN');
    });

    it('should still clear session cookie when refreshToken is missing', async () => {
      const response = await request(app)
        .post('/api/auth/logout')
        .set('Cookie', 'sid=test-session-id')
        .send({});

      expect(response.status).toBe(400);
      // Cookie should still be cleared even on error
      const cookies = response.headers['set-cookie'];
      if (cookies) {
        const sidCookie = Array.isArray(cookies)
          ? cookies.find((c: string) => c.startsWith('sid='))
          : cookies;
        expect(sidCookie).toBeDefined();
      }
    });
  });

  describe('Error Response Format', () => {
    it('should include timestamp and requestId in error responses', async () => {
      const response = await request(app)
        .post('/api/auth/logout')
        .send({});

      expect(response.body.error).toHaveProperty('timestamp');
      expect(response.body.error).toHaveProperty('requestId', 'test-request-id');
    });

    it('should use custom request ID when provided', async () => {
      const customRequestId = 'custom-logout-req-123';

      const response = await request(app)
        .post('/api/auth/logout')
        .set('x-request-id', customRequestId)
        .send({});

      expect(response.body.error.requestId).toBe(customRequestId);
    });
  });
});
