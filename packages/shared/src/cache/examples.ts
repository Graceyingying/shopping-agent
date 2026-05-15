/**
 * Redis Client Usage Examples
 *
 * This file demonstrates common Redis usage patterns
 */

import {
  connectRedis,
  disconnectRedis,
  getRedisClient,
  checkRedisHealth,
  isRedisConnected,
  createSession,
  getSession,
  updateSessionActivity,
  deleteSession,
  deleteUserSessions,
  getUserSessions,
  hasSessionIpChanged,
} from './index.js';

/**
 * Example 1: Basic Connection and Health Check
 */
export async function example1_BasicConnection() {
  console.log('=== Example 1: Basic Connection ===\n');

  try {
    // Connect to Redis
    console.log('Connecting to Redis...');
    await connectRedis();
    console.log('✓ Connected successfully\n');

    // Check connection status
    console.log('Connection status:', isRedisConnected());

    // Perform health check
    const health = await checkRedisHealth();
    console.log('Health check result:', health);

    // Disconnect
    await disconnectRedis();
    console.log('\n✓ Disconnected successfully');
  } catch (error) {
    console.error('Error:', error);
  }
}

/**
 * Example 2: Session Management with Session Manager
 */
export async function example2_SessionManagement() {
  console.log('\n=== Example 2: Session Management ===\n');

  try {
    await connectRedis();

    // Create a new session
    console.log('Creating session...');
    const { sessionId, sessionData } = await createSession(
      'user-123',
      'buyer',
      '192.168.1.1',
      'Mozilla/5.0 (Windows NT 10.0; Win64; x64)'
    );
    console.log('✓ Session created:', sessionId);
    console.log('  User ID:', sessionData.userId);
    console.log('  Role:', sessionData.role);
    console.log('  CSRF Token:', sessionData.csrfToken);

    // Retrieve session
    console.log('\nRetrieving session...');
    const retrieved = await getSession(sessionId);
    if (retrieved) {
      console.log('✓ Session retrieved');
      console.log('  Last activity:', new Date(retrieved.lastActivity).toISOString());
    }

    // Update session activity
    console.log('\nUpdating session activity...');
    await updateSessionActivity(sessionId);
    console.log('✓ Activity updated');

    // Delete session
    console.log('\nDeleting session...');
    const deleted = await deleteSession(sessionId);
    console.log(deleted ? '✓ Session deleted' : '✗ Session not found');

    await disconnectRedis();
  } catch (error) {
    console.error('Error:', error);
  }
}

/**
 * Example 2b: Legacy Session Storage (for comparison)
 */
export async function example2b_LegacySessionStorage() {
  console.log('\n=== Example 2b: Legacy Session Storage ===\n');

  try {
    await connectRedis();
    const redis = getRedisClient();

    const sessionId = 'session:user123';
    const sessionData = {
      userId: 'user123',
      role: 'buyer',
      email: 'user@example.com',
      loginAt: new Date().toISOString(),
    };

    // Store session with 30-minute TTL (1800 seconds)
    console.log('Storing session...');
    await redis.setEx(sessionId, 1800, JSON.stringify(sessionData));
    console.log('✓ Session stored');

    // Retrieve session
    console.log('\nRetrieving session...');
    const storedSession = await redis.get(sessionId);
    if (storedSession) {
      const parsed = JSON.parse(storedSession);
      console.log('✓ Session retrieved:', parsed);
    }

    // Check TTL
    const ttl = await redis.ttl(sessionId);
    console.log(`\nSession TTL: ${ttl} seconds`);

    // Delete session (logout)
    console.log('\nDeleting session...');
    await redis.del(sessionId);
    console.log('✓ Session deleted');

    await disconnectRedis();
  } catch (error) {
    console.error('Error:', error);
  }
}

/**
 * Example 3: Rate Limiting
 */
