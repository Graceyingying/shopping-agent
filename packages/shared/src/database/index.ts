/**
 * Database Module
 *
 * Exports Prisma client and database utilities
 */

export {
  prisma,
  disconnectDatabase,
  connectDatabase,
  checkDatabaseHealth,
  type PrismaClient,
} from './client.js';

// Re-export all Prisma types
export * from '@prisma/client';

// Export MongoDB client and utilities
export {
  mongoClient,
  getMongoDatabase,
  getAuditLogsCollection,
  connectMongoDB,
  disconnectMongoDB,
  checkMongoDBHealth,
  initializeAuditLogsCollection,
  retryMongoOperation,
  type MongoClient,
  type Db,
  type Collection,
} from './mongodb.client.js';

// Export MongoDB types
export type {
  AuditEventType,
  AuditEventResult,
  AuditLogDocument,
  AuditQuery,
  AuditLogStats,
} from './mongodb.types.js';
