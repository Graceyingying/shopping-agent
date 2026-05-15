/**
 * Product Service Entry Point
 * 
 * Main application setup and server initialization
 */

import express from 'express';
import type { Express, Request, Response, NextFunction } from 'express';
import cookieParser from 'cookie-parser';
import { PrismaClient } from '@prisma/client';
import { connectRedis, disconnectRedis } from '@secure-shopping/shared/cache';
import { connectMongoDB, disconnectMongoDB } from '@secure-shopping/shared/database';

// Import routes
import { createCampaignRouter } from './routes/campaign.routes.js';
import { createProductRouter } from './routes/product.routes.js';
import { ensureBucket } from './utils/s3-helper.js';

const prisma = new PrismaClient();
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

// Health check endpoint
app.get('/health', (_req: Request, res: Response) => {
  res.status(200).json({
    status: 'healthy',
    service: 'product-service',
    timestamp: new Date().toISOString(),
  });
});

// Mount routes
app.use('/api/campaigns', createCampaignRouter(prisma));
app.use('/api/products', createProductRouter(prisma));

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
  console.error('[ProductService] Unhandled error:', err);

  res.status(500).json({
    error: {
      code: 'INTERNAL_SERVER_ERROR',
      message: 'An unexpected error occurred',
      timestamp: new Date().toISOString(),
      requestId: req.headers['x-request-id'] || 'unknown',
    },
  });
});

const PORT = process.env.PORT || 3002;

async function startServer() {
  try {
    // Database connection
    await prisma.$connect();
    console.log('✅ Product Service: Database connected');

    // Redis connection
    await connectRedis();
    console.log('✅ Product Service: Redis connected');

    // MongoDB connection
    await connectMongoDB();
    console.log('✅ Product Service: MongoDB connected');

    // MinIO Bucket initialization
    await ensureBucket();
    console.log('✅ Product Service: MinIO bucket initialized');

    app.listen(PORT, () => {
      console.log(`🚀 Product Service listening on port ${PORT}`);
      console.log(`📍 Health check: http://localhost:${PORT}/health`);
    });
  } catch (error) {
    console.error('❌ Failed to start Product Service:', error);
    process.exit(1);
  }
}

// Graceful shutdown
const shutdown = async () => {
  console.log('\n🛑 Shutting down Product Service...');
  await prisma.$disconnect();
  await disconnectRedis();
  await disconnectMongoDB();
  process.exit(0);
};

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);

startServer();

export { app, prisma };
