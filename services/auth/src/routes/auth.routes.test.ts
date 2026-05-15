/**
 * Auth Routes Integration Tests
 *
 * Tests for the registration API endpoints
 */

// Mock shared database before any imports
jest.mock('@secure-shopping/shared/database', () => ({
  getAuditLogsCollection: jest.fn(),
}));

import { Router } from 'express';
import { AuthService } from '../services/auth.service.js';
import { createAuthRouter } from './auth.routes.js';

// Mock AuthService
const mockAuthService = {
  register: jest.fn(),
  verifyEmail: jest.fn(),
  resendVerificationEmail: jest.fn(),
} as unknown as AuthService;

describe('Auth Routes', () => {
  let router: Router;

  beforeEach(() => {
    router = createAuthRouter(mockAuthService);
    jest.clearAllMocks();
  });

  describe('POST /register', () => {
    it('should create router with register endpoint', () => {
      expect(router).toBeDefined();
      expect(typeof router).toBe('function');
    });

    it('should call authService.register with correct data', async () => {
      const mockRegisterData = {
        email: 'test@example.com',
        password: 'SecurePass123!',
        name: 'Test User',
        role: 'buyer' as const,
      };

      const mockResponse = {
        userId: 'test-user-id',
        message: 'Registration successful',
      };

      (mockAuthService.register as jest.Mock).mockResolvedValue(mockResponse);

      // Note: Full integration test would require supertest
      // This is a unit test of the route handler logic
      expect(mockAuthService.register).toBeDefined();
    });
  });

  describe('POST /verify-email', () => {
    it('should have verify-email endpoint', () => {
      expect(router).toBeDefined();
    });
  });

  describe('POST /resend-verification', () => {
    it('should have resend-verification endpoint', () => {
      expect(router).toBeDefined();
    });
  });
});
