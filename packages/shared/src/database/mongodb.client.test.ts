/**
 * MongoDB Client Tests
 *
 * Tests for MongoDB connection, health checks, and retry logic
 */

import {
  connectMongoDB,
  disconnectMongoDB,
  checkMongoDBHealth,
  getAuditLogsCollection,
  retryMongoOperation,
} from './mongodb.client';
import type { AuditLogDocument } from './mongodb.types';

describe('MongoDB Client', () => {
  beforeAll(async () => {
    // Connect to MongoDB before running tests
    await connectMongoDB();
  });

  afterAll(async () => {
    // Disconnect after all tests
    await disconnectMongoDB();
  });

  describe('Connection', () => {
    it('should connect to MongoDB successfully', async () => {
      const isHealthy = await checkMongoDBHealth();
      expect(isHealthy).toBe(true);
    });

    it('should have audit_logs collection initialized', async () => {
      const collection = getAuditLogsCollection();
      expect(collection).toBeDefined();
      expect(collection.collectionName).toBe('audit_logs');
    });

    it('should have indexes created on audit_logs collection', async () => {
      const collection = getAuditLogsCollection();
      const indexes = await collection.indexes();

      // Should have at least the default _id index plus our custom indexes
      expect(indexes.length).toBeGreaterThan(1);

      // Check for specific indexes
      const indexNames = indexes.map(idx => idx.name);
      expect(indexNames).toContain('timestamp_desc');
      expect(indexNames).toContain('userId_timestamp');
      expect(indexNames).toContain('eventType_timestamp');
    });
  });

  describe('Audit Log Operations', () => {
    it('should insert an audit log document', async () => {
      const collection = getAuditLogsCollection();

      const testLog: AuditLogDocument = {
        timestamp: new Date(),
        userId: 'test-user-123',
        ipAddress: '127.0.0.1',
        eventType: 'authentication',
        action: 'login',
        resource: 'user',
        result: 'success',
        metadata: {
          email: 'test@example.com',
          role: 'buyer',
        },
      };

      const result = await collection.insertOne(testLog);
      expect(result.insertedId).toBeDefined();

      // Clean up
      await collection.deleteOne({ _id: result.insertedId });
    });

    it('should query audit logs by userId', async () => {
      const collection = getAuditLogsCollection();

      // Insert test data
      const testLog: AuditLogDocument = {
        timestamp: new Date(),
        userId: 'query-test-user',
        ipAddress: '127.0.0.1',
        eventType: 'data_access',
        action: 'view_profile',
        resource: 'user',
        result: 'success',
      };

      const insertResult = await collection.insertOne(testLog);

      // Query by userId
      const logs = await collection
        .find({ userId: 'query-test-user' })
        .toArray();

      expect(logs.length).toBeGreaterThan(0);
      expect(logs[0].userId).toBe('query-test-user');

      // Clean up
      await collection.deleteOne({ _id: insertResult.insertedId });
    });

    it('should query audit logs by eventType and timestamp', async () => {
      const collection = getAuditLogsCollection();

      const now = new Date();
      const testLog: AuditLogDocument = {
        timestamp: now,
        userId: 'event-test-user',
        ipAddress: '127.0.0.1',
        eventType: 'payment',
        action: 'create_payment',
        resource: 'payment',
        result: 'success',
        metadata: {
          amount: 100.00,
          currency: 'TWD',
        },
      };

      const insertResult = await collection.insertOne(testLog);

      // Query by eventType with timestamp range
      const logs = await collection
        .find({
          eventType: 'payment',
          timestamp: { $gte: new Date(now.getTime() - 1000) },
        })
        .toArray();

      expect(logs.length).toBeGreaterThan(0);
      expect(logs[0].eventType).toBe('payment');

      // Clean up
      await collection.deleteOne({ _id: insertResult.insertedId });
    });
  });

  describe('Retry Logic', () => {
    it('should retry failed operations', async () => {
      let attempts = 0;

      const operation = async () => {
        attempts++;
        if (attempts < 3) {
          throw new Error('Simulated failure');
        }
        return 'success';
      };

      const result = await retryMongoOperation(operation, 3, 100);

      expect(result).toBe('success');
      expect(attempts).toBe(3);
    });

    it('should throw error after max retries', async () => {
      const operation = async () => {
        throw new Error('Persistent failure');
      };

      await expect(
        retryMongoOperation(operation, 2, 100)
      ).rejects.toThrow('Persistent failure');
    });

    it('should succeed on first attempt if operation succeeds', async () => {
      let attempts = 0;

      const operation = async () => {
        attempts++;
        return 'immediate success';
      };

      const result = await retryMongoOperation(operation, 3, 100);

      expect(result).toBe('immediate success');
      expect(attempts).toBe(1);
    });
  });

  describe('Health Check', () => {
    it('should return true when MongoDB is healthy', async () => {
      const isHealthy = await checkMongoDBHealth();
      expect(isHealthy).toBe(true);
    });
  });
});
