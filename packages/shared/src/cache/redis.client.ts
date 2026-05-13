/**
 * Redis Client Module
 *
 * Provides Redis connection management with:
 * - Connection pooling
 * - Automatic retry mechanism
 * - Health checks
 * - Graceful shutdown
 */

import { createClient } from 'redis';
import type { RedisClientType, RedisClientOptions } from 'redis';

/**
 * Redis client instance
 */
let redisClient: RedisClientType | null = null;

/**
 * Connection state
 */
let isConnecting = false;
let isConnected = false;

/**
 * Retry configuration
 */
const RETRY_CONFIG = {
  maxRetries: 10,
  initialDelay: 100, // ms
  maxDelay: 3000, // ms
  factor: 2, // exponential backoff factor
};

/**
 * Get Redis connection URL from environment
 */
function getRedisUrl(): string {
  const url = process.env.REDIS_URL || 'redis://localhost:6379';
  return url;
}

/**
 * Calculate retry delay with exponential backoff
 */
function calculateRetryDelay(attempt: number): number {
  const delay = Math.min(
    RETRY_CONFIG.initialDelay * Math.pow(RETRY_CONFIG.factor, attempt),
    RETRY_CONFIG.maxDelay
  );
  return delay;
}

/**
 * Create Redis client with configuration
 */
function createRedisClient(): RedisClientType {
  const options: RedisClientOptions = {
    url: getRedisUrl(),
    socket: {
      reconnectStrategy: (retries: number) => {
        if (retries >= RETRY_CONFIG.maxRetries) {
          console.error(
            `[Redis] Max retries (${RETRY_CONFIG.maxRetries}) reached. Giving up.`
          );
          return new Error('Max retries reached');
        }

        const delay = calculateRetryDelay(retries);
        console.log(
          `[Redis] Reconnection attempt ${retries + 1}/${RETRY_CONFIG.maxRetries} in ${delay}ms`
        );
        return delay;
      },
      connectTimeout: 10000, // 10 seconds
    },
  };

  const client = createClient(options) as RedisClientType;

  // Event handlers
  client.on('connect', () => {
    console.log('[Redis] Connecting to Redis server...');
  });

  client.on('ready', () => {
    console.log('[Redis] Connected and ready');
    isConnected = true;
    isConnecting = false;
  });

  client.on('error', (err) => {
    console.error('[Redis] Error:', err.message);
    isConnected = false;
  });

  client.on('reconnecting', () => {
    console.log('[Redis] Reconnecting...');
    isConnected = false;
  });

  client.on('end', () => {
    console.log('[Redis] Connection closed');
    isConnected = false;
  });

  return client;
}

/**
 * Connect to Redis
 *
 * Establishes connection to Redis server with retry mechanism
 *
 * @throws Error if connection fails after max retries
 */
export async function connectRedis(): Promise<void> {
  if (isConnected && redisClient) {
    console.log('[Redis] Already connected');
    return;
  }

  if (isConnecting) {
    console.log('[Redis] Connection already in progress');
    return;
  }

  try {
    isConnecting = true;

    if (!redisClient) {
      redisClient = createRedisClient();
    }

    await redisClient.connect();
    console.log('[Redis] Connection established successfully');
  } catch (error) {
    isConnecting = false;
    isConnected = false;
    console.error('[Redis] Failed to connect:', error);
    throw error;
  }
}

/**
 * Disconnect from Redis
 *
 * Gracefully closes the Redis connection
 */
export async function disconnectRedis(): Promise<void> {
  if (!redisClient) {
    console.log('[Redis] No client to disconnect');
    return;
  }

  try {
    await redisClient.quit();
    console.log('[Redis] Disconnected successfully');
    redisClient = null;
    isConnected = false;
    isConnecting = false;
  } catch (error) {
    console.error('[Redis] Error during disconnect:', error);
    // Force close if graceful quit fails
    const client = redisClient;
    if (client) {
      try {
        await client.disconnect();
        redisClient = null;
        isConnected = false;
        isConnecting = false;
      } catch (forceError) {
        console.error('[Redis] Error during force disconnect:', forceError);
      }
    }
  }
}

/**
 * Get Redis client instance
 *
 * @throws Error if client is not connected
 */
export function getRedisClient(): RedisClientType {
  if (!redisClient || !isConnected) {
    throw new Error('Redis client is not connected. Call connectRedis() first.');
  }
  return redisClient as RedisClientType;
}

/**
 * Check Redis health
 *
 * Performs a health check by executing a PING command
 *
 * @returns Health check result with status and latency
 */
export async function checkRedisHealth(): Promise<{
  status: 'healthy' | 'unhealthy';
  latency?: number;
  error?: string;
}> {
  if (!redisClient || !isConnected) {
    return {
      status: 'unhealthy',
      error: 'Redis client is not connected',
    };
  }

  try {
    const startTime = Date.now();
    const result = await redisClient.ping();
    const latency = Date.now() - startTime;

    if (result === 'PONG') {
      return {
        status: 'healthy',
        latency,
      };
    } else {
      return {
        status: 'unhealthy',
        error: `Unexpected PING response: ${result}`,
      };
    }
  } catch (error) {
    return {
      status: 'unhealthy',
      error: error instanceof Error ? error.message : 'Unknown error',
    };
  }
}

/**
 * Check if Redis is connected
 */
export function isRedisConnected(): boolean {
  return isConnected && redisClient !== null;
}

/**
 * Export Redis client type for type safety
 */
export type { RedisClientType };
