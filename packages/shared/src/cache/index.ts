/**
 * Cache Module
 *
 * Exports Redis client and cache utilities
 */

export {
  connectRedis,
  disconnectRedis,
  getRedisClient,
  checkRedisHealth,
  isRedisConnected,
  type RedisClientType,
} from './redis.client.js';

export {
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
