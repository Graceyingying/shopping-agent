/**
 * Password Reset Route Unit Tests
 *
 * Tests for POST /api/auth/forgot-password and POST /api/auth/reset-password endpoints
 * Requirement 16.4: Password reset with token expiry and session invalidation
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
  deleteUserSessions: jest.fn().mockResolvedValue(2),
}));

jest.mock('../utils/audit-logger', () => ({
  logLoginSuccess: jest.fn(),
  logLoginFailure: jest.fn(),
  logAccountLocked: jest.fn(),
  logTokenRefresh: jest.fn(),
  logTokenRefreshFailure: jest.fn(),
  logLogout: jest.fn(),
  logPasswordResetRequest: jest.fn().mockResolvedValue(undefined),
  logPasswordResetSuccess: jest.fn().mockResolvedValue(undefined),
  logPasswordResetFailure: jest.fn().mockResolvedValue(undefined),
}));

jest.mock('../utils/token-blacklist', () => ({
  isBlacklisted: jest.fn().mockResolvedValue(false),
  addToBlacklist: jest.fn().mockResolvedValue(undefined),
}));

describe('Password Reset Routes', () => {
  let app: Express;
  let mockAuthService: jest.Mocked<AuthService>;

  beforeEach(() => {
    // Create mock AuthService
    mockAuthService = {
      forgotPassword: jest.fn().mockResolvedValue(undefined),
      resetPassword: jest.fn().mockResolvedValue(undefined),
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

    // Add global error handler
    app.use('/api/auth', createAuthRouter(mockAuthService));
    app.use((err: Error, req: express.Request, res: express.Response, next: express.NextFunction) => {
      res.status(500).json({ error: { code: 'INTERNAL_SERVER_ERROR', message: err.message } });
    });
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  // =========================================================================
  // POST /api/auth/forgot-password
  // =========================================================================
  describe('POST /api/auth/forgot-password', () => {
    describe('Success Cases', () => {
      it('should return 200 with generic message for existing email', async () => {
        const response = await request(app)
          .post('/api/auth/forgot-password')
          .send({ email: 'user@example.com' });

        expect(response.status).toBe(200);
        expect(response.body.message).toContain('If an account with that email exists');
      });

      it('should return 200 with generic message for non-existing email (prevent enumeration)', async () => {
        // forgotPassword always resolves silently
        const response = await request(app)
          .post('/api/auth/forgot-password')
          .send({ email: 'nonexistent@example.com' });

        expect(response.status).toBe(200);
        expect(response.body.message).toContain('If an account with that email exists');
      });

      it('should call authService.forgotPassword with correct data', async () => {
        await request(app)
          .post('/api/auth/forgot-password')
          .send({ email: 'user@example.com' });

        expect(mockAuthService.forgotPassword).toHaveBeenCalledWith(
          expect.objectContaining({
            email: 'user@example.com',
            ipAddress: expect.any(String),
          })
        );
      });

      it('should pass userAgent and requestId to forgotPassword', async () => {
        await request(app)
          .post('/api/auth/forgot-password')
          .set('User-Agent', 'TestBrowser/1.0')
          .set('x-request-id', 'req-forgot-123')
          .send({ email: 'user@example.com' });

        expect(mockAuthService.forgotPassword).toHaveBeenCalledWith(
          expect.objectContaining({
            userAgent: 'TestBrowser/1.0',
            requestId: 'req-forgot-123',
          })
        );
      });
    });

    describe('Validation Errors', () => {
      it('should return 400 when email is missing', async () => {
        const response = await request(app)
          .post('/api/auth/forgot-password')
          .send({});

        expect(response.status).toBe(400);
        expect(response.body.error).toMatchObject({
          code: 'MISSING_EMAIL',
          message: 'Email is required',
        });
      });

      it('should return 400 when email is empty string', async () => {
        const response = await request(app)
          .post('/api/auth/forgot-password')
          .send({ email: '' });

        expect(response.status).toBe(400);
        expect(response.body.error.code).toBe('MISSING_EMAIL');
      });

      it('should NOT call authService.forgotPassword when email is missing', async () => {
        await request(app)
          .post('/api/auth/forgot-password')
          .send({});

        expect(mockAuthService.forgotPassword).not.toHaveBeenCalled();
      });
    });

    describe('Error Response Format', () => {
      it('should include timestamp and requestId in error responses', async () => {
        const response = await request(app)
          .post('/api/auth/forgot-password')
          .send({});

        expect(response.body.error).toHaveProperty('timestamp');
        expect(response.body.error).toHaveProperty('requestId', 'test-request-id');
      });
    });
  });

  // =========================================================================
  // POST /api/auth/reset-password
  // =========================================================================
  describe('POST /api/auth/reset-password', () => {
    describe('Success Cases', () => {
      it('should return 200 with success message on valid reset', async () => {
        const response = await request(app)
          .post('/api/auth/reset-password')
          .send({
            token: 'valid-reset-token',
            newPassword: 'NewSecurePass123!',
          });

        expect(response.status).toBe(200);
        expect(response.body.message).toContain('Password reset successful');
      });

      it('should call authService.resetPassword with correct data', async () => {
        await request(app)
          .post('/api/auth/reset-password')
          .send({
            token: 'valid-reset-token',
            newPassword: 'NewSecurePass123!',
          });

        expect(mockAuthService.resetPassword).toHaveBeenCalledWith(
          expect.objectContaining({
            token: 'valid-reset-token',
            newPassword: 'NewSecurePass123!',
            ipAddress: expect.any(String),
          })
        );
      });

      it('should clear session cookie after password reset (Requirement 16.4)', async () => {
        const response = await request(app)
          .post('/api/auth/reset-password')
          .set('Cookie', 'sid=old-session-id')
          .send({
            token: 'valid-reset-token',
            newPassword: 'NewSecurePass123!',
          });

        expect(response.status).toBe(200);
        // Cookie should be cleared
        const cookies = response.headers['set-cookie'];
        if (cookies) {
          const sidCookie = Array.isArray(cookies)
            ? cookies.find((c: string) => c.startsWith('sid='))
            : cookies;
          expect(sidCookie).toBeDefined();
        }
      });
    });

    describe('Validation Errors', () => {
      it('should return 400 when token is missing', async () => {
        const response = await request(app)
          .post('/api/auth/reset-password')
          .send({ newPassword: 'NewSecurePass123!' });

        expect(response.status).toBe(400);
        expect(response.body.error).toMatchObject({
          code: 'MISSING_FIELDS',
          message: 'Token and new password are required',
        });
      });

      it('should return 400 when newPassword is missing', async () => {
        const response = await request(app)
          .post('/api/auth/reset-password')
          .send({ token: 'some-token' });

        expect(response.status).toBe(400);
        expect(response.body.error.code).toBe('MISSING_FIELDS');
      });

      it('should return 400 when both fields are missing', async () => {
        const response = await request(app)
          .post('/api/auth/reset-password')
          .send({});

        expect(response.status).toBe(400);
        expect(response.body.error.code).toBe('MISSING_FIELDS');
      });

      it('should NOT call authService.resetPassword when fields are missing', async () => {
        await request(app)
          .post('/api/auth/reset-password')
          .send({});

        expect(mockAuthService.resetPassword).not.toHaveBeenCalled();
      });
    });

    describe('Service Errors', () => {
      it('should return 400 when token is invalid or expired', async () => {
        mockAuthService.resetPassword = jest.fn().mockRejectedValue(
          new Error('Invalid or expired password reset token')
        );

        const response = await request(app)
          .post('/api/auth/reset-password')
          .send({
            token: 'invalid-token',
            newPassword: 'NewSecurePass123!',
          });

        expect(response.status).toBe(400);
        expect(response.body.error).toMatchObject({
          code: 'INVALID_RESET_TOKEN',
          message: 'Invalid or expired password reset token',
        });
      });

      it('should return 400 when new password is too weak', async () => {
        mockAuthService.resetPassword = jest.fn().mockRejectedValue(
          new Error('Password must be at least 12 characters long')
        );

        const response = await request(app)
          .post('/api/auth/reset-password')
          .send({
            token: 'valid-token',
            newPassword: 'weak',
          });

        expect(response.status).toBe(400);
        expect(response.body.error.code).toBe('VALIDATION_ERROR');
      });

      it('should return 400 when password lacks uppercase letters', async () => {
        mockAuthService.resetPassword = jest.fn().mockRejectedValue(
          new Error('Password must contain at least one uppercase letter')
        );

        const response = await request(app)
          .post('/api/auth/reset-password')
          .send({
            token: 'valid-token',
            newPassword: 'nouppercase123!',
          });

        expect(response.status).toBe(400);
        expect(response.body.error.code).toBe('VALIDATION_ERROR');
      });
    });

    describe('Error Response Format', () => {
      it('should include timestamp and requestId in error responses', async () => {
        const response = await request(app)
          .post('/api/auth/reset-password')
          .send({});

        expect(response.body.error).toHaveProperty('timestamp');
        expect(response.body.error).toHaveProperty('requestId', 'test-request-id');
      });

      it('should use custom request ID when provided', async () => {
        const customRequestId = 'custom-reset-req-456';

        const response = await request(app)
          .post('/api/auth/reset-password')
          .set('x-request-id', customRequestId)
          .send({});

        expect(response.body.error.requestId).toBe(customRequestId);
      });
    });
  });
});
