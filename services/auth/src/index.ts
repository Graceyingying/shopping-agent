/**
 * Auth Service Entry Point
 *
 * Main application setup and server initialization
 */

import express from 'express';
import type { Express, Request, Response, NextFunction } from 'express';
import cookieParser from 'cookie-parser';
import { PrismaClient } from '@prisma/client';
import { connectRedis, disconnectRedis } from '@secure-shopping/shared/cache';
import { connectMongoDB, disconnectMongoDB } from '@secure-shopping/shared/database';
import { PasswordHasher } from './utils/password-hasher';
import { AuthService } from './services/auth.service';
import { createAuthRouter } from './routes/auth.routes';
import { sessionActivityMiddleware } from './middleware/session-activity.middleware';
import { sessionAnomalyMiddleware } from './middleware/session-anomaly.middleware';

// Initialize Prisma client
const prisma = new PrismaClient();

// Initialize services
const passwordHasher = new PasswordHasher();
const authService = new AuthService(prisma, passwordHasher);

// Create Express app
const app: Express = express();

// Middleware
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(cookieParser());

// Request ID middleware
app.use((req: Request, _res: Response, next: NextFunction) => {
  req.headers['x-request-id'] = req.headers['x-request-id'] ||
    `${Date.now()}-${Math.random().toString(36).substring(7)}`;
  next();
});

// Session activity middleware (Requirement 1.8: Auto-logout after 30 minutes idle)
app.use(sessionActivityMiddleware);

// Session anomaly detection middleware (Requirement 16.6: Detect IP change and require re-auth)
app.use(sessionAnomalyMiddleware);

// Health check endpoint
app.get('/health', (_req: Request, res: Response) => {
  res.status(200).json({
    status: 'healthy',
    service: 'auth-service',
    timestamp: new Date().toISOString(),
  });
});

// Mount auth routes
app.use('/api/auth', createAuthRouter(authService));

// 404 handler
app.use((req: Request, res: Response) => {
  res.status(404).json({
    error: {
      code: 'NOT_FOUND',
      message: 'Endpoint not found',
      timestamp: new Date().toISOString(),
      requestId: req.headers['x-request-id'] || 'unknown',
    },
  });
});

// Global error handler
app.use((err: Error, req: Request, res: Response, _next: NextFunction) => {
  console.error('Unhandled error:', err);

  res.status(500).json({
    error: {
      code: 'INTERNAL_SERVER_ERROR',
      message: 'An unexpected error occurred',
      timestamp: new Date().toISOString(),
      requestId: req.headers['x-request-id'] || 'unknown',
    },
  });
});

// Start server
const PORT = process.env.PORT || 3001;

async function startServer() {
  try {
    // Test database connection
    await prisma.$connect();
    console.log('✅ Database connected');

    // Connect to Redis
    await connectRedis();
    console.log('✅ Redis connected');

    // Connect to MongoDB (for audit logs)
    await connectMongoDB();
    console.log('✅ MongoDB connected');

    app.listen(PORT, () => {
      console.log(`🚀 Auth service listening on port ${PORT}`);
      console.log(`📍 Health check: http://localhost:${PORT}/health`);
      console.log(`📍 API endpoint: http://localhost:${PORT}/api/auth`);
    });
  } catch (error) {
    console.error('❌ Failed to start server:', error);
    process.exit(1);
  }
}

// Graceful shutdown
process.on('SIGINT', async () => {
  console.log('\n🛑 Shutting down gracefully...');
  await prisma.$disconnect();
  await disconnectRedis();
  await disconnectMongoDB();
  process.exit(0);
});

process.on('SIGTERM', async () => {
  console.log('\n🛑 Shutting down gracefully...');
  await prisma.$disconnect();
  await disconnectRedis();
  await disconnectMongoDB();
  process.exit(0);
});

// Start the server
startServer();

// Export for testing
export { app, prisma, authService };
