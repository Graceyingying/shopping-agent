/**
 * MongoDB Client
 *
 * Provides a singleton instance of MongoClient with proper configuration
 * for connection pooling, retry logic, and error handling.
 *
 * Used primarily for audit logs storage.
 */

import { MongoClient, Db, Collection } from 'mongodb';
import type { MongoClientOptions } from 'mongodb';

// MongoDB connection configuration
interface MongoConfig {
  url: string;
  options: MongoClientOptions;
}

/**
 * Get MongoDB configuration based on environment
 */
const getMongoConfig = (): MongoConfig => {
  const url = process.env.MONGODB_URL || 'mongodb://localhost:27017/audit_logs_dev';

  const options: MongoClientOptions = {
    // Connection pool settings
    maxPoolSize: 10,
    minPoolSize: 2,

    // Retry configuration
    retryWrites: true,
    retryReads: true,

    // Timeout settings
    connectTimeoutMS: 10000, // 10 seconds
    socketTimeoutMS: 45000, // 45 seconds
    serverSelectionTimeoutMS: 10000, // 10 seconds

    // Compression
    compressors: ['snappy', 'zlib'],
  };

  return { url, options };
};

// Global variable to store the MongoDB client instance
// This prevents multiple instances in development with hot reloading
declare global {
  // eslint-disable-next-line no-var
  var mongoClient: MongoClient | undefined;
}

/**
 * Create and configure MongoDB Client
 */
const createMongoClient = (): MongoClient => {
  const { url, options } = getMongoConfig();
  return new MongoClient(url, options);
};

/**
 * Singleton MongoDB Client instance
 *
 * In development, this uses a global variable to prevent multiple instances
 * during hot reloading. In production, it creates a single instance.
 */
export const mongoClient = global.mongoClient || createMongoClient();

if (process.env.NODE_ENV !== 'production') {
  global.mongoClient = mongoClient;
}

/**
 * Get MongoDB database instance
 * Extracts database name from connection URL
 */
export const getMongoDatabase = (): Db => {
  const url = process.env.MONGODB_URL || 'mongodb://localhost:27017/audit_logs_dev';

  // Extract database name from URL
  const urlParts = url.split('/');
  const dbNameWithParams = urlParts[urlParts.length - 1] ?? 'audit_logs_dev';
  const dbName = dbNameWithParams.split('?')[0] ?? 'audit_logs_dev';

  return mongoClient.db(dbName);
};

/**
 * Get audit_logs collection
 * This is the primary collection for storing audit logs
 */
export const getAuditLogsCollection = (): Collection => {
  const db = getMongoDatabase();
  return db.collection('audit_logs');
};

/**
 * Connect to MongoDB and verify connection
 * Useful for health checks and startup validation
 */
export const connectMongoDB = async (): Promise<void> => {
  try {
    await mongoClient.connect();

    // Verify connection by pinging the database
    const db = getMongoDatabase();
    await db.command({ ping: 1 });

    console.log('✅ MongoDB connected successfully');

    // Initialize audit_logs collection with indexes
    await initializeAuditLogsCollection();
  } catch (error) {
    console.error('❌ MongoDB connection failed:', error);
    throw error;
  }
};

/**
 * Initialize audit_logs collection with proper indexes
 * Creates indexes for efficient querying and ensures collection exists
 */
export const initializeAuditLogsCollection = async (): Promise<void> => {
  try {
    const collection = getAuditLogsCollection();

    // Create indexes for common query patterns
    await collection.createIndexes([
      // Index on timestamp for time-based queries
      {
        key: { timestamp: -1 },
        name: 'timestamp_desc',
      },
      // Index on userId for user-specific queries
      {
        key: { userId: 1, timestamp: -1 },
        name: 'userId_timestamp',
      },
      // Index on eventType for filtering by event type
      {
        key: { eventType: 1, timestamp: -1 },
        name: 'eventType_timestamp',
      },
      // Index on result for filtering by success/failure
      {
        key: { result: 1, timestamp: -1 },
        name: 'result_timestamp',
      },
      // Compound index for complex queries
      {
        key: { userId: 1, eventType: 1, timestamp: -1 },
        name: 'userId_eventType_timestamp',
      },
    ]);

    console.log('✅ audit_logs collection initialized with indexes');
  } catch (error) {
    console.error('❌ Failed to initialize audit_logs collection:', error);
    throw error;
  }
};

/**
 * Gracefully disconnect from MongoDB
 * Call this when shutting down the application
 */
export const disconnectMongoDB = async (): Promise<void> => {
  try {
    await mongoClient.close();
    console.log('✅ MongoDB disconnected successfully');
  } catch (error) {
    console.error('❌ MongoDB disconnect failed:', error);
    throw error;
  }
};

/**
 * Check MongoDB health
 * Returns true if MongoDB is accessible, false otherwise
 */
export const checkMongoDBHealth = async (): Promise<boolean> => {
  try {
    const db = getMongoDatabase();
    await db.command({ ping: 1 });
    return true;
  } catch (error) {
    console.error('MongoDB health check failed:', error);
    return false;
  }
};

/**
 * Retry wrapper for MongoDB operations
 * Implements exponential backoff retry logic
 */
export const retryMongoOperation = async <T>(
  operation: () => Promise<T>,
  maxRetries: number = 3,
  initialDelayMs: number = 1000
): Promise<T> => {
  let lastError: Error | undefined;

  for (let attempt = 0; attempt < maxRetries; attempt++) {
    try {
      return await operation();
    } catch (error) {
      lastError = error as Error;

      // Don't retry on the last attempt
      if (attempt === maxRetries - 1) {
        break;
      }

      // Calculate delay with exponential backoff
      const delay = initialDelayMs * Math.pow(2, attempt);
      console.warn(`MongoDB operation failed (attempt ${attempt + 1}/${maxRetries}), retrying in ${delay}ms...`);

      // Wait before retrying
      await new Promise(resolve => setTimeout(resolve, delay));
    }
  }

  throw lastError || new Error('MongoDB operation failed after retries');
};

// Export types for use in other modules
export type { MongoClient, Db, Collection } from 'mongodb';
