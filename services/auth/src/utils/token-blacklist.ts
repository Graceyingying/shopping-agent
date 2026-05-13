/**
 * Token Blacklist Manager
 *
 * Manages refresh token blacklist in Redis
 * Requirement 16.3: Invalidate session and add refresh token to blacklist
 */

import { getRedisClient } from '@secure-shopping/shared/cache';

/**
 * Blacklist key prefix
 */
const BLACKLIST_PREFIX = 'blacklist:refresh:';

/**
 * Get Redis key for blacklisted token
 *
 * @param tokenId - Token ID (jti claim)
 * @returns Redis key
 */
function getBlacklistKey(tokenId: string): string {
  return `${BLACKLIST_PREFIX}${tokenId}`;
}

/**
 * Add refresh token to blacklist
 *
 * @param tokenId - Token ID (jti claim)
 * @param ttl - Time to live in seconds (should match token's remaining validity)
 */
export async function addToBlacklist(tokenId: string, ttl: number): Promise<void> {
  const redis = getRedisClient();
  const key = getBlacklistKey(tokenId);

  // Store token ID with TTL matching token expiry
  await redis.setEx(key, ttl, '1');
}

/**
 * Check if refresh token is blacklisted
 *
 * @param tokenId - Token ID (jti claim)
 * @returns True if token is blacklisted, false otherwise
 */
export async function isBlacklisted(tokenId: string): Promise<boolean> {
  const redis = getRedisClient();
  const key = getBlacklistKey(tokenId);

  const result = await redis.exists(key);
  return result === 1;
}

/**
 * Remove token from blacklist (rarely used, mainly for testing)
 *
 * @param tokenId - Token ID (jti claim)
 * @returns True if token was removed, false if not found
 */
export async function removeFromBlacklist(tokenId: string): Promise<boolean> {
  const redis = getRedisClient();
  const key = getBlacklistKey(tokenId);

  const result = await redis.del(key);
  return result > 0;
}