export async function example3_RateLimiting() {
  console.log('\n=== Example 3: Rate Limiting ===\n');

  try {
    await connectRedis();
    const redis = getRedisClient();

    const ipAddress = '192.168.1.100';
    const endpoint = '/api/products';
    const rateLimitKey = `ratelimit:${ipAddress}:${endpoint}`;
    const maxRequests = 5;
    const windowSeconds = 60;

    console.log(`Rate limit: ${maxRequests} requests per ${windowSeconds} seconds\n`);

    // Simulate multiple requests
    for (let i = 1; i <= 7; i++) {
      // Increment counter
      const count = await redis.incr(rateLimitKey);

      // Set expiry on first request
      if (count === 1) {
        await redis.expire(rateLimitKey, windowSeconds);
      }

      // Check if rate limit exceeded
      if (count > maxRequests) {
        console.log(`Request ${i}: ✗ BLOCKED (${count}/${maxRequests})`);
      } else {
        console.log(`Request ${i}: ✓ ALLOWED (${count}/${maxRequests})`);
      }
    }

    // Clean up
    await redis.del(rateLimitKey);

    await disconnectRedis();
  } catch (error) {
    console.error('Error:', error);
  }
}

/**
 * Example 4: Query Caching
 */
export async function example4_QueryCaching() {
  console.log('\n=== Example 4: Query Caching ===\n');

  try {
    await connectRedis();
    const redis = getRedisClient();

    const productId = 'prod123';
    const cacheKey = `product:${productId}`;
    const cacheTTL = 300; // 5 minutes

    // Simulate database query
    const fetchFromDatabase = async () => {
      console.log('Fetching from database...');
      await new Promise((resolve) => setTimeout(resolve, 100)); // Simulate delay
      return {
        id: productId,
        name: 'Sample Product',
        price: 99.99,
        stock: 50,
      };
    };

    // First request - cache miss
    console.log('First request:');
    let product = await redis.get(cacheKey);

    if (!product) {
      console.log('✗ Cache miss');
      const data = await fetchFromDatabase();
      await redis.setEx(cacheKey, cacheTTL, JSON.stringify(data));
      product = JSON.stringify(data);
      console.log('✓ Cached for future requests');
    }

    console.log('Product:', JSON.parse(product));

    // Second request - cache hit
    console.log('\nSecond request:');
    product = await redis.get(cacheKey);

    if (product) {
      console.log('✓ Cache hit');
      console.log('Product:', JSON.parse(product));
    }

    // Check TTL
    const ttl = await redis.ttl(cacheKey);
    console.log(`\nCache TTL: ${ttl} seconds`);

    // Clean up
    await redis.del(cacheKey);

    await disconnectRedis();
  } catch (error) {
    console.error('Error:', error);
  }
}

/**
 * Example 5: CSRF Token Storage
 */
export async function example5_CSRFTokens() {
  console.log('\n=== Example 5: CSRF Token Storage ===\n');

  try {
    await connectRedis();
    const redis = getRedisClient();

    const sessionId = 'session:user456';
    const csrfToken = 'csrf_' + Math.random().toString(36).substring(2);

    // Store CSRF token with session
    console.log('Storing CSRF token...');
    await redis.setEx(`${sessionId}:csrf`, 1800, csrfToken);
    console.log('✓ CSRF token stored:', csrfToken);

    // Verify CSRF token
    console.log('\nVerifying CSRF token...');
    const storedToken = await redis.get(`${sessionId}:csrf`);

    if (storedToken === csrfToken) {
      console.log('✓ CSRF token valid');
    } else {
      console.log('✗ CSRF token invalid');
    }

    // Clean up
    await redis.del(`${sessionId}:csrf`);

    await disconnectRedis();
  } catch (error) {
    console.error('Error:', error);
  }
}

/**
 * Example 6: Distributed Lock
 */
