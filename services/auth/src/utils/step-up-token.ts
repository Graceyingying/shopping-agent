/**
 * Step-Up Token Manager
 *
 * Manages short-lived "step-up" tokens stored in Redis for admin re-authentication.
 *
 * Requirement 2.5: When an admin performs a sensitive operation, the Authorization_System
 * SHALL require secondary identity verification.
 *
 * Design:
 * - Tokens are stored in Redis with key pattern: stepup:{userId}:{tokenId}
 * - Each token is single-use (deleted on first successful validation)
 * - TTL: 15 minutes
 * - Token ID is a cryptographically secure random hex string
 */

import crypto from 'crypto';
import { getRedisClient } from '@secure-shopping/shared/cache';

/**
 * Step-up token configuration
 */
const STEP_UP_CONFIG = {
  ttlSeconds: 15 * 60, // 15 minutes
  keyPrefix: 'stepup:',
  tokenBytes: 32, // 32 bytes → 64 hex chars
};

/**
 * Step-up token data stored in Redis
 */
export interface StepUpTokenData {
  userId: string;
  createdAt: number;
  ipAddress: string;
}

/**
 * Build the Redis key for a step-up token
 *
 * @param userId - User ID
 * @param tokenId - Token ID
 * @returns Redis key
 */
function getStepUpKey(userId: string, tokenId: string): string {
  return `${STEP_UP_CONFIG.keyPrefix}${userId}:${tokenId}`;
}

/**
 * Generate and store a step-up token for the given user.
 *
 * @param userId - User ID (must be an admin)
 * @param ipAddress - Client IP address (stored for audit purposes)
 * @returns The opaque step-up token string to return to the client
 */
export async function createStepUpToken(userId: string, ipAddress: string): Promise<string> {
  const redis = getRedisClient();

  // Generate a cryptographically secure token ID
  const tokenId = crypto.randomBytes(STEP_UP_CONFIG.tokenBytes).toString('hex');

  const data: StepUpTokenData = {
    userId,
    createdAt: Date.now(),
    ipAddress,
  };

  const key = getStepUpKey(userId, tokenId);
  await redis.setEx(key, STEP_UP_CONFIG.ttlSeconds, JSON.stringify(data));

  return tokenId;
}

/**
 * Validate a step-up token.
 *
 * This is a single-use check: the token is deleted from Redis on successful validation
 * so it cannot be reused.
 *
 * @param userId - User ID claiming ownership of the token
 * @param tokenId - The step-up token string provided by the client
 * @returns The stored token data if valid, or null if invalid / expired
 */
export async function validateAndConsumeStepUpToken(
  userId: string,
  tokenId: string
): Promise<StepUpTokenData | null> {
  const redis = getRedisClient();
  const key = getStepUpKey(userId, tokenId);

  const raw = await redis.get(key);
  if (!raw) {
    return null;
  }

  let data: StepUpTokenData;
  try {
    data = JSON.parse(raw) as StepUpTokenData;
  } catch {
    return null;
  }

  // Verify the token belongs to the claimed user (defence-in-depth)
  if (data.userId !== userId) {
    return null;
  }

  // Consume the token (single-use)
  await redis.del(key);

  return data;
}

/**
 * Validate a step-up token WITHOUT consuming it.
 *
 * Use this when you only need to check presence/validity without invalidating the token
 * (e.g., for middleware that allows multiple requests within the 15-minute window).
 *
 * @param userId - User ID claiming ownership of the token
 * @param tokenId - The step-up token string provided by the client
 * @returns The stored token data if valid, or null if invalid / expired
 */
export async function validateStepUpToken(
  userId: string,
  tokenId: string
): Promise<StepUpTokenData | null> {
  const redis = getRedisClient();
  const key = getStepUpKey(userId, tokenId);

  const raw = await redis.get(key);
  if (!raw) {
    return null;
  }

  let data: StepUpTokenData;
  try {
    data = JSON.parse(raw) as StepUpTokenData;
  } catch {
    return null;
  }

  if (data.userId !== userId) {
    return null;
  }

  return data;
}

/**
 * Revoke a step-up token explicitly (e.g., after a sensitive operation completes).
 *
 * @param userId - User ID
 * @param tokenId - The step-up token to revoke
 * @returns true if the token existed and was deleted, false otherwise
 */
export async function revokeStepUpToken(userId: string, tokenId: string): Promise<boolean> {
  const redis = getRedisClient();
  const key = getStepUpKey(userId, tokenId);
  const result = await redis.del(key);
  return result > 0;
}

/**
 * Get the remaining TTL (in seconds) for a step-up token.
 *
 * @param userId - User ID
 * @param tokenId - The step-up token
 * @returns TTL in seconds, -1 if no TTL, -2 if key does not exist
 */
export async function getStepUpTokenTTL(userId: string, tokenId: string): Promise<number> {
  const redis = getRedisClient();
  const key = getStepUpKey(userId, tokenId);
  return redis.ttl(key);
}
