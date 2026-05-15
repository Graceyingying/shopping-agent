/**
 * Register Route Unit Tests
 *
 * Tests for POST /api/auth/register endpoint
 * Requirements 1.1, 1.2, 1.3: User registration with validation
 */

// Mock shared database before any imports
jest.mock('@secure-shopping/shared/database', () => ({
  getAuditLogsCollection: jest.fn(),
}));

import request from 'supertest';
import express, { Express } from 'express';
import { AuthService } from '../services/auth.service.js';
import { createAuthRouter } from './auth.routes.js';

describe('POST /api/auth/register', () => {
  let app: Express;
  let mockAuthService: jest.Mocked<AuthService>;

  beforeEach(() => {
    // Create mock AuthService
    mockAuthService = {
      register: jest.fn(),
    } as unknown as jest.Mocked<AuthService>;

    // Create Express app with auth routes
    app = express();
    app.use(express.json());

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

  describe('Success Cases', () => {
    it('should return 201 with userId and message on successful registration', async () => {
      mockAuthService.register.mockResolvedValue({
        userId: 'new-user-id',
        message: 'Registration successful. Please check your email to verify your account.',
      });

      const response = await request(app)
        .post('/api/auth/register')
        .send({
          email: 'newuser@example.com',
          password: 'SecurePass123!',
          name: 'New User',
          role: 'buyer',
        });

      expect(response.status).toBe(201);
      expect(response.body).toEqual({
        userId: 'new-user-id',
        message: 'Registration successful. Please check your email to verify your account.',
      });
    });

    it('should call authService.register with correct data', async () => {
      mockAuthService.register.mockResolvedValue({
        userId: 'new-user-id',
        message: 'Registration successful.',
      });

      await request(app)
        .post('/api/auth/register')
        .send({
          email: 'test@example.com',
          password: 'SecurePass123!',
          name: 'Test User',
          role: 'seller',
        });

      expect(mockAuthService.register).toHaveBeenCalledWith({
        email: 'test@example.com',
        password: 'SecurePass123!',
        name: 'Test User',
        role: 'seller',
      });
    });

    it('should support seller role registration', async () => {
      mockAuthService.register.mockResolvedValue({
        userId: 'seller-id',
        message: 'Registration successful.',
      });

      const response = await request(app)
        .post('/api/auth/register')
        .send({
          email: 'seller@example.com',
          password: 'SecurePass123!',
          name: 'Seller User',
          role: 'seller',
        });

      expect(response.status).toBe(201);
    });
  });

  describe('Validation Errors (400)', () => {
    it('should return 400 when email is missing', async () => {
      const response = await request(app)
        .post('/api/auth/register')
        .send({
          password: 'SecurePass123!',
          name: 'Test User',
          role: 'buyer',
        });

      expect(response.status).toBe(400);
      expect(response.body.error.code).toBe('MISSING_FIELDS');
      expect(mockAuthService.register).not.toHaveBeenCalled();
    });

    it('should return 400 when password is missing', async () => {
      const response = await request(app)
        .post('/api/auth/register')
        .send({
          email: 'test@example.com',
          name: 'Test User',
          role: 'buyer',
        });

      expect(response.status).toBe(400);
      expect(response.body.error.code).toBe('MISSING_FIELDS');
    });

    it('should return 400 when name is missing', async () => {
      const response = await request(app)
        .post('/api/auth/register')
        .send({
          email: 'test@example.com',
          password: 'SecurePass123!',
          role: 'buyer',
        });

      expect(response.status).toBe(400);
      expect(response.body.error.code).toBe('MISSING_FIELDS');
    });

    it('should return 400 when role is missing', async () => {
      const response = await request(app)
        .post('/api/auth/register')
        .send({
          email: 'test@example.com',
          password: 'SecurePass123!',
          name: 'Test User',
        });

      expect(response.status).toBe(400);
      expect(response.body.error.code).toBe('MISSING_FIELDS');
    });

    it('should return 400 when all fields are missing', async () => {
      const response = await request(app)
        .post('/api/auth/register')
        .send({});

      expect(response.status).toBe(400);
      expect(response.body.error.code).toBe('MISSING_FIELDS');
    });

    it('should return 400 for invalid email format (from service)', async () => {
      mockAuthService.register.mockRejectedValue(new Error('Invalid email format'));

      const response = await request(app)
        .post('/api/auth/register')
        .send({
          email: 'invalid-email',
          password: 'SecurePass123!',
          name: 'Test User',
          role: 'buyer',
        });

      expect(response.status).toBe(400);
      expect(response.body.error.code).toBe('VALIDATION_ERROR');
    });

    it('should return 400 for weak password (from service)', async () => {
      mockAuthService.register.mockRejectedValue(
        new Error('password must be at least 12 characters long')
      );

      const response = await request(app)
        .post('/api/auth/register')
        .send({
          email: 'test@example.com',
          password: 'weak',
          name: 'Test User',
          role: 'buyer',
        });

      expect(response.status).toBe(400);
      expect(response.body.error.code).toBe('VALIDATION_ERROR');
    });

    it('should return 400 for invalid role (from service)', async () => {
      mockAuthService.register.mockRejectedValue(
        new Error('role must be either buyer or seller')
      );

      const response = await request(app)
        .post('/api/auth/register')
        .send({
          email: 'test@example.com',
          password: 'SecurePass123!',
          name: 'Test User',
          role: 'admin',
        });

      expect(response.status).toBe(400);
      expect(response.body.error.code).toBe('VALIDATION_ERROR');
    });
  });

  describe('Conflict Errors (409)', () => {
    it('should return 409 when email already exists', async () => {
      mockAuthService.register.mockRejectedValue(
        new Error('User with this email already exists')
      );

      const response = await request(app)
        .post('/api/auth/register')
        .send({
          email: 'existing@example.com',
          password: 'SecurePass123!',
          name: 'Test User',
          role: 'buyer',
        });

      expect(response.status).toBe(409);
      expect(response.body.error.code).toBe('USER_EXISTS');
      expect(response.body.error.message).toContain('already exists');
    });
  });

  describe('Error Response Format', () => {
    it('should include timestamp and requestId in error responses', async () => {
      const response = await request(app)
        .post('/api/auth/register')
        .send({});

      expect(response.body.error).toHaveProperty('timestamp');
      expect(response.body.error).toHaveProperty('requestId', 'test-request-id');
    });

    it('should use custom request ID when provided', async () => {
      const customRequestId = 'custom-register-req-123';

      const response = await request(app)
        .post('/api/auth/register')
        .set('x-request-id', customRequestId)
        .send({});

      expect(response.body.error.requestId).toBe(customRequestId);
    });

    it('should include ISO 8601 timestamp in error responses', async () => {
      const response = await request(app)
        .post('/api/auth/register')
        .send({});

      const timestamp = response.body.error.timestamp;
      expect(new Date(timestamp).toISOString()).toBe(timestamp);
    });
  });

  describe('Server Errors (500)', () => {
    it('should return 500 for unexpected service errors', async () => {
      mockAuthService.register.mockRejectedValue(new Error('Database connection failed'));

      const response = await request(app)
        .post('/api/auth/register')
        .send({
          email: 'test@example.com',
          password: 'SecurePass123!',
          name: 'Test User',
          role: 'buyer',
        });

      expect(response.status).toBe(500);
    });
  });
});

describe('POST /api/auth/resend-verification', () => {
  let app: Express;
  let mockAuthService: jest.Mocked<AuthService>;

  beforeEach(() => {
    mockAuthService = {
      resendVerificationEmail: jest.fn(),
    } as unknown as jest.Mocked<AuthService>;

    app = express();
    app.use(express.json());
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
    it('should return 200 with success message', async () => {
      mockAuthService.resendVerificationEmail.mockResolvedValue(undefined);

      const response = await request(app)
        .post('/api/auth/resend-verification')
        .send({ email: 'user@example.com' });

      expect(response.status).toBe(200);
      expect(response.body.message).toContain('Verification email sent');
    });

    it('should call authService.resendVerificationEmail with correct email', async () => {
      mockAuthService.resendVerificationEmail.mockResolvedValue(undefined);

      await request(app)
        .post('/api/auth/resend-verification')
        .send({ email: 'user@example.com' });

      expect(mockAuthService.resendVerificationEmail).toHaveBeenCalledWith('user@example.com');
    });
  });

  describe('Validation Errors (400)', () => {
    it('should return 400 when email is missing', async () => {
      const response = await request(app)
        .post('/api/auth/resend-verification')
        .send({});

      expect(response.status).toBe(400);
      expect(response.body.error.code).toBe('MISSING_EMAIL');
      expect(mockAuthService.resendVerificationEmail).not.toHaveBeenCalled();
    });

    it('should return 400 when email is empty string', async () => {
      const response = await request(app)
        .post('/api/auth/resend-verification')
        .send({ email: '' });

      expect(response.status).toBe(400);
      expect(response.body.error.code).toBe('MISSING_EMAIL');
    });
  });

  describe('Service Errors', () => {
    it('should return 400 when user not found', async () => {
      mockAuthService.resendVerificationEmail.mockRejectedValue(
        new Error('User not found')
      );

      const response = await request(app)
        .post('/api/auth/resend-verification')
        .send({ email: 'nonexistent@example.com' });

      expect(response.status).toBe(400);
      expect(response.body.error.code).toBe('RESEND_FAILED');
    });

    it('should return 400 when email already verified', async () => {
      mockAuthService.resendVerificationEmail.mockRejectedValue(
        new Error('Email already verified')
      );

      const response = await request(app)
        .post('/api/auth/resend-verification')
        .send({ email: 'verified@example.com' });

      expect(response.status).toBe(400);
      expect(response.body.error.code).toBe('RESEND_FAILED');
    });
  });
});
