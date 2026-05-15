/**
 * Unit Tests for Session Activity Middleware
 */

import { Request, Response, NextFunction } from 'express';
import { sessionActivityMiddleware } from './session-activity.middleware.js';
import { updateSessionActivity } from '@secure-shopping/shared/cache';

// Mock the session manager
jest.mock('@secure-shopping/shared/cache', () => ({
  updateSessionActivity: jest.fn(),
}));

describe('Session Activity Middleware', () => {
  let mockRequest: Partial<Request>;
  let mockResponse: Partial<Response>;
  let mockNext: NextFunction;
  let consoleErrorSpy: jest.SpyInstance;

  beforeEach(() => {
    mockRequest = {
      cookies: {},
    };
    mockResponse = {
      clearCookie: jest.fn(),
    };
    mockNext = jest.fn();
    consoleErrorSpy = jest.spyOn(console, 'error').mockImplementation();
    jest.clearAllMocks();
  });

  afterEach(() => {
    consoleErrorSpy.mockRestore();
  });

  it('should skip if no sessionId in cookies', async () => {
    mockRequest.cookies = {};

    await sessionActivityMiddleware(
      mockRequest as Request,
      mockResponse as Response,
      mockNext
    );

    expect(updateSessionActivity).not.toHaveBeenCalled();
    expect(mockNext).toHaveBeenCalledTimes(1);
  });

  it('should update session activity when sessionId exists', async () => {
    const sessionId = 'test-session-id';
    mockRequest.cookies = { sid: sessionId };

    const mockSessionData = {
      userId: 'user-123',
      role: 'buyer',
      ipAddress: '127.0.0.1',
      userAgent: 'test-agent',
      createdAt: Date.now(),
      lastActivity: Date.now(),
      csrfToken: 'csrf-token',
    };

    (updateSessionActivity as jest.Mock).mockResolvedValue(mockSessionData);

    await sessionActivityMiddleware(
      mockRequest as Request,
      mockResponse as Response,
      mockNext
    );

    expect(updateSessionActivity).toHaveBeenCalledWith(sessionId);
    expect(mockResponse.clearCookie).not.toHaveBeenCalled();
    expect(mockNext).toHaveBeenCalledTimes(1);
  });

  it('should clear cookie if session not found', async () => {
    const sessionId = 'expired-session-id';
    mockRequest.cookies = { sid: sessionId };

    (updateSessionActivity as jest.Mock).mockResolvedValue(null);

    await sessionActivityMiddleware(
      mockRequest as Request,
      mockResponse as Response,
      mockNext
    );

    expect(updateSessionActivity).toHaveBeenCalledWith(sessionId);
    expect(mockResponse.clearCookie).toHaveBeenCalledWith('sid', {
      httpOnly: true,
      secure: false, // NODE_ENV is not 'production' in tests
      sameSite: 'strict',
      path: '/',
    });
    expect(mockNext).toHaveBeenCalledTimes(1);
  });

  it('should handle errors gracefully and continue', async () => {
    const sessionId = 'test-session-id';
    mockRequest.cookies = { sid: sessionId };

    const error = new Error('Redis connection error');
    (updateSessionActivity as jest.Mock).mockRejectedValue(error);

    await sessionActivityMiddleware(
      mockRequest as Request,
      mockResponse as Response,
      mockNext
    );

    expect(updateSessionActivity).toHaveBeenCalledWith(sessionId);
    expect(consoleErrorSpy).toHaveBeenCalledWith(
      '[SessionActivityMiddleware] Error updating session activity:',
      error
    );
    expect(mockNext).toHaveBeenCalledTimes(1);
  });

  it('should work in production environment', async () => {
    const originalEnv = process.env.NODE_ENV;
    process.env.NODE_ENV = 'production';

    const sessionId = 'test-session-id';
    mockRequest.cookies = { sid: sessionId };

    (updateSessionActivity as jest.Mock).mockResolvedValue(null);

    await sessionActivityMiddleware(
      mockRequest as Request,
      mockResponse as Response,
      mockNext
    );

    expect(mockResponse.clearCookie).toHaveBeenCalledWith('sid', {
      httpOnly: true,
      secure: true, // Should be true in production
      sameSite: 'strict',
      path: '/',
    });

    process.env.NODE_ENV = originalEnv;
  });
});
