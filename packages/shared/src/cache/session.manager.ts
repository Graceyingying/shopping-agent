/**
 * Session Manager Module
 *
 * Provides Redis-based session storage with:
 * - Session CRUD operations
 * - Automatic TTL management (30 minutes)
 * - Session validation and security
 */

import { getRedisClient } from './redis.client.js';
import { randomBytes } from 'crypto';

/**
 * Session data interface
 * Stored in Redis with key pattern: session:{sessionId}
 */
export interface SessionData {
  userId: string;
  role: string;
  ipAddress: string;
  userAgent: string;
  createdAt: number;
  lastActivity: number;
  csrfToken: string;
}

/**
 * Session configuration
 */
const SESSION_CONFIG = {
  ttl: 1800, // 30 minutes in seconds
  keyPrefix: 'session:',
  csrfTokenLength: 32, // bytes
};

/**
 * Generate a unique session ID
 *
 * @returns Random session ID (hex string)
 */
export function generateSessionId(): string {
  return randomBytes(32).toString('hex');
}

/**
 * Generate a CSRF token
 *
 * @returns Random CSRF token (hex string)
 */
export function generateCsrfToken(): string {
  return randomBytes(SESSION_CONFIG.csrfTokenLength).toString('hex');
}

/**
 * Get Redis key for session
 *
 * @param sessionId - Session identifier
 * @returns Redis key
 */
function getSessionKey(sessionId: string): string {
  return `${SESSION_CONFIG.keyPrefix}${sessionId}`;
}

/**
 * Create a new session
 *
 * @param userId - User identifier
 * @param role - User role (buyer, seller, admin)
 * @param ipAddress - Client IP address
 * @param userAgent - Client user agent (optional)
 * @returns Session ID and session data
 */
export async function createSession(
  userId: string,
  role: string,
  ipAddress: string,
  userAgent: string | undefined
): Promise<{ sessionId: string; sessionData: SessionData }> {
  const redis = getRedisClient();
  const sessionId = generateSessionId();
  const now = Date.now();

  const sessionData: SessionData = {
    userId,
    role,
    ipAddress,
    userAgent: userAgent ?? 'unknown',
    createdAt: now,
    lastActivity: now,
    csrfToken: generateCsrfToken(),
  };

  const key = getSessionKey(sessionId);
  const value = JSON.stringify(sessionData);

  // Store session with TTL
  await redis.setEx(key, SESSION_CONFIG.ttl, value);

  return { sessionId, sessionData };
}

/**
 * Get session data by session ID
 *
 * @param sessionId - Session identifier
 * @returns Session data or null if not found
 */
export async function getSession(sessionId: string): Promise<SessionData | null> {
  const redis = getRedisClient();
  const key = getSessionKey(sessionId);

  const value = await redis.get(key);

  if (!value) {
    return null;
  }

  try {
    const sessionData = JSON.parse(value) as SessionData;
    return sessionData;
  } catch (error) {
    console.error('[Session] Failed to parse session data:', error);
    return null;
  }
}

/**
 * Update session data
 *
 * Updates the session and refreshes the TTL
 *
 * @param sessionId - Session identifier
 * @param updates - Partial session data to update
 * @returns Updated session data or null if session not found
 */
export async function updateSession(
  sessionId: string,
  updates: Partial<SessionData>
): Promise<SessionData | null> {
  const redis = getRedisClient();
  const key = getSessionKey(sessionId);

  // Get existing session
  const existingSession = await getSession(sessionId);

  if (!existingSession) {
    return null;
  }

  // Merge updates
  const updatedSession: SessionData = {
    ...existingSession,
    ...updates,
  };

  const value = JSON.stringify(updatedSession);

  // Update session with refreshed TTL
  await redis.setEx(key, SESSION_CONFIG.ttl, value);

  return updatedSession;
}

/**
 * Update session activity timestamp
 *
 * Updates the lastActivity timestamp and refreshes the TTL
 *
 * @param sessionId - Session identifier
 * @returns Updated session data or null if session not found
 */
