/**
 * Audit Logger Unit Tests
 *
 * Tests for the audit logging utility functions
 * Requirement 14.1-14.5: Log all important events to audit log
 */

// Mock shared database before any imports
const mockInsertOne = jest.fn().mockResolvedValue({ insertedId: 'test-id' });
const mockGetAuditLogsCollection = jest.fn().mockReturnValue({
  insertOne: mockInsertOne,
});

jest.mock('@secure-shopping/shared/database', () => ({
  getAuditLogsCollection: mockGetAuditLogsCollection,
}));

import {
  logAuditEvent,
  logLoginSuccess,
  logLoginFailure,
  logAccountLocked,
  logLogout,
  logTokenRefresh,
  logTokenRefreshFailure,
  logPasswordResetRequest,
  logPasswordResetSuccess,
  logPasswordResetFailure,
} from './audit-logger';

describe('Audit Logger', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockGetAuditLogsCollection.mockReturnValue({ insertOne: mockInsertOne });
    mockInsertOne.mockResolvedValue({ insertedId: 'test-id' });
  });

  describe('logAuditEvent', () => {
    it('should insert audit log document with all required fields', async () => {
      await logAuditEvent({
        userId: 'user-123',
        ipAddress: '127.0.0.1',
        eventType: 'authentication',
        action: 'login',
        resource: 'user',
        result: 'success',
        userAgent: 'TestBrowser/1.0',
        requestId: 'req-001',
        sessionId: 'session-001',
        metadata: { email: 'test@example.com' },
      });

      expect(mockGetAuditLogsCollection).toHaveBeenCalledTimes(1);
      expect(mockInsertOne).toHaveBeenCalledWith(
        expect.objectContaining({
          userId: 'user-123',
          ipAddress: '127.0.0.1',
          eventType: 'authentication',
          action: 'login',
          resource: 'user',
          result: 'success',
          userAgent: 'TestBrowser/1.0',
          requestId: 'req-001',
          sessionId: 'session-001',
          metadata: { email: 'test@example.com' },
          timestamp: expect.any(Date),
        })
      );
    });

    it('should include timestamp in audit log', async () => {
      const before = new Date();
      await logAuditEvent({
        ipAddress: '127.0.0.1',
        eventType: 'authentication',
        action: 'login',
        resource: 'user',
        result: 'success',
      });
      const after = new Date();

      const insertedDoc = mockInsertOne.mock.calls[0][0];
      expect(insertedDoc.timestamp).toBeInstanceOf(Date);
      expect(insertedDoc.timestamp.getTime()).toBeGreaterThanOrEqual(before.getTime());
      expect(insertedDoc.timestamp.getTime()).toBeLessThanOrEqual(after.getTime());
    });

    it('should work without optional fields', async () => {
      await logAuditEvent({
        ipAddress: '127.0.0.1',
        eventType: 'authentication',
        action: 'login',
        resource: 'user',
        result: 'failure',
      });

      expect(mockInsertOne).toHaveBeenCalledWith(
        expect.objectContaining({
          ipAddress: '127.0.0.1',
          eventType: 'authentication',
          action: 'login',
          resource: 'user',
          result: 'failure',
        })
      );
    });

    it('should not throw when MongoDB insert fails (graceful degradation)', async () => {
      mockInsertOne.mockRejectedValueOnce(new Error('MongoDB connection error'));

      // Should not throw
      await expect(
        logAuditEvent({
          ipAddress: '127.0.0.1',
          eventType: 'authentication',
          action: 'login',
          resource: 'user',
          result: 'success',
        })
      ).resolves.toBeUndefined();
    });

    it('should not throw when getAuditLogsCollection throws', async () => {
      mockGetAuditLogsCollection.mockImplementationOnce(() => {
        throw new Error('Collection not available');
      });

      await expect(
        logAuditEvent({
          ipAddress: '127.0.0.1',
          eventType: 'authentication',
          action: 'login',
          resource: 'user',
          result: 'success',
        })
      ).resolves.toBeUndefined();
    });

    it('should include errorMessage and errorCode when provided', async () => {
      await logAuditEvent({
        ipAddress: '127.0.0.1',
        eventType: 'authentication',
        action: 'login',
        resource: 'user',
        result: 'failure',
        errorMessage: 'Invalid credentials',
        errorCode: 'INVALID_CREDENTIALS',
      });

      expect(mockInsertOne).toHaveBeenCalledWith(
        expect.objectContaining({
          errorMessage: 'Invalid credentials',
          errorCode: 'INVALID_CREDENTIALS',
        })
      );
    });
  });

  describe('logLoginSuccess', () => {
    it('should log successful login with correct event type and action', async () => {
      await logLoginSuccess(
        'user-123',
        'test@example.com',
        'buyer',
        '127.0.0.1',
        'TestBrowser/1.0',
        'req-001',
        'session-001'
      );

      expect(mockInsertOne).toHaveBeenCalledWith(
        expect.objectContaining({
          userId: 'user-123',
          ipAddress: '127.0.0.1',
          eventType: 'authentication',
          action: 'login',
          resource: 'user',
          result: 'success',
          userAgent: 'TestBrowser/1.0',
          requestId: 'req-001',
          sessionId: 'session-001',
          metadata: expect.objectContaining({
            email: 'test@example.com',
            role: 'buyer',
          }),
        })
      );
    });

    it('should work without optional parameters', async () => {
      await logLoginSuccess('user-123', 'test@example.com', 'buyer', '127.0.0.1');

      expect(mockInsertOne).toHaveBeenCalledWith(
        expect.objectContaining({
          userId: 'user-123',
          result: 'success',
        })
      );
    });
  });

  describe('logLoginFailure', () => {
    it('should log failed login with failure reason', async () => {
      await logLoginFailure(
        'test@example.com',
        '127.0.0.1',
        'Invalid password',
        'TestBrowser/1.0',
        'req-001'
      );

      expect(mockInsertOne).toHaveBeenCalledWith(
        expect.objectContaining({
          ipAddress: '127.0.0.1',
          eventType: 'authentication',
          action: 'login',
          resource: 'user',
          result: 'failure',
          errorMessage: 'Invalid password',
          metadata: expect.objectContaining({
            email: 'test@example.com',
            failureReason: 'Invalid password',
          }),
        })
      );
    });

    it('should handle undefined email (prevents enumeration)', async () => {
      await logLoginFailure(undefined, '127.0.0.1', 'User not found');

      expect(mockInsertOne).toHaveBeenCalledWith(
        expect.objectContaining({
          result: 'failure',
          metadata: expect.objectContaining({
            email: undefined,
          }),
        })
      );
    });
  });

  describe('logAccountLocked', () => {
    it('should log account locked event with lock details', async () => {
      const lockUntil = new Date(Date.now() + 30 * 60 * 1000);

      await logAccountLocked(
        'user-123',
        'test@example.com',
        '127.0.0.1',
        lockUntil,
        'TestBrowser/1.0',
        'req-001'
      );

      expect(mockInsertOne).toHaveBeenCalledWith(
        expect.objectContaining({
          userId: 'user-123',
          ipAddress: '127.0.0.1',
          eventType: 'security_event',
          action: 'account_locked',
          resource: 'user',
          result: 'success',
          metadata: expect.objectContaining({
            email: 'test@example.com',
            lockedUntil: lockUntil.toISOString(),
            reason: 'Too many failed login attempts',
            severity: 'medium',
          }),
        })
      );
    });
  });

  describe('logLogout', () => {
    it('should log logout event with correct fields', async () => {
      await logLogout(
        'user-123',
        '127.0.0.1',
        'TestBrowser/1.0',
        'req-001',
        'session-001'
      );

      expect(mockInsertOne).toHaveBeenCalledWith(
        expect.objectContaining({
          userId: 'user-123',
          ipAddress: '127.0.0.1',
          eventType: 'authentication',
          action: 'logout',
          resource: 'user',
          result: 'success',
          sessionId: 'session-001',
        })
      );
    });

    it('should work without optional parameters', async () => {
      await logLogout('user-123', '127.0.0.1');

      expect(mockInsertOne).toHaveBeenCalledWith(
        expect.objectContaining({
          userId: 'user-123',
          action: 'logout',
          result: 'success',
        })
      );
    });
  });

  describe('logTokenRefresh', () => {
    it('should log token refresh event', async () => {
      await logTokenRefresh('user-123', '127.0.0.1', 'TestBrowser/1.0', 'req-001');

      expect(mockInsertOne).toHaveBeenCalledWith(
        expect.objectContaining({
          userId: 'user-123',
          ipAddress: '127.0.0.1',
          eventType: 'authentication',
          action: 'token_refresh',
          resource: 'token',
          result: 'success',
        })
      );
    });
  });

  describe('logTokenRefreshFailure', () => {
    it('should log token refresh failure with reason', async () => {
      await logTokenRefreshFailure(
        '127.0.0.1',
        'Token expired',
        'TestBrowser/1.0',
        'req-001'
      );

      expect(mockInsertOne).toHaveBeenCalledWith(
        expect.objectContaining({
          ipAddress: '127.0.0.1',
          eventType: 'authentication',
          action: 'token_refresh',
          resource: 'token',
          result: 'failure',
          errorMessage: 'Token expired',
        })
      );
    });
  });

  describe('logPasswordResetRequest', () => {
    it('should log password reset request event', async () => {
      await logPasswordResetRequest(
        'test@example.com',
        '127.0.0.1',
        'TestBrowser/1.0',
        'req-001'
      );

      expect(mockInsertOne).toHaveBeenCalledWith(
        expect.objectContaining({
          ipAddress: '127.0.0.1',
          eventType: 'security_event',
          action: 'password_reset_request',
          resource: 'user',
          result: 'success',
          metadata: expect.objectContaining({
            email: 'test@example.com',
          }),
        })
      );
    });
  });

  describe('logPasswordResetSuccess', () => {
    it('should log successful password reset', async () => {
      await logPasswordResetSuccess('user-123', '127.0.0.1', 'TestBrowser/1.0', 'req-001');

      expect(mockInsertOne).toHaveBeenCalledWith(
        expect.objectContaining({
          userId: 'user-123',
          ipAddress: '127.0.0.1',
          eventType: 'security_event',
          action: 'password_reset',
          resource: 'user',
          result: 'success',
          metadata: expect.objectContaining({
            sessionsInvalidated: true,
          }),
        })
      );
    });
  });

  describe('logPasswordResetFailure', () => {
    it('should log failed password reset with reason', async () => {
      await logPasswordResetFailure(
        '127.0.0.1',
        'Invalid token',
        'TestBrowser/1.0',
        'req-001'
      );

      expect(mockInsertOne).toHaveBeenCalledWith(
        expect.objectContaining({
          ipAddress: '127.0.0.1',
          eventType: 'security_event',
          action: 'password_reset',
          resource: 'user',
          result: 'failure',
          errorMessage: 'Invalid token',
        })
      );
    });
  });
});
