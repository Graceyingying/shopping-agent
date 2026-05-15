/**
 * Login Route Mock-Based Unit Tests
 *
 * Tests for POST /api/auth/login endpoint using mocked AuthService
 * This covers the route handler branches without requiring a real database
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

describe('POST /api/auth/login (mock-based)', () => {
  let app: Express;
  let mockAuthService: jest.Mocked<AuthService>;

  beforeEach(() => {
    // Create mock AuthService
    mockAuthService = {
      login: jest.fn(),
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

    // Global error handler
    app.use((err: Error, req: express.Request, res: express.Response, next: express.NextFunction) => {
      res.status(500).json({
        error: {
          code: 'INTERNAL_SERVER_ERROR',
          message: 'An unexpected error occurred',
          timestamp: new Date().toISOString(),
          requestId: req.headers['x-request-id'] || 'unknown',
        },
      });
    });
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('Validation Errors (400)', () => {
    it('should return 400 when email is missing', async () => {
      const response = await request(app)
        .post('/api/auth/login')
        .send({ password: 'TestPassword123!' });

      expect(response.status).toBe(400);
      expect(response.body.error.code).toBe('MISSING_FIELDS');
      expect(mockAuthService.login).not.toHaveBeenCalled();
    });

    it('should return 400 when password is missing', async () => {
      const response = await request(app)
        .post('/api/auth/login')
        .send({ email: 'test@example.com' });

      expect(response.status).toBe(400);
      expect(response.body.error.code).toBe('MISSING_FIELDS');
    });

    it('should return 400 when both fields are missing', async () => {
      const response = await request(app)
        .post('/api/auth/login')
        .send({});

      expect(response.status).toBe(400);
      expect(response.body.error.code).toBe('MISSING_FIELDS');
    });
  });

  describe('Success Cases (200)', () => {
    it('should return 200 with tokens on successful login', async () => {
      mockAuthService.login.mockResolvedValue({
        accessToken: 'access-token-123',
        refreshToken: 'refresh-token-456',
        sessionId: 'session-id-789',
        user: {
          id: 'user-id',
          email: 'test@example.com',
          name: 'Test User',
          role: 'buyer',
        },
      });

      const response = await request(app)
        .post('/api/auth/login')
        .send({
          email: 'test@example.com',
          password: 'TestPassword123!',
        });

      expect(response.status).toBe(200);
      expect(response.body).toHaveProperty('accessToken', 'access-token-123');
      expect(response.body).toHaveProperty('refreshToken', 'refresh-token-456');
      expect(response.body).toHaveProperty('user');
      expect(response.body.user.email).toBe('test@example.com');
    });

    it('should set session cookie with HttpOnly and SameSite attributes', async () => {
      mockAuthService.login.mockResolvedValue({
        accessToken: 'access-token',
        refreshToken: 'refresh-token',
        sessionId: 'test-session-id',
        user: {
          id: 'user-id',
          email: 'test@example.com',
          name: 'Test User',
          role: 'buyer',
        },
      });

      const response = await request(app)
        .post('/api/auth/login')
        .send({
          email: 'test@example.com',
          password: 'TestPassword123!',
        });

      expect(response.status).toBe(200);
      const cookies = response.headers['set-cookie'];
      expect(cookies).toBeDefined();
      const sidCookie = Array.isArray(cookies)
        ? cookies.find((c: string) => c.startsWith('sid='))
        : cookies;
      expect(sidCookie).toBeDefined();
      expect(sidCookie).toContain('HttpOnly');
      expect(sidCookie).toContain('SameSite=Strict');
    });

    it('should pass IP address from X-Forwarded-For header to authService', async () => {
      mockAuthService.login.mockResolvedValue({
        accessToken: 'token',
        refreshToken: 'refresh',
        sessionId: 'session',
        user: { id: 'id', email: 'test@example.com', name: 'Test', role: 'buyer' },
      });

      await request(app)
        .post('/api/auth/login')
        .set('X-Forwarded-For', '203.0.113.5, 10.0.0.1')
        .send({ email: 'test@example.com', password: 'TestPassword123!' });

      expect(mockAuthService.login).toHaveBeenCalledWith(
        expect.objectContaining({
          ipAddress: '203.0.113.5',
        })
      );
    });

    it('should not include sessionId in response body', async () => {
      mockAuthService.login.mockResolvedValue({
        accessToken: 'access-token',
        refreshToken: 'refresh-token',
        sessionId: 'session-id',
        user: { id: 'id', email: 'test@example.com', name: 'Test', role: 'buyer' },
      });

      const response = await request(app)
        .post('/api/auth/login')
        .send({ email: 'test@example.com', password: 'TestPassword123!' });

      expect(response.body).not.toHaveProperty('sessionId');
    });
  });

  describe('Authentication Errors', () => {
    it('should return 401 for invalid credentials', async () => {
      mockAuthService.login.mockRejectedValue(new Error('Invalid email or password'));

      const response = await request(app)
        .post('/api/auth/login')
        .send({ email: 'test@example.com', password: 'WrongPassword123!' });

      expect(response.status).toBe(401);
      expect(response.body.error.code).toBe('INVALID_CREDENTIALS');
    });

    it('should return 401 for invalid email format', async () => {
      mockAuthService.login.mockRejectedValue(new Error('Invalid email format'));

      const response = await request(app)
        .post('/api/auth/login')
        .send({ email: 'invalid-email', password: 'TestPassword123!' });

      expect(response.status).toBe(401);
      expect(response.body.error.code).toBe('INVALID_CREDENTIALS');
    });

    it('should return 403 for locked account', async () => {
      mockAuthService.login.mockRejectedValue(
        new Error('Account is locked due to too many failed login attempts. Please try again in 25 minutes.')
      );

      const response = await request(app)
        .post('/api/auth/login')
        .send({ email: 'test@example.com', password: 'TestPassword123!' });

      expect(response.status).toBe(403);
      expect(response.body.error.code).toBe('ACCOUNT_LOCKED');
    });

    it('should return 403 for unverified email', async () => {
      mockAuthService.login.mockRejectedValue(
        new Error('Please verify your email before logging in')
      );

      const response = await request(app)
        .post('/api/auth/login')
        .send({ email: 'test@example.com', password: 'TestPassword123!' });

      expect(response.status).toBe(403);
      expect(response.body.error.code).toBe('EMAIL_NOT_VERIFIED');
    });

    it('should return 500 for unexpected errors', async () => {
      mockAuthService.login.mockRejectedValue(new Error('Database connection failed'));

      const response = await request(app)
        .post('/api/auth/login')
        .send({ email: 'test@example.com', password: 'TestPassword123!' });

      expect(response.status).toBe(500);
    });
  });

  describe('Error Response Format', () => {
    it('should include timestamp and requestId in error responses', async () => {
      const response = await request(app)
        .post('/api/auth/login')
        .send({});

      expect(response.body.error).toHaveProperty('timestamp');
      expect(response.body.error).toHaveProperty('requestId', 'test-request-id');
    });

    it('should use custom request ID when provided', async () => {
      const customRequestId = 'custom-login-req-123';

      const response = await request(app)
        .post('/api/auth/login')
        .set('x-request-id', customRequestId)
        .send({});

      expect(response.body.error.requestId).toBe(customRequestId);
    });
  });
});
