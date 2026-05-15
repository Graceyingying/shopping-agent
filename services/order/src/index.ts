/**
 * Order Service Entry Point
 */

import express from 'express';
import type { Express, Request, Response, NextFunction } from 'express';
import cookieParser from 'cookie-parser';
import { PrismaClient } from '@prisma/client';
import { connectRedis, disconnectRedis } from '@secure-shopping/shared/cache';
import { connectMongoDB, disconnectMongoDB } from '@secure-shopping/shared/database';
import { createOrderRouter } from './routes/order.routes.js';
import { createCartRouter } from './routes/cart.routes.js';
import { OrderService } from './services/order.service.js';

const prisma = new PrismaClient();
const app: Express = express();

// Middleware
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(cookieParser());

// Request ID
app.use((req: Request, _res: Response, next: NextFunction) => {
  req.headers['x-request-id'] = req.headers['x-request-id'] ||
    `${Date.now()}-${Math.random().toString(36).substring(7)}`;
  next();
});

// Health check
app.get('/health', (_req: Request, res: Response) => {
  res.status(200).json({
    status: 'healthy',
    service: 'order-service',
    timestamp: new Date().toISOString(),
  });
});

// Mount routes
app.use('/api/orders', createOrderRouter(prisma));
app.use('/api/cart', createCartRouter());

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
  console.error('[OrderService] Unhandled error:', err);
  res.status(500).json({
    error: {
      code: 'INTERNAL_SERVER_ERROR',
      message: 'An unexpected error occurred',
      timestamp: new Date().toISOString(),
      requestId: req.headers['x-request-id'] || 'unknown',
    },
  });
});

const PORT = process.env.PORT || 3003;

// Auto-cancel scheduler interval (every 5 minutes)
let autoCancelInterval: NodeJS.Timeout;

async function startServer() {
  try {
    await prisma.$connect();
    console.log('✅ Order Service: Database connected');

    await connectRedis();
    console.log('✅ Order Service: Redis connected');

    await connectMongoDB();
    console.log('✅ Order Service: MongoDB connected');

    // Start auto-cancel scheduler (Requirement 9.8)
    const orderService = new OrderService(prisma);
    autoCancelInterval = setInterval(async () => {
      try {
        const count = await orderService.cancelExpiredOrders();
        if (count > 0) {
          console.log(`[Scheduler] Auto-cancelled ${count} expired orders`);
        }
      } catch (err) {
        console.error('[Scheduler] Error in auto-cancel job:', err);
      }
    }, 5 * 60 * 1000); // every 5 minutes

    app.listen(PORT, () => {
      console.log(`🚀 Order Service listening on port ${PORT}`);
      console.log(`📍 Health check: http://localhost:${PORT}/health`);
      console.log(`⏰ Auto-cancel scheduler started (every 5 min)`);
    });
  } catch (error) {
    console.error('❌ Failed to start Order Service:', error);
    process.exit(1);
  }
}

// Graceful shutdown
const shutdown = async () => {
  console.log('\n🛑 Shutting down Order Service...');
  clearInterval(autoCancelInterval);
  await prisma.$disconnect();
  await disconnectRedis();
  await disconnectMongoDB();
  process.exit(0);
};

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);

startServer();

export { app, prisma };