export async function example6_DistributedLock() {
  console.log('\n=== Example 6: Distributed Lock ===\n');

  try {
    await connectRedis();
    const redis = getRedisClient();

    const lockKey = 'lock:order:processing';
    const lockValue = 'worker-' + process.pid;
    const lockTTL = 10; // 10 seconds

    // Try to acquire lock
    console.log('Attempting to acquire lock...');
    const acquired = await redis.set(lockKey, lockValue, {
      NX: true, // Only set if not exists
      EX: lockTTL, // Expiry in seconds
    });

    if (acquired) {
      console.log('✓ Lock acquired');

      // Perform critical operation
      console.log('Processing order...');
      await new Promise((resolve) => setTimeout(resolve, 1000));
      console.log('✓ Order processed');

      // Release lock
      const currentValue = await redis.get(lockKey);
      if (currentValue === lockValue) {
        await redis.del(lockKey);
        console.log('✓ Lock released');
      }
    } else {
      console.log('✗ Lock already held by another process');
    }

    await disconnectRedis();
  } catch (error) {
    console.error('Error:', error);
  }
}

/**
 * Example 7: Session Security - IP Change Detection
 */
export async function example7_SessionSecurity() {
  console.log('\n=== Example 7: Session Security ===\n');

  try {
    await connectRedis();

    // Create session from one IP
    console.log('Creating session from IP 192.168.1.1...');
    const { sessionId } = await createSession(
      'user-789',
      'buyer',
      '192.168.1.1',
      'Safari/17.0'
    );
    console.log('✓ Session created:', sessionId);

    // Check if IP has changed (same IP)
    console.log('\nChecking IP from same address (192.168.1.1)...');
    const sameIp = await hasSessionIpChanged(sessionId, '192.168.1.1');
    console.log(sameIp ? '✗ IP changed' : '✓ IP unchanged');

    // Check if IP has changed (different IP)
    console.log('\nChecking IP from different address (192.168.1.100)...');
    const differentIp = await hasSessionIpChanged(sessionId, '192.168.1.100');
    console.log(differentIp ? '⚠️  IP changed - potential session hijacking!' : '✓ IP unchanged');

    // Clean up
    await deleteSession(sessionId);

    await disconnectRedis();
  } catch (error) {
    console.error('Error:', error);
  }
}

/**
 * Example 8: Password Change - Invalidate All Sessions
 */
export async function example8_PasswordChange() {
  console.log('\n=== Example 8: Password Change - Invalidate All Sessions ===\n');

  try {
    await connectRedis();

    const userId = 'user-202';

    // Create multiple sessions for the same user (different devices)
    console.log('Creating sessions for user on multiple devices...');
    await createSession(userId, 'buyer', '192.168.1.10', 'Chrome/Desktop');
    await createSession(userId, 'buyer', '192.168.1.11', 'Safari/iPhone');
    await createSession(userId, 'buyer', '192.168.1.12', 'Firefox/Tablet');
    console.log('✓ Created 3 sessions');

    // Get all user sessions
    const sessions = await getUserSessions(userId);
    console.log(`\nUser has ${sessions.length} active sessions:`);
    sessions.forEach(({ sessionId, sessionData }, index) => {
      console.log(`  ${index + 1}. ${sessionId.substring(0, 16)}... from ${sessionData.ipAddress}`);
    });

    // User changes password - invalidate all sessions
    console.log('\nUser changed password - invalidating all sessions...');
    const deletedCount = await deleteUserSessions(userId);
    console.log(`✓ Deleted ${deletedCount} sessions`);

    // Verify all sessions are gone
    const remainingSessions = await getUserSessions(userId);
    console.log(`\nRemaining sessions: ${remainingSessions.length}`);

    await disconnectRedis();
  } catch (error) {
    console.error('Error:', error);
  }
}

/**
 * Run all examples
 */
export async function runAllExamples() {
  await example1_BasicConnection();
  await example2_SessionManagement();
  await example2b_LegacySessionStorage();
  await example3_RateLimiting();
  await example4_QueryCaching();
  await example5_CSRFTokens();
  await example6_DistributedLock();
  await example7_SessionSecurity();
  await example8_PasswordChange();
}

// Run examples if executed directly
if (require.main === module) {
  runAllExamples()
    .then(() => {
      console.log('\n✓ All examples completed');
      process.exit(0);
    })
    .catch((error) => {
      console.error('\n✗ Error running examples:', error);
      process.exit(1);
    });
}
