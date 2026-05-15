/**
 * Redis Client Tests
 *
 * Unit tests for Redis connection management
 */

import {
  connectRedis,
  disconnectRedis,
  getRedisClient,
  checkRedisHealth,
  isRedisConnected,
} from './redis.client.js';

describe('Redis Client', () => {
  describe('Connection Management', () => {
    it('should throw error when getting client before connecting', () => {
      expect(() => getRedisClient()).toThrow(
        'Redis client is not connected. Call connectRedis() first.'
      );
    });

    it('should report not connected initially', () => {
      expect(isRedisConnected()).toBe(false);
    });
  });

  describe('Health Check', () => {
    it('should return unhealthy when not connected', async () => {
      const health = await checkRedisHealth();
      expect(health.status).toBe('unhealthy');
      expect(health.error).toBe('Redis client is not connected');
    });
  });

  // Integration tests (require Redis server running)
  describe('Integration Tests', () => {
    // Skip if Redis is not available
    const skipIfNoRedis = process.env.REDIS_URL ? it : it.skip;

    skipIfNoRedis('should connect to Redis successfully', async () => {
      await connectRedis();
      expect(isRedisConnected()).toBe(true);
    });

    skipIfNoRedis('should get Redis client after connecting', async () => {
      await connectRedis();
      const client = getRedisClient();
      expect(client).toBeDefined();
    });

    skipIfNoRedis('should perform health check successfully', async () => {
      await connectRedis();
      const health = await checkRedisHealth();
      expect(health.status).toBe('healthy');
      expect(health.latency).toBeGreaterThanOrEqual(0);
    });

    skipIfNoRedis('should execute Redis commands', async () => {
      await connectRedis();
      const client = getRedisClient();

      // Set a test value
      await client.set('test:key', 'test-value');

      // Get the value
      const value = await client.get('test:key');
      expect(value).toBe('test-value');

      // Clean up
      await client.del('test:key');
    });

    skipIfNoRedis('should disconnect gracefully', async () => {
      await connectRedis();
      await disconnectRedis();
      expect(isRedisConnected()).toBe(false);
    });

    afterAll(async () => {
      // Ensure cleanup
      try {
        await disconnectRedis();
      } catch (error) {
        // Ignore errors during cleanup
      }
    });
  });
});