export async function updateSessionActivity(
  sessionId: string
): Promise<SessionData | null> {
  return updateSession(sessionId, {
    lastActivity: Date.now(),
  });
}

/**
 * Delete session
 *
 * Removes the session from Redis
 *
 * @param sessionId - Session identifier
 * @returns True if session was deleted, false if not found
 */
export async function deleteSession(sessionId: string): Promise<boolean> {
  const redis = getRedisClient();
  const key = getSessionKey(sessionId);

  const result = await redis.del(key);

  return result > 0;
}

/**
 * Validate session
 *
 * Checks if session exists and is valid
 *
 * @param sessionId - Session identifier
 * @returns True if session is valid, false otherwise
 */
export async function validateSession(sessionId: string): Promise<boolean> {
  const sessionData = await getSession(sessionId);
  return sessionData !== null;
}

/**
 * Get session TTL
 *
 * Returns the remaining time-to-live for a session
 *
 * @param sessionId - Session identifier
 * @returns TTL in seconds, or -1 if session not found, -2 if no TTL set
 */
export async function getSessionTTL(sessionId: string): Promise<number> {
  const redis = getRedisClient();
  const key = getSessionKey(sessionId);

  return redis.ttl(key);
}

/**
 * Refresh session TTL
 *
 * Extends the session expiration time
 *
 * @param sessionId - Session identifier
 * @returns True if TTL was refreshed, false if session not found
 */
export async function refreshSessionTTL(sessionId: string): Promise<boolean> {
  const redis = getRedisClient();
  const key = getSessionKey(sessionId);

  const result = await redis.expire(key, SESSION_CONFIG.ttl);

  return result;
}

/**
 * Delete all sessions for a user
 *
 * Useful when user changes password or logs out from all devices
 *
 * @param userId - User identifier
 * @returns Number of sessions deleted
 */
export async function deleteUserSessions(userId: string): Promise<number> {
  const redis = getRedisClient();
  const pattern = `${SESSION_CONFIG.keyPrefix}*`;

  let deletedCount = 0;

  // Scan for all session keys
  for await (const key of redis.scanIterator({ MATCH: pattern, COUNT: 100 })) {
    const value = await redis.get(key);

    if (value) {
      try {
        const sessionData = JSON.parse(value) as SessionData;

        if (sessionData.userId === userId) {
          await redis.del(key);
          deletedCount++;
        }
      } catch (error) {
        console.error('[Session] Failed to parse session data during cleanup:', error);
      }
    }
  }

  return deletedCount;
}

/**
 * Get all active sessions for a user
 *
 * @param userId - User identifier
 * @returns Array of session IDs and their data
 */
export async function getUserSessions(
  userId: string
): Promise<Array<{ sessionId: string; sessionData: SessionData }>> {
  const redis = getRedisClient();
  const pattern = `${SESSION_CONFIG.keyPrefix}*`;

  const sessions: Array<{ sessionId: string; sessionData: SessionData }> = [];

  // Scan for all session keys
  for await (const key of redis.scanIterator({ MATCH: pattern, COUNT: 100 })) {
    const value = await redis.get(key);

    if (value) {
      try {
        const sessionData = JSON.parse(value) as SessionData;

        if (sessionData.userId === userId) {
          const sessionId = key.replace(SESSION_CONFIG.keyPrefix, '');
          sessions.push({ sessionId, sessionData });
        }
      } catch (error) {
        console.error('[Session] Failed to parse session data:', error);
      }
    }
  }

  return sessions;
}

/**
 * Check if session IP address has changed
 *
 * Useful for detecting session hijacking
 *
 * @param sessionId - Session identifier
 * @param currentIpAddress - Current client IP address
 * @returns True if IP address has changed, false otherwise
 */
export async function hasSessionIpChanged(
  sessionId: string,
  currentIpAddress: string
): Promise<boolean> {
  const sessionData = await getSession(sessionId);

  if (!sessionData) {
    return false;
  }

  return sessionData.ipAddress !== currentIpAddress;
}

/**
 * Get session configuration
 *
 * @returns Session configuration object
 */
export function getSessionConfig() {
  return { ...SESSION_CONFIG };
}
