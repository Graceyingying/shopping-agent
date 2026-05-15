/**
 * Unit Tests for Session Anomaly Detection Middleware
 *
 * Requirements:
 * - 16.6: Detect session anomalies (IP address change) and require re-authentication
 * - 14.4: Log security anomaly events to audit log
 */

import { Request, Response, NextFunction } from 'express';
import { sessionAnomalyMiddleware } from './session-anomaly.middleware.js';
import { getSession } from '@secure-shopping/shared/cache';
import { logAuditEvent } from '../utils/audit-logger.js';

// Mock dependencies
jest.mock('@secure-shopping/shared/cache', () => ({
  getSession: jest.fn(),
}));

jest.mock('../utils/audit-logger', () => ({
  logAuditEvent: jest.fn(),
}));

describe('Session Anomaly Detection Middleware', () => {
  let mockRequest: Partial<Request>;
  let mockResponse: Partial<Response>;
  let mockNext: NextFunction;
  let consoleErrorSpy: jest.SpyInstance;

  const mockSessionData = {
    userId: 'user-123',
    role: 'buyer',
    ipAddress: '192.168.1.1',
    userAgent: 'Mozilla/5.0',
    createdAt: Date.now(),
    lastActivity: Date.now(),
    csrfToken: 'csrf-token-abc',
  };

  beforeEach(() => {
    mockRequest = {
      cookies: {},
      headers: {},
      socket: { remoteAddress: '192.168.1.1' } as any,
    };
    mockResponse = {
      status: jest.fn().mockReturnThis(),
      json: jest.fn().mockReturnThis(),
      setHeader: jest.fn(),
    };
    mockNext = jest.fn();
    consoleErrorSpy = jest.spyOn(console, 'error').mockImplementation();
    jest.clearAllMocks();
  });

  afterEach(() => {
    consoleErrorSpy.mockRestore();
  });

  describe('when no session cookie is present', () => {
    it('should skip anomaly check and call next()', async () => {
      mockRequest.cookies = {};

      await sessionAnomalyMiddleware(
        mockRequest as Request,
        mockResponse as Response,
        mockNext
      );

      expect(getSession).not.toHaveBeenCalled();
      expect(logAuditEvent).not.toHaveBeenCalled();
      expect(mockNext).toHaveBeenCalledTimes(1);
      expect(mockResponse.status).not.toHaveBeenCalled();
    });
  });

  describe('when session is not found in Redis', () => {
    it('should skip anomaly check and call next()', async () => {
      mockRequest.cookies = { sid: 'expired-session-id' };
      (getSession as jest.Mock).mockResolvedValue(null);

      await sessionAnomalyMiddleware(
        mockRequest as Request,
        mockResponse as Response,
        mockNext
      );

      expect(getSession).toHaveBeenCalledWith('expired-session-id');
      expect(logAuditEvent).not.toHaveBeenCalled();
      expect(mockNext).toHaveBeenCalledTimes(1);
      expect(mockResponse.status).not.toHaveBeenCalled();
    });
  });

  describe('when IP address matches the session', () => {
    it('should pass through without anomaly when IPs match (socket)', async () => {
      mockRequest.cookies = { sid: 'valid-session-id' };
      mockRequest.socket = { remoteAddress: '192.168.1.1' } as any;
      (getSession as jest.Mock).mockResolvedValue(mockSessionData);

      await sessionAnomalyMiddleware(
        mockRequest as Request,
        mockResponse as Response,
        mockNext
      );

      expect(getSession).toHaveBeenCalledWith('valid-session-id');
      expect(logAuditEvent).not.toHaveBeenCalled();
      expect(mockNext).toHaveBeenCalledTimes(1);
      expect(mockResponse.status).not.toHaveBeenCalled();
    });

    it('should pass through when IP comes from X-Forwarded-For header and matches', async () => {
      mockRequest.cookies = { sid: 'valid-session-id' };
      mockRequest.headers = { 'x-forwarded-for': '192.168.1.1, 10.0.0.1' };
      (getSession as jest.Mock).mockResolvedValue(mockSessionData);

      await sessionAnomalyMiddleware(
        mockRequest as Request,
        mockResponse as Response,
        mockNext
      );

      expect(logAuditEvent).not.toHaveBeenCalled();
      expect(mockNext).toHaveBeenCalledTimes(1);
      expect(mockResponse.status).not.toHaveBeenCalled();
    });
  });

  describe('when IP address has changed', () => {
    it('should set X-Session-Warning header and call next() instead of blocking', async () => {
      mockRequest.cookies = { sid: 'valid-session-id' };
      mockRequest.socket = { remoteAddress: '10.0.0.99' } as any; // Different IP
      (getSession as jest.Mock).mockResolvedValue(mockSessionData); // Session has 192.168.1.1

      await sessionAnomalyMiddleware(
        mockRequest as Request,
        mockResponse as Response,
        mockNext
      );

      // Should NOT block the request with 401
      expect(mockResponse.status).not.toHaveBeenCalled();
      expect(mockResponse.json).not.toHaveBeenCalled();
      // Should set warning header
      expect(mockResponse.setHeader).toHaveBeenCalledWith('X-Session-Warning', 'ip-changed');
      // Should call next() to allow the request through
      expect(mockNext).toHaveBeenCalledTimes(1);
    });

    it('should log the anomaly event to the audit log', async () => {
      const sessionId = 'valid-session-id';
      mockRequest.cookies = { sid: sessionId };
      mockRequest.socket = { remoteAddress: '10.0.0.99' } as any;
      mockRequest.headers = {
        'user-agent': 'TestBrowser/1.0',
        'x-request-id': 'req-abc-123',
      };
      (getSession as jest.Mock).mockResolvedValue(mockSessionData);

      await sessionAnomalyMiddleware(
        mockRequest as Request,
        mockResponse as Response,
        mockNext
      );

      expect(logAuditEvent).toHaveBeenCalledTimes(1);
      expect(logAuditEvent).toHaveBeenCalledWith(
        expect.objectContaining({
          userId: mockSessionData.userId,
          ipAddress: '10.0.0.99',
          eventType: 'security_event',
          action: 'session_ip_change',
          resource: 'session',
          result: 'failure',
          userAgent: 'TestBrowser/1.0',
          requestId: 'req-abc-123',
          sessionId,
          errorCode: 'SESSION_ANOMALY_DETECTED',
          metadata: expect.objectContaining({
            anomalyType: 'ip_address_change',
            severity: 'high',
            previousIpAddress: '192.168.1.1',
            currentIpAddress: '10.0.0.99',
          }),
        })
      );
    });

    it('should detect IP change when using X-Forwarded-For header', async () => {
      mockRequest.cookies = { sid: 'valid-session-id' };
      mockRequest.headers = { 'x-forwarded-for': '203.0.113.5, 10.0.0.1' }; // Different IP
      mockRequest.socket = { remoteAddress: '10.0.0.1' } as any;
      (getSession as jest.Mock).mockResolvedValue(mockSessionData); // Session has 192.168.1.1

      await sessionAnomalyMiddleware(
        mockRequest as Request,
        mockResponse as Response,
        mockNext
      );

      // Should NOT block — just warn and continue
      expect(mockResponse.status).not.toHaveBeenCalled();
      expect(mockResponse.setHeader).toHaveBeenCalledWith('X-Session-Warning', 'ip-changed');
      expect(mockNext).toHaveBeenCalledTimes(1);
      expect(logAuditEvent).toHaveBeenCalledWith(
        expect.objectContaining({
          ipAddress: '203.0.113.5',
          metadata: expect.objectContaining({
            previousIpAddress: '192.168.1.1',
            currentIpAddress: '203.0.113.5',
          }),
        })
      );
    });
  });

  describe('error handling', () => {
    it('should handle getSession errors gracefully and call next()', async () => {
      const sessionId = 'valid-session-id';
      mockRequest.cookies = { sid: sessionId };
      const error = new Error('Redis connection error');
      (getSession as jest.Mock).mockRejectedValue(error);

      await sessionAnomalyMiddleware(
        mockRequest as Request,
        mockResponse as Response,
        mockNext
      );

      expect(consoleErrorSpy).toHaveBeenCalledWith(
        '[SessionAnomalyMiddleware] Error during anomaly detection:',
        error
      );
      expect(mockNext).toHaveBeenCalledTimes(1);
      expect(mockResponse.status).not.toHaveBeenCalled();
    });

    it('should handle logAuditEvent errors gracefully and still call next()', async () => {
      mockRequest.cookies = { sid: 'valid-session-id' };
      mockRequest.socket = { remoteAddress: '10.0.0.99' } as any;
      (getSession as jest.Mock).mockResolvedValue(mockSessionData);
      // logAuditEvent itself swallows errors internally, but simulate it throwing
      (logAuditEvent as jest.Mock).mockRejectedValue(new Error('MongoDB error'));

      await sessionAnomalyMiddleware(
        mockRequest as Request,
        mockResponse as Response,
        mockNext
      );

      // The outer catch should handle this and call next()
      expect(consoleErrorSpy).toHaveBeenCalled();
      expect(mockNext).toHaveBeenCalledTimes(1);
    });
  });
});
