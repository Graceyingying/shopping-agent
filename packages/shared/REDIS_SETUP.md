# Redis Setup Guide

This guide explains how to set up Redis for the Secure Shopping Agent Platform.

## Installation

### Install Redis Package

Run the following command from the project root:

```bash
# Using pnpm (recommended)
pnpm install

# Or using npm
npm install
```

This will install the `redis` package (v4.6.12) as specified in `packages/shared/package.json`.

## Local Development Setup

### Option 1: Docker (Recommended)

The easiest way to run Redis locally is using Docker:

```bash
# Run Redis in a container
docker run -d \
  --name redis-dev \
  -p 6379:6379 \
  redis:7-alpine

# Verify Redis is running
docker ps | grep redis-dev
```

### Option 2: Native Installation

#### Windows

1. Download Redis for Windows from: https://github.com/microsoftarchive/redis/releases
2. Install and start the Redis service
3. Verify: `redis-cli ping` (should return "PONG")

#### macOS

```bash
# Using Homebrew
brew install redis

# Start Redis
brew services start redis

# Verify
redis-cli ping
```

#### Linux (Ubuntu/Debian)

```bash
# Install Redis
sudo apt update
sudo apt install redis-server

# Start Redis
sudo systemctl start redis-server

# Enable on boot
sudo systemctl enable redis-server

# Verify
redis-cli ping
```

## Configuration

### Environment Variables

Create or update `.env` file in `packages/shared/`:

```bash
# Development
REDIS_URL="redis://localhost:6379"

# Production (with password)
REDIS_URL="redis://:your-password@prod-redis.example.com:6379"

# Production (with TLS)
REDIS_URL="rediss://:your-password@prod-redis.example.com:6380"
```

### Docker Compose Integration

The project includes Redis in `docker-compose.yml`. To start all services:

```bash
docker-compose up -d
```

This will start:
- PostgreSQL
- Redis
- MongoDB
- All microservices

## Verification

### Test Connection

Create a test script `test-redis.ts`:

```typescript
import { connectRedis, checkRedisHealth, disconnectRedis } from '@secure-shopping/shared';

async function testRedis() {
  try {
    // Connect
    console.log('Connecting to Redis...');
    await connectRedis();
    console.log('✓ Connected successfully');

    // Health check
    const health = await checkRedisHealth();
    console.log('✓ Health check:', health);

    // Disconnect
    await disconnectRedis();
    console.log('✓ Disconnected successfully');
  } catch (error) {
    console.error('✗ Error:', error);
    process.exit(1);
  }
}

testRedis();
```

Run the test:

```bash
npx ts-node test-redis.ts
```

### Using Redis CLI

```bash
# Connect to Redis
redis-cli

# Test commands
127.0.0.1:6379> PING
PONG

127.0.0.1:6379> SET test "Hello Redis"
OK

127.0.0.1:6379> GET test
"Hello Redis"

127.0.0.1:6379> DEL test
(integer) 1

127.0.0.1:6379> EXIT
```

## Production Deployment

### Redis Cloud Services

Consider using managed Redis services for production:

1. **AWS ElastiCache for Redis**
   - Fully managed
   - Automatic failover
   - Backup and restore
   - URL format: `rediss://master.xxx.cache.amazonaws.com:6379`

2. **Azure Cache for Redis**
   - Enterprise-grade
   - Built-in security
   - URL format: `rediss://:password@xxx.redis.cache.windows.net:6380`

3. **Redis Cloud (Redis Labs)**
   - Official Redis service
   - Global availability
   - URL format: `redis://:password@redis-xxxxx.cloud.redislabs.com:12345`

### Security Best Practices

1. **Use TLS/SSL**: Always use `rediss://` protocol in production
2. **Set Password**: Configure Redis with `requirepass` directive
3. **Network Security**: Use VPC/private networks, restrict access with security groups
4. **Disable Dangerous Commands**: Disable `FLUSHDB`, `FLUSHALL`, `CONFIG` in production
5. **Regular Backups**: Enable RDB or AOF persistence

### Redis Configuration

Example `redis.conf` for production:

```conf
# Network
bind 0.0.0.0
protected-mode yes
port 6379

# Security
requirepass your-strong-password-here

# Persistence
save 900 1
save 300 10
save 60 10000

# Memory
maxmemory 2gb
maxmemory-policy allkeys-lru

# Logging
loglevel notice
logfile /var/log/redis/redis-server.log
```

## Monitoring

### Health Check Endpoint

Add a health check endpoint to your services:

```typescript
app.get('/health/redis', async (req, res) => {
  const health = await checkRedisHealth();

  if (health.status === 'healthy') {
    res.status(200).json(health);
  } else {
    res.status(503).json(health);
  }
});
```

### Metrics to Monitor

- Connection count
- Memory usage
- Hit/miss ratio
- Command latency
- Evicted keys
- Expired keys

### Tools

- **Redis CLI**: `redis-cli --stat`
- **Redis Insight**: GUI tool from Redis Labs
- **Prometheus + Grafana**: For production monitoring

## Troubleshooting

### Connection Refused

**Error**: `Error: connect ECONNREFUSED 127.0.0.1:6379`

**Solutions**:
1. Check if Redis is running: `redis-cli ping`
2. Verify Redis is listening on correct port: `netstat -an | grep 6379`
3. Check firewall rules
4. Verify `REDIS_URL` environment variable

### Authentication Failed

**Error**: `Error: NOAUTH Authentication required`

**Solutions**:
1. Add password to connection URL: `redis://:password@localhost:6379`
2. Or remove password requirement from Redis config

### Max Retries Reached

**Error**: `Error: Max retries reached`

**Solutions**:
1. Check Redis server availability
2. Check network connectivity
3. Increase retry limits in code if needed
4. Check Redis logs for errors

### Memory Issues

**Error**: `Error: OOM command not allowed when used memory > 'maxmemory'`

**Solutions**:
1. Increase `maxmemory` in Redis config
2. Set appropriate eviction policy
3. Review and optimize cache TTLs
4. Clean up unused keys

## Next Steps

After setting up Redis:

1. ✓ Install Redis package
2. ✓ Configure connection
3. ✓ Test connection
4. → Implement Session storage (Task 2.3.2)
5. → Implement Rate limiting
6. → Implement Query caching

## Resources

- [Redis Documentation](https://redis.io/documentation)
- [Redis Node.js Client](https://github.com/redis/node-redis)
- [Redis Best Practices](https://redis.io/docs/manual/patterns/)
- [Redis Security](https://redis.io/docs/manual/security/)
