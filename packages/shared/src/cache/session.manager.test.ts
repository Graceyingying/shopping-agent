/**
 * Session Manager Tests
 *
 * Unit tests for Redis session storage functionality
 */

import {
  createSession,
  getSession,
  updateSession,
  updateSessionActivity,
  deleteSession,
  validateSession,
  getSessionTTL,
  refreshSessionTTL,
  deleteUserSessions,
  getUserSessions,
  hasSessionIpChanged,
  generateSessionId,
  generateCsrfToken,
  getSessionConfig,
  type SessionData,
} from './session.manager.js';
import { getRedisClient } from './redis.client.js';

// Mock Redis client
jest.mock('./redis.client');

describe('Session Manager', () => {
  let mockRedisClient: any;

  beforeEach(() => {
    // Reset mocks
    jest.clearAllMocks();

    // Create mock Redis client
    mockRedisClient = {
      setEx: jest.fn(),
      get: jest.fn(),
      del: jest.fn(),
      ttl: jest.fn(),
      expire: jest.fn(),
      scanIterator: jest.fn(),
    };

    (getRedisClient as jest.Mock).mockReturnValue(mockRedisClient);
  });

  describe('generateSessionId', () => {
    it('should generate a unique session ID', () => {
      const sessionId1 = generateSessionId();
      const sessionId2 = generateSessionId();

      expect(sessionId1).toBeTruthy();
      expect(sessionId2).toBeTruthy();
      expect(sessionId1).not.toBe(sessionId2);
      expect(sessionId1).toHaveLength(64); // 32 bytes = 64 hex chars
    });
  });

  describe('generateCsrfToken', () => {
    it('should generate a unique CSRF token', () => {
      const token1 = generateCsrfToken();
      const token2 = generateCsrfToken();

      expect(token1).toBeTruthy();
      expect(token2).toBeTruthy();
      expect(token1).not.toBe(token2);
      expect(token1).toHaveLength(64); // 32 bytes = 64 hex chars
    });
  });

  describe('createSession', () => {
    it('should create a new session with correct data', async () => {
      mockRedisClient.setEx.mockResolvedValue('OK');

      const userId = 'user-123';
      const role = 'buyer';
      const ipAddress = '192.168.1.1';
      const userAgent = 'Mozilla/5.0';

      const result = await createSession(userId, role, ipAddress, userAgent);

      expect(result.sessionId).toBeTruthy();
      expect(result.sessionData.userId).toBe(userId);
      expect(result.sessionData.role).toBe(role);
      expect(result.sessionData.ipAddress).toBe(ipAddress);
      expect(result.sessionData.userAgent).toBe(userAgent);
      expect(result.sessionData.csrfToken).toBeTruthy();
      expect(result.sessionData.createdAt).toBeLessThanOrEqual(Date.now());
      expect(result.sessionData.lastActivity).toBeLessThanOrEqual(Date.now());
    });

    it('should store session in Redis with 30-minute TTL', async () => {
      mockRedisClient.setEx.mockResolvedValue('OK');

      await createSession('user-123', 'buyer', '192.168.1.1', 'Mozilla/5.0');

      expect(mockRedisClient.setEx).toHaveBeenCalledWith(
        expect.stringContaining('session:'),
        1800, // 30 minutes
        expect.any(String)
      );
    });
  });

  describe('getSession', () => {
    it('should retrieve existing session', async () => {
      const sessionData: SessionData = {
        userId: 'user-123',
        role: 'buyer',
        ipAddress: '192.168.1.1',
        userAgent: 'Mozilla/5.0',
        createdAt: Date.now(),
        lastActivity: Date.now(),
        csrfToken: 'csrf-token-123',
      };

      mockRedisClient.get.mockResolvedValue(JSON.stringify(sessionData));

      const result = await getSession('session-123');

      expect(result).toEqual(sessionData);
      expect(mockRedisClient.get).toHaveBeenCalledWith('session:session-123');
    });

    it('should return null for non-existent session', async () => {
      mockRedisClient.get.mockResolvedValue(null);

      const result = await getSession('non-existent');

      expect(result).toBeNull();
    });

    it('should return null for invalid JSON', async () => {
      mockRedisClient.get.mockResolvedValue('invalid-json');

      const result = await getSession('session-123');

      expect(result).toBeNull();
    });
  });

  describe('updateSession', () => {
    it('should update session data and refresh TTL', async () => {
      const existingSession: SessionData = {
        userId: 'user-123',
        role: 'buyer',
        ipAddress: '192.168.1.1',
        userAgent: 'Mozilla/5.0',
        createdAt: Date.now() - 10000,
        lastActivity: Date.now() - 5000,
        csrfToken: 'csrf-token-123',
      };

      mockRedisClient.get.mockResolvedValue(JSON.stringify(existingSession));
      mockRedisClient.setEx.mockResolvedValue('OK');

      const updates = { lastActivity: Date.now() };
      const result = await updateSession('session-123', updates);

      expect(result).toBeTruthy();
      expect(result?.lastActivity).toBe(updates.lastActivity);
      expect(result?.userId).toBe(existingSession.userId);
      expect(mockRedisClient.setEx).toHaveBeenCalledWith(
        'session:session-123',
        1800,
        expect.any(String)
      );
    });

    it('should return null for non-existent session', async () => {
      mockRedisClient.get.mockResolvedValue(null);

      const result = await updateSession('non-existent', { lastActivity: Date.now() });

      expect(result).toBeNull();
    });
  });

  describe('updateSessionActivity', () => {
    it('should update lastActivity timestamp', async () => {
      const existingSession: SessionData = {
        userId: 'user-123',
        role: 'buyer',
        ipAddress: '192.168.1.1',
        userAgent: 'Mozilla/5.0',
        createdAt: Date.now() - 10000,
        lastActivity: Date.now() - 5000,
        csrfToken: 'csrf-token-123',
      };

      mockRedisClient.get.mockResolvedValue(JSON.stringify(existingSession));
      mockRedisClient.setEx.mockResolvedValue('OK');

      const result = await updateSessionActivity('session-123');

      expect(result).toBeTruthy();
      expect(result?.lastActivity).toBeGreaterThan(existingSession.lastActivity);
    });
  });

  describe('deleteSession', () => {
    it('should delete existing session', async () => {
      mockRedisClient.del.mockResolvedValue(1);

      const result = await deleteSession('session-123');

      expect(result).toBe(true);
      expect(mockRedisClient.del).toHaveBeenCalledWith('session:session-123');
    });

    it('should return false for non-existent session', async () => {
      mockRedisClient.del.mockResolvedValue(0);

      const result = await deleteSession('non-existent');

      expect(result).toBe(false);
    });
  });

  describe('validateSession', () => {
    it('should return true for valid session', async () => {
      const sessionData: SessionData = {
        userId: 'user-123',
        role: 'buyer',
        ipAddress: '192.168.1.1',
        userAgent: 'Mozilla/5.0',
        createdAt: Date.now(),
        lastActivity: Date.now(),
        csrfToken: 'csrf-token-123',
      };

      mockRedisClient.get.mockResolvedValue(JSON.stringify(sessionData));

      const result = await validateSession('session-123');

      expect(result).toBe(true);
    });

    it('should return false for invalid session', async () => {
      mockRedisClient.get.mockResolvedValue(null);

      const result = await validateSession('non-existent');

      expect(result).toBe(false);
    });
  });

  describe('getSessionTTL', () => {
    it('should return TTL for existing session', async () => {
      mockRedisClient.ttl.mockResolvedValue(1500);

      const result = await getSessionTTL('session-123');

      expect(result).toBe(1500);
      expect(mockRedisClient.ttl).toHaveBeenCalledWith('session:session-123');
    });

    it('should return -1 for non-existent session', async () => {
      mockRedisClient.ttl.mockResolvedValue(-1);

      const result = await getSessionTTL('non-existent');

      expect(result).toBe(-1);
    });
  });

  describe('refreshSessionTTL', () => {
    it('should refresh TTL for existing session', async () => {
      mockRedisClient.expire.mockResolvedValue(true);

      const result = await refreshSessionTTL('session-123');

      expect(result).toBe(true);
      expect(mockRedisClient.expire).toHaveBeenCalledWith('session:session-123', 1800);
    });

    it('should return false for non-existent session', async () => {
      mockRedisClient.expire.mockResolvedValue(false);

      const result = await refreshSessionTTL('non-existent');

      expect(result).toBe(false);
    });
  });

  describe('deleteUserSessions', () => {
    it('should delete all sessions for a user', async () => {
      const session1: SessionData = {
        userId: 'user-123',
        role: 'buyer',
        ipAddress: '192.168.1.1',
        userAgent: 'Mozilla/5.0',
        createdAt: Date.now(),
        lastActivity: Date.now(),
        csrfToken: 'csrf-token-1',
      };

      const session2: SessionData = {
        userId: 'user-123',
        role: 'buyer',
        ipAddress: '192.168.1.2',
        userAgent: 'Chrome',
        createdAt: Date.now(),
        lastActivity: Date.now(),
        csrfToken: 'csrf-token-2',
      };

      const session3: SessionData = {
        userId: 'user-456',
        role: 'seller',
        ipAddress: '192.168.1.3',
        userAgent: 'Safari',
        createdAt: Date.now(),
        lastActivity: Date.now(),
        csrfToken: 'csrf-token-3',
      };

      const mockIterator = async function* () {
        yield 'session:session-1';
        yield 'session:session-2';
        yield 'session:session-3';
      };

      mockRedisClient.scanIterator.mockReturnValue(mockIterator());
      mockRedisClient.get
        .mockResolvedValueOnce(JSON.stringify(session1))
        .mockResolvedValueOnce(JSON.stringify(session2))
        .mockResolvedValueOnce(JSON.stringify(session3));
      mockRedisClient.del.mockResolvedValue(1);

      const result = await deleteUserSessions('user-123');

      expect(result).toBe(2);
      expect(mockRedisClient.del).toHaveBeenCalledTimes(2);
    });
  });

  describe('getUserSessions', () => {
    it('should return all sessions for a user', async () => {
      const session1: SessionData = {
        userId: 'user-123',
        role: 'buyer',
        ipAddress: '192.168.1.1',
        userAgent: 'Mozilla/5.0',
        createdAt: Date.now(),
        lastActivity: Date.now(),
        csrfToken: 'csrf-token-1',
      };

      const session2: SessionData = {
        userId: 'user-123',
        role: 'buyer',
        ipAddress: '192.168.1.2',
        userAgent: 'Chrome',
        createdAt: Date.now(),
        lastActivity: Date.now(),
        csrfToken: 'csrf-token-2',
      };

      const mockIterator = async function* () {
        yield 'session:session-1';
        yield 'session:session-2';
      };

      mockRedisClient.scanIterator.mockReturnValue(mockIterator());
      mockRedisClient.get
        .mockResolvedValueOnce(JSON.stringify(session1))
        .mockResolvedValueOnce(JSON.stringify(session2));

      const result = await getUserSessions('user-123');

      expect(result).toHaveLength(2);
      expect(result[0].sessionId).toBe('session-1');
      expect(result[0].sessionData).toEqual(session1);
      expect(result[1].sessionId).toBe('session-2');
      expect(result[1].sessionData).toEqual(session2);
    });

    it('should return empty array if user has no sessions', async () => {
      const mockIterator = async function* () {
        yield 'session:session-1';
      };

      const otherUserSession: SessionData = {
        userId: 'user-456',
        role: 'seller',
        ipAddress: '192.168.1.1',
        userAgent: 'Safari',
        createdAt: Date.now(),
        lastActivity: Date.now(),
        csrfToken: 'csrf-token-1',
      };

      mockRedisClient.scanIterator.mockReturnValue(mockIterator());
      mockRedisClient.get.mockResolvedValue(JSON.stringify(otherUserSession));

      const result = await getUserSessions('user-123');

      expect(result).toHaveLength(0);
    });
  });

  describe('hasSessionIpChanged', () => {
    it('should return true if IP address has changed', async () => {
      const sessionData: SessionData = {
        userId: 'user-123',
        role: 'buyer',
        ipAddress: '192.168.1.1',
        userAgent: 'Mozilla/5.0',
        createdAt: Date.now(),
        lastActivity: Date.now(),
        csrfToken: 'csrf-token-123',
      };

      mockRedisClient.get.mockResolvedValue(JSON.stringify(sessionData));

      const result = await hasSessionIpChanged('session-123', '192.168.1.2');

      expect(result).toBe(true);
    });

    it('should return false if IP address has not changed', async () => {
      const sessionData: SessionData = {
        userId: 'user-123',
        role: 'buyer',
        ipAddress: '192.168.1.1',
        userAgent: 'Mozilla/5.0',
        createdAt: Date.now(),
        lastActivity: Date.now(),
        csrfToken: 'csrf-token-123',
      };

      mockRedisClient.get.mockResolvedValue(JSON.stringify(sessionData));

      const result = await hasSessionIpChanged('session-123', '192.168.1.1');

      expect(result).toBe(false);
    });

    it('should return false for non-existent session', async () => {
      mockRedisClient.get.mockResolvedValue(null);

      const result = await hasSessionIpChanged('non-existent', '192.168.1.1');

      expect(result).toBe(false);
    });
  });

  describe('getSessionConfig', () => {
    it('should return session configuration', () => {
      const config = getSessionConfig();

      expect(config.ttl).toBe(1800);
      expect(config.keyPrefix).toBe('session:');
      expect(config.csrfTokenLength).toBe(32);
    });
  });
});
