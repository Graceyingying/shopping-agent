/**
 * Prisma Database Client
 *
 * Provides a singleton instance of PrismaClient with proper configuration
 * for connection pooling, logging, and error handling.
 */

import { PrismaClient } from '@prisma/client';

// Type for log levels
type LogLevel = 'info' | 'query' | 'warn' | 'error';

// Determine log levels based on environment
const getLogLevels = (): LogLevel[] => {
  const env = process.env.NODE_ENV || 'development';

  if (env === 'production') {
    return ['error', 'warn'];
  }

  if (env === 'test') {
    return ['error'];
  }

  // Development - log everything
  return ['query', 'info', 'warn', 'error'];
};

// Global variable to store the Prisma client instance
// This prevents multiple instances in development with hot reloading
declare global {
  // eslint-disable-next-line no-var
  var prisma: PrismaClient | undefined;
}

/**
 * Create and configure Prisma Client
 */
const createPrismaClient = (): PrismaClient => {
  return new PrismaClient({
    log: getLogLevels(),
    errorFormat: process.env.NODE_ENV === 'production' ? 'minimal' : 'pretty',
  });
};

/**
 * Singleton Prisma Client instance
 *
 * In development, this uses a global variable to prevent multiple instances
 * during hot reloading. In production, it creates a single instance.
 */
export const prisma = global.prisma || createPrismaClient();

if (process.env.NODE_ENV !== 'production') {
  global.prisma = prisma;
}

/**
 * Gracefully disconnect from database
 * Call this when shutting down the application
 */
export const disconnectDatabase = async (): Promise<void> => {
  await prisma.$disconnect();
};

/**
 * Connect to database and verify connection
 * Useful for health checks and startup validation
 */
export const connectDatabase = async (): Promise<void> => {
  try {
    await prisma.$connect();
    console.log('✅ Database connected successfully');
  } catch (error) {
    console.error('❌ Database connection failed:', error);
    throw error;
  }
};

/**
 * Check database health
 * Returns true if database is accessible, false otherwise
 */
export const checkDatabaseHealth = async (): Promise<boolean> => {
  try {
    await prisma.$queryRaw`SELECT 1`;
    return true;
  } catch (error) {
    console.error('Database health check failed:', error);
    return false;
  }
};

// Export PrismaClient type for use in other modules
export type { PrismaClient } from '@prisma/client';

// Export all Prisma types for convenience
export * from '@prisma/client';
