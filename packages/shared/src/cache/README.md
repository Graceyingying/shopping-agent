# Redis Cache Module

This module provides Redis connection management with automatic retry, health checks, and graceful shutdown.

## Features

- **Connection Management**: Automatic connection pooling and lifecycle management
- **Retry Mechanism**: Exponential backoff retry strategy with configurable limits
- **Health Checks**: Built-in health check functionality with latency measurement
- **Event Logging**: Comprehensive logging for connection events
- **Graceful Shutdown**: Proper cleanup on application termination

## Configuration

Set the Redis connection URL in your environment variables:

```bash
# Development
REDIS_URL="redis://localhost:6379"

# Production with password
REDIS_URL="redis://:password@prod-redis.example.com:6379"

# Production with TLS
REDIS_URL="rediss://:password@prod-redis.example.com:6380"
```

## Usage

### Basic Connection

```typescript
import { connectRedis, getRedisClient, disconnectRedis } from '@secure-shopping/shared';

// Connect to Redis
await connectRedis();

// Get client instance
const redis = getRedisClient();

// Use Redis commands
await redis.set('key', 'value');
const value = await redis.get('key');

// Disconnect when done
await disconnectRedis();
```

### Health Check

```typescript
import { checkRedisHealth } from '@secure-shopping/shared';

const health = await checkRedisHealth();

if (health.status === 'healthy') {
  console.log(`Redis is healthy (latency: ${health.latency}ms)`);
} else {
  console.error(`Redis is unhealthy: ${health.error}`);
}
```

### Check Connection Status

```typescript
import { isRedisConnected } from '@secure-shopping/shared';

if (isRedisConnected()) {
  console.log('Redis is connected');
} else {
  console.log('Redis is not connected');
}
```

### Application Lifecycle

```typescript
import { connectRedis, disconnectRedis } from '@secure-shopping/shared';

// On application startup
async function startup() {
  try {
    await connectRedis();
    console.log('Application started successfully');
  } catch (error) {
    console.error('Failed to start application:', error);
    process.exit(1);
  }
}

// On application shutdown
async function shutdown() {
  try {
    await disconnectRedis();
    console.log('Application shut down gracefully');
  } catch (error) {
    console.error('Error during shutdown:', error);
  }
}

// Handle process signals
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);

startup();
```

## Retry Configuration

The module uses exponential backoff for reconnection attempts:

- **Max Retries**: 10 attempts
- **Initial Delay**: 100ms
- **Max Delay**: 3000ms (3 seconds)
- **Backoff Factor**: 2 (exponential)

Retry delays: 100ms → 200ms → 400ms → 800ms → 1600ms → 3000ms → 3000ms...

## Error Handling

The module throws errors in the following cases:

1. **Connection Failure**: If connection fails after max retries
2. **Client Not Connected**: If attempting to get client before connecting

Always wrap Redis operations in try-catch blocks:

```typescript
try {
  const redis = getRedisClient();
  await redis.set('key', 'value');
} catch (error) {
  console.error('Redis operation failed:', error);
  // Handle error appropriately
}
```

## Common Use Cases

### Session Storage

```typescript
import { createSession, getSession, deleteSession } from '@secure-shopping/shared';

// Create a new session
const { sessionId, sessionData } = await createSession(
  'user-123',
  'buyer',
  '192.168.1.1',
  'Mozilla/5.0'
);

// Retrieve session
const session = await getSession(sessionId);

// Update session activity
await updateSessionActivity(sessionId);

// Delete session
await deleteSession(sessionId);
```

For detailed session management documentation, see [SESSION_MANAGER.md](./SESSION_MANAGER.md).

### Rate Limiting

```typescript
const redis = getRedisClient();
const key = `ratelimit:${ipAddress}:${endpoint}`;

// Increment counter
const count = await redis.incr(key);

// Set expiry on first request
if (count === 1) {
  await redis.expire(key, 60); // 60 seconds
}

// Check limit
if (count > 100) {
  throw new Error('Rate limit exceeded');
}
```

### Caching

```typescript
const redis = getRedisClient();
const cacheKey = `product:${productId}`;

// Try to get from cache
let product = await redis.get(cacheKey);

if (!product) {
  // Cache miss - fetch from database
  product = await fetchProductFromDatabase(productId);

  // Store in cache with 5-minute TTL
  await redis.setEx(cacheKey, 300, JSON.stringify(product));
}

return JSON.parse(product);
```

## Best Practices

1. **Always connect on startup**: Call `connectRedis()` during application initialization
2. **Always disconnect on shutdown**: Call `disconnectRedis()` during graceful shutdown
3. **Use health checks**: Implement health check endpoints using `checkRedisHealth()`
4. **Handle errors**: Always wrap Redis operations in try-catch blocks
5. **Set TTLs**: Always set expiration times for cached data to prevent memory bloat
6. **Use appropriate data structures**: Choose the right Redis data type for your use case

## Troubleshooting

### Connection Refused

```
Error: connect ECONNREFUSED 127.0.0.1:6379
```

**Solution**: Ensure Redis server is running and accessible at the configured URL.

### Max Retries Reached

```
Error: Max retries reached
```

**Solution**: Check Redis server availability and network connectivity.

### Client Not Connected

```
Error: Redis client is not connected. Call connectRedis() first.
```

**Solution**: Ensure `connectRedis()` is called before attempting to use the client.
