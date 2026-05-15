/**
 * Payment Service Entry Point
 */

import express from 'express';
import type { Express, Request, Response, NextFunction } from 'express';
import cookieParser from 'cookie-parser';
import { PrismaClient } from '@prisma/client';
import { connectRedis, disconnectRedis } from '@secure-shopping/shared/cache';
import { connectMongoDB, disconnectMongoDB } from '@secure-shopping/shared/database';
import { createPaymentRouter } from './routes/payment.routes.js';

const prisma = new PrismaClient();
const app: Express = express();

// Special middleware for Stripe webhook (needs raw body)
app.use('/api/payments/webhook/stripe', express.raw({ type: 'application/json' }));

// Regular middleware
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
    service: 'payment-service',
    timestamp: new Date().toISOString(),
  });
});

// Mount routes
app.use('/api/payments', createPaymentRouter(prisma));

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
  console.error('[PaymentService] Unhandled error:', err);

  res.status(500).json({
    error: {
      code: 'INTERNAL_SERVER_ERROR',
      message: 'An unexpected error occurred',
      timestamp: new Date().toISOString(),
      requestId: req.headers['x-request-id'] || 'unknown',
    },
  });
});

const PORT = process.env.PORT || 3004;

async function startServer() {
  try {
    // Database connection
    await prisma.$connect();
    console.log('✅ Payment Service: Database connected');

    // Redis connection
    await connectRedis();
    console.log('✅ Payment Service: Redis connected');

    // MongoDB connection
    await connectMongoDB();
    console.log('✅ Payment Service: MongoDB connected');

    app.listen(PORT, () => {
      console.log(`🚀 Payment Service listening on port ${PORT}`);
      console.log(`📍 Health check: http://localhost:${PORT}/health`);
    });
  } catch (error) {
    console.error('❌ Failed to start Payment Service:', error);
    process.exit(1);
  }
}

// Graceful shutdown
const shutdown = async () => {
  console.log('\n🛑 Shutting down Payment Service...');
  await prisma.$disconnect();
  await disconnectRedis();
  await disconnectMongoDB();
  process.exit(0);
};

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);

startServer();

export { app, prisma };
