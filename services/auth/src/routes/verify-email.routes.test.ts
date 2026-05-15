/**
 * Verify Email Route Unit Tests
 *
 * Tests for POST /api/auth/verify-email endpoint
 * Task 3.1.2: 實作電子郵件驗證
 */

// Mock shared database before any imports
jest.mock('@secure-shopping/shared/database', () => ({
  getAuditLogsCollection: jest.fn(),
}));

import request from 'supertest';
import express, { Express } from 'express';
import { AuthService } from '../services/auth.service.js';
import { createAuthRouter } from './auth.routes.js';

describe('POST /api/auth/verify-email', () => {
  let app: Express;
  let mockAuthService: jest.Mocked<AuthService>;

  beforeEach(() => {
    // Create mock AuthService
    mockAuthService = {
      verifyEmail: jest.fn(),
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
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('Success Cases', () => {
    it('should return 200 with success message when token is valid', async () => {
      // Arrange
      const validToken = 'valid-token-123';
      mockAuthService.verifyEmail.mockResolvedValue(undefined);

      // Act
      const response = await request(app)
        .post('/api/auth/verify-email')
        .send({ token: validToken });

      // Assert
      expect(response.status).toBe(200);
      expect(response.body).toEqual({
        message: 'Email verified successfully',
      });
      expect(mockAuthService.verifyEmail).toHaveBeenCalledWith(validToken);
      expect(mockAuthService.verifyEmail).toHaveBeenCalledTimes(1);
    });

    it('should accept token with special characters', async () => {
      // Arrange
      const tokenWithSpecialChars = 'abc123-def456_ghi789';
      mockAuthService.verifyEmail.mockResolvedValue(undefined);

      // Act
      const response = await request(app)
        .post('/api/auth/verify-email')
        .send({ token: tokenWithSpecialChars });

      // Assert
      expect(response.status).toBe(200);
      expect(mockAuthService.verifyEmail).toHaveBeenCalledWith(tokenWithSpecialChars);
    });
  });

  describe('Validation Errors (400)', () => {
    it('should return 400 when token is missing', async () => {
      // Act
      const response = await request(app)
        .post('/api/auth/verify-email')
        .send({});

      // Assert
      expect(response.status).toBe(400);
      expect(response.body.error).toMatchObject({
        code: 'MISSING_TOKEN',
        message: 'Verification token is required',
      });
      expect(response.body.error.timestamp).toBeDefined();
      expect(response.body.error.requestId).toBe('test-request-id');
      expect(mockAuthService.verifyEmail).not.toHaveBeenCalled();
    });

    it('should return 400 when token is null', async () => {
      // Act
      const response = await request(app)
        .post('/api/auth/verify-email')
        .send({ token: null });

      // Assert
      expect(response.status).toBe(400);
      expect(response.body.error.code).toBe('MISSING_TOKEN');
      expect(mockAuthService.verifyEmail).not.toHaveBeenCalled();
    });

    it('should return 400 when token is empty string', async () => {
      // Act
      const response = await request(app)
        .post('/api/auth/verify-email')
        .send({ token: '' });

      // Assert
      expect(response.status).toBe(400);
      expect(response.body.error.code).toBe('MISSING_TOKEN');
      expect(mockAuthService.verifyEmail).not.toHaveBeenCalled();
    });

    it('should return 400 when token is invalid', async () => {
      // Arrange
      const invalidToken = 'invalid-token';
      mockAuthService.verifyEmail.mockRejectedValue(
        new Error('Invalid verification token')
      );

      // Act
      const response = await request(app)
        .post('/api/auth/verify-email')
        .send({ token: invalidToken });

      // Assert
      expect(response.status).toBe(400);
      expect(response.body.error).toMatchObject({
        code: 'INVALID_TOKEN',
        message: 'Invalid verification token',
      });
      expect(mockAuthService.verifyEmail).toHaveBeenCalledWith(invalidToken);
    });

    it('should return 400 when token has expired (Requirement 1.5)', async () => {
      // Arrange
      const expiredToken = 'expired-token-123';
      mockAuthService.verifyEmail.mockRejectedValue(
        new Error('Verification token has expired. Please request a new verification email.')
      );

      // Act
      const response = await request(app)
        .post('/api/auth/verify-email')
        .send({ token: expiredToken });

      // Assert
      expect(response.status).toBe(400);
      expect(response.body.error).toMatchObject({
        code: 'TOKEN_EXPIRED',
        message: 'Verification token has expired. Please request a new verification email.',
      });
      expect(mockAuthService.verifyEmail).toHaveBeenCalledWith(expiredToken);
    });
  });

  describe('Conflict Errors (409)', () => {
    it('should return 409 when email is already verified', async () => {
      // Arrange
      const token = 'valid-token-123';
      mockAuthService.verifyEmail.mockRejectedValue(
        new Error('Email already verified')
      );

      // Act
      const response = await request(app)
        .post('/api/auth/verify-email')
        .send({ token });

      // Assert
      expect(response.status).toBe(409);
      expect(response.body.error).toMatchObject({
        code: 'ALREADY_VERIFIED',
        message: 'Email already verified',
      });
      expect(response.body.error.timestamp).toBeDefined();
      expect(response.body.error.requestId).toBe('test-request-id');
      expect(mockAuthService.verifyEmail).toHaveBeenCalledWith(token);
    });
  });

  describe('Error Response Format', () => {
    it('should include all required error fields', async () => {
      // Arrange
      mockAuthService.verifyEmail.mockRejectedValue(
        new Error('Invalid verification token')
      );

      // Act
      const response = await request(app)
        .post('/api/auth/verify-email')
        .send({ token: 'invalid' });

      // Assert
      expect(response.body.error).toHaveProperty('code');
      expect(response.body.error).toHaveProperty('message');
      expect(response.body.error).toHaveProperty('timestamp');
      expect(response.body.error).toHaveProperty('requestId');

      // Validate timestamp format (ISO 8601)
      expect(new Date(response.body.error.timestamp).toISOString()).toBe(
        response.body.error.timestamp
      );
    });

    it('should use custom request ID when provided', async () => {
      // Arrange
      const customRequestId = 'custom-request-123';
      mockAuthService.verifyEmail.mockRejectedValue(
        new Error('Invalid verification token')
      );

      // Act
      const response = await request(app)
        .post('/api/auth/verify-email')
        .set('x-request-id', customRequestId)
        .send({ token: 'invalid' });

      // Assert
      expect(response.body.error.requestId).toBe(customRequestId);
    });
  });

  describe('Edge Cases', () => {
    it('should handle very long tokens', async () => {
      // Arrange
      const longToken = 'a'.repeat(1000);
      mockAuthService.verifyEmail.mockResolvedValue(undefined);

      // Act
      const response = await request(app)
        .post('/api/auth/verify-email')
        .send({ token: longToken });

      // Assert
      expect(response.status).toBe(200);
      expect(mockAuthService.verifyEmail).toHaveBeenCalledWith(longToken);
    });

    it('should handle tokens with whitespace', async () => {
      // Arrange
      const tokenWithWhitespace = '  token-with-spaces  ';
      mockAuthService.verifyEmail.mockResolvedValue(undefined);

      // Act
      const response = await request(app)
        .post('/api/auth/verify-email')
        .send({ token: tokenWithWhitespace });

      // Assert
      expect(response.status).toBe(200);
      // Note: The service receives the token as-is, trimming should be done in service layer if needed
      expect(mockAuthService.verifyEmail).toHaveBeenCalledWith(tokenWithWhitespace);
    });

    it('should handle unexpected service errors gracefully', async () => {
      // Arrange
      mockAuthService.verifyEmail.mockRejectedValue(
        new Error('Database connection failed')
      );

      // Act
      const response = await request(app)
        .post('/api/auth/verify-email')
        .send({ token: 'valid-token' });

      // Assert
      // Should be handled by global error handler
      expect(response.status).toBe(500);
    });
  });

  describe('Requirements Validation', () => {
    it('validates Requirement 1.4: Activate account within 24 hours', async () => {
      // This is tested through the service layer
      // The route should successfully call verifyEmail when token is valid and not expired
      const validToken = 'valid-token-within-24h';
      mockAuthService.verifyEmail.mockResolvedValue(undefined);

      const response = await request(app)
        .post('/api/auth/verify-email')
        .send({ token: validToken });

      expect(response.status).toBe(200);
      expect(mockAuthService.verifyEmail).toHaveBeenCalledWith(validToken);
    });

    it('validates Requirement 1.5: Reject expired tokens (>24 hours)', async () => {
      // The route should return 400 with TOKEN_EXPIRED code when token is expired
      const expiredToken = 'expired-token-over-24h';
      mockAuthService.verifyEmail.mockRejectedValue(
        new Error('Verification token has expired. Please request a new verification email.')
      );

      const response = await request(app)
        .post('/api/auth/verify-email')
        .send({ token: expiredToken });

      expect(response.status).toBe(400);
      expect(response.body.error.code).toBe('TOKEN_EXPIRED');
    });
  });
});
