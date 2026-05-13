# MongoDB Setup Guide

This guide explains how to set up and use MongoDB for audit logging in the Secure Shopping Agent Platform.

## Overview

MongoDB is used exclusively for storing audit logs in this system. The audit logs track all important operations including:

- Authentication events (login, logout, registration)
- Authorization checks and failures
- Personal data access and modifications
- Payment transactions and refunds
- Security events and anomalies

## Prerequisites

### Local Development

Install MongoDB locally:

**macOS (using Homebrew):**
```bash
brew tap mongodb/brew
brew install mongodb-community@7.0
brew services start mongodb-community@7.0
```

**Windows:**
Download and install from [MongoDB Download Center](https://www.mongodb.com/try/download/community)

**Linux (Ubuntu/Debian):**
```bash
wget -qO - https://www.mongodb.org/static/pgp/server-7.0.asc | sudo apt-key add -
echo "deb [ arch=amd64,arm64 ] https://repo.mongodb.org/apt/ubuntu jammy/mongodb-org/7.0 multiverse" | sudo tee /etc/apt/sources.list.d/mongodb-org-7.0.list
sudo apt-get update
sudo apt-get install -y mongodb-org
sudo systemctl start mongod
```

**Docker:**
```bash
docker run -d -p 27017:27017 --name mongodb mongo:7.0
```

### Production

For production, we recommend using:
- **MongoDB Atlas** (managed cloud service)
- **Self-hosted MongoDB** with replica sets for high availability

## Configuration

### Environment Variables

Add the following to your `.env` file:

```env
# Development
MONGODB_URL="mongodb://localhost:27017/secure_shopping_audit_dev"

# Production (MongoDB Atlas example)
# MONGODB_URL="mongodb+srv://username:password@cluster.mongodb.net/secure_shopping_audit_prod"
```

### Connection Options

The MongoDB client is configured with the following options:

- **Connection Pool**: 2-10 connections
- **Retry Logic**: Automatic retry for reads and writes
- **Timeouts**:
  - Connect: 10 seconds
  - Socket: 45 seconds
  - Server selection: 10 seconds
- **Compression**: Snappy and zlib

## Usage

### Connecting to MongoDB

```typescript
import { connectMongoDB, disconnectMongoDB } from '@secure-shopping/shared';

// Connect on application startup
await connectMongoDB();

// Disconnect on shutdown
process.on('SIGTERM', async () => {
  await disconnectMongoDB();
  process.exit(0);
});
```

### Writing Audit Logs

```typescript
import { getAuditLogsCollection } from '@secure-shopping/shared';
import type { AuditLogDocument } from '@secure-shopping/shared';

const collection = getAuditLogsCollection();

const auditLog: AuditLogDocument = {
  timestamp: new Date(),
  userId: 'user-123',
  ipAddress: '192.168.1.1',
  eventType: 'authentication',
  action: 'login',
  resource: 'user',
  result: 'success',
  metadata: {
    email: 'user@example.com',
    role: 'buyer',
  },
};

await collection.insertOne(auditLog);
```

### Querying Audit Logs

```typescript
import { getAuditLogsCollection } from '@secure-shopping/shared';

const collection = getAuditLogsCollection();

// Query by user
const userLogs = await collection
  .find({ userId: 'user-123' })
  .sort({ timestamp: -1 })
  .limit(100)
  .toArray();

// Query by event type and time range
const paymentLogs = await collection
  .find({
    eventType: 'payment',
    timestamp: {
      $gte: new Date('2024-01-01'),
      $lte: new Date('2024-12-31'),
    },
  })
  .toArray();

// Query failed operations
const failures = await collection
  .find({ result: 'failure' })
  .sort({ timestamp: -1 })
  .toArray();
```

### Using Retry Logic

For critical operations, use the retry wrapper:

```typescript
import { retryMongoOperation, getAuditLogsCollection } from '@secure-shopping/shared';

const result = await retryMongoOperation(async () => {
  const collection = getAuditLogsCollection();
  return await collection.insertOne(auditLog);
}, 3, 1000); // 3 retries, 1 second initial delay
```

### Health Checks

```typescript
import { checkMongoDBHealth } from '@secure-shopping/shared';

const isHealthy = await checkMongoDBHealth();
if (!isHealthy) {
  console.error('MongoDB is not healthy!');
}
```

## Collection Schema

### audit_logs Collection

**Indexes:**
- `timestamp_desc`: Descending timestamp for recent logs
- `userId_timestamp`: User-specific queries
- `eventType_timestamp`: Event type filtering
- `result_timestamp`: Success/failure filtering
- `userId_eventType_timestamp`: Complex queries

**Document Structure:**
```typescript
{
  _id: ObjectId,
  timestamp: Date,
  userId?: string,
  ipAddress: string,
  eventType: 'authentication' | 'authorization' | 'data_access' | 'data_modification' | 'payment' | 'security_event',
  action: string,
  resource: string,
  result: 'success' | 'failure',
  userAgent?: string,
  requestId?: string,
  sessionId?: string,
  metadata?: {
    // Event-specific fields
  },
  errorMessage?: string,
  errorCode?: string,
  expiresAt?: Date
}
```

## Data Retention

According to requirement 14.6, audit logs must be retained for at least 2 years.

To implement automatic cleanup after 2 years, create a TTL index:

```typescript
const collection = getAuditLogsCollection();
await collection.createIndex(
  { expiresAt: 1 },
  { expireAfterSeconds: 0 }
);
```

Then set `expiresAt` when creating logs:

```typescript
const auditLog: AuditLogDocument = {
  // ... other fields
  expiresAt: new Date(Date.now() + 2 * 365 * 24 * 60 * 60 * 1000), // 2 years
};
```

## Monitoring

### Key Metrics to Monitor

1. **Connection Pool Usage**: Monitor active connections
2. **Query Performance**: Track slow queries (>100ms)
3. **Storage Size**: Monitor collection size growth
4. **Index Usage**: Ensure indexes are being used
5. **Replication Lag**: For replica sets

### MongoDB Compass

Use MongoDB Compass for visual monitoring and querying:
```bash
# Connect to local MongoDB
mongodb://localhost:27017
```

## Backup Strategy

### Development
No automatic backups needed for local development.

### Production

**Option 1: MongoDB Atlas (Recommended)**
- Automatic continuous backups
- Point-in-time recovery
- Configurable retention policies

**Option 2: mongodump**
```bash
# Daily backup script
mongodump --uri="mongodb://localhost:27017/secure_shopping_audit_prod" --out=/backup/$(date +%Y%m%d)

# Restore from backup
mongorestore --uri="mongodb://localhost:27017/secure_shopping_audit_prod" /backup/20240101
```

## Security Best Practices

1. **Authentication**: Always use authentication in production
2. **Encryption**: Enable encryption at rest and in transit (TLS)
3. **Network Security**: Restrict MongoDB access to application servers only
4. **Least Privilege**: Use role-based access control (RBAC)
5. **Audit Logging**: Enable MongoDB's built-in audit logging for compliance

## Troubleshooting

### Connection Issues

**Problem**: Cannot connect to MongoDB
```
MongoServerError: connect ECONNREFUSED 127.0.0.1:27017
```

**Solution**:
1. Check if MongoDB is running: `brew services list` (macOS) or `sudo systemctl status mongod` (Linux)
2. Verify MONGODB_URL in `.env`
3. Check firewall settings

### Performance Issues

**Problem**: Slow queries

**Solution**:
1. Check if indexes are being used: `collection.explain().find(...)`
2. Add appropriate indexes for your query patterns
3. Monitor with MongoDB Compass or Atlas

### Storage Issues

**Problem**: Disk space running out

**Solution**:
1. Implement data retention policies
2. Archive old logs to cold storage
3. Use TTL indexes for automatic cleanup

## Testing

Run MongoDB tests:

```bash
cd packages/shared
npm test -- mongodb.client.test.ts
```

Ensure MongoDB is running before running tests.

## References

- [MongoDB Documentation](https://docs.mongodb.com/)
- [MongoDB Node.js Driver](https://mongodb.github.io/node-mongodb-native/)
- [MongoDB Atlas](https://www.mongodb.com/cloud/atlas)
- [MongoDB Best Practices](https://docs.mongodb.com/manual/administration/production-notes/)
