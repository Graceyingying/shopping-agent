/**
 * Order Routes
 *
 * API endpoints for order management
 */

import { Router } from 'express';
import type { Request, Response } from 'express';
import { PrismaClient } from '@prisma/client';
import { OrderService } from '../services/order.service.js';
import { clearCart } from '../services/cart.service.js';
import { authenticate, requireRole } from '../middleware/auth.middleware.js';
import { z } from 'zod';

const createOrderSchema = z.object({
  campaignId: z.string().uuid().optional(),
  items: z.array(z.object({
    productId: z.string().uuid(),
    productName: z.string().min(1),
    quantity: z.number().int().min(1),
    price: z.number().min(0),
  })).min(1),
  shippingAddress: z.object({
    recipientName: z.string().min(1),
    phone: z.string().min(1),
    address: z.string().min(1),
    city: z.string().min(1),
    postalCode: z.string().min(1),
  }),
  agentFee: z.number().min(0).optional(),
  domesticShippingFee: z.number().min(0).optional(),
});

const updateStatusSchema = z.object({
  status: z.enum([
    'pending_payment', 'paid', 'purchasing', 'returning',
    'shipped_locally', 'completed', 'cancelled', 'refunded', 'out_of_stock',
  ]),
});

export function createOrderRouter(prisma: PrismaClient): Router {
  const router = Router();
  const orderService = new OrderService(prisma);

  /**
   * POST /api/orders
   * Create order (Buyer only)
   * Requirement 9.2, 9.3
   */
  router.post('/', authenticate, requireRole(['buyer', 'admin']), async (req: Request, res: Response) => {
    try {
      const data = createOrderSchema.parse(req.body);

      const order = await orderService.createOrder({
        buyerId: req.user!.userId,
        ...data,
        ipAddress: req.ip || 'unknown',
        userAgent: req.headers['user-agent'],
        requestId: req.headers['x-request-id'] as string,
      });

      // Clear cart after successful order
      await clearCart(req.user!.userId);

      res.status(201).json({ data: order });
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: { code: 'VALIDATION_ERROR', details: error.errors } });
      }
      const msg = (error as Error).message;
      if (msg.includes('Insufficient stock') || msg.includes('not available')) {
        return res.status(409).json({ error: { code: 'STOCK_ERROR', message: msg } });
      }
      res.status(500).json({ error: { code: 'INTERNAL_SERVER_ERROR', message: msg } });
    }
  });

  /**
   * GET /api/orders
   * List orders
   */
  router.get('/', authenticate, async (req: Request, res: Response) => {
    try {
      const query = req.query;

      // Buyers can only see their own orders
      const listQuery: any = {
        page: query.page ? parseInt(query.page as string) : 1,
        limit: query.limit ? parseInt(query.limit as string) : 20,
        status: query.status as string,
        campaignId: query.campaignId as string,
      };

      if (req.user!.role === 'buyer') {
        listQuery.buyerId = req.user!.userId;
      } else if (req.user!.role === 'seller') {
        listQuery.sellerId = req.user!.userId;
      }
      // admin sees all

      const result = await orderService.listOrders(listQuery);
      res.status(200).json(result);
    } catch (error) {
      res.status(500).json({ error: { code: 'INTERNAL_SERVER_ERROR', message: (error as Error).message } });
    }
  });

  /**
   * GET /api/orders/:id
   * Get order detail
   * Requirement 9.7
   */
  router.get('/:id', authenticate, async (req: Request, res: Response) => {
    try {
      const order = await orderService.getOrder(req.params.id);
      if (!order) {
        return res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Order not found' } });
      }

      // Authorization: buyer can only see own orders
      if (req.user!.role === 'buyer' && order.buyerId !== req.user!.userId) {
        return res.status(403).json({ error: { code: 'FORBIDDEN', message: 'Access denied' } });
      }

      res.status(200).json({ data: order });
    } catch (error) {
      res.status(500).json({ error: { code: 'INTERNAL_SERVER_ERROR', message: (error as Error).message } });
    }
  });

  /**
   * PATCH /api/orders/:id/status
   * Update order status (Seller / Admin)
   * Requirement 9.6
   */
  router.patch('/:id/status', authenticate, requireRole(['seller', 'admin']), async (req: Request, res: Response) => {
    try {
      const { status } = updateStatusSchema.parse(req.body);

      const order = await orderService.updateOrderStatus(
        req.params.id,
        status,
        req.user!.userId,
        req.ip || 'unknown',
      );

      res.status(200).json({ data: order });
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: { code: 'VALIDATION_ERROR', details: error.errors } });
      }
      const msg = (error as Error).message;
      if (msg.includes('Invalid transition')) {
        return res.status(409).json({ error: { code: 'INVALID_TRANSITION', message: msg } });
      }
      res.status(500).json({ error: { code: 'INTERNAL_SERVER_ERROR', message: msg } });
    }
  });

  /**
   * POST /api/orders/:id/cancel
   * Cancel order (Buyer, only pending_payment)
   */
  router.post('/:id/cancel', authenticate, requireRole(['buyer']), async (req: Request, res: Response) => {
    try {
      const order = await orderService.cancelOrder(
        req.params.id,
        req.user!.userId,
        req.ip || 'unknown',
      );
      res.status(200).json({ data: order });
    } catch (error) {
      const msg = (error as Error).message;
      if (msg.includes('Only pending_payment')) {
        return res.status(409).json({ error: { code: 'INVALID_STATUS', message: msg } });
      }
      res.status(500).json({ error: { code: 'INTERNAL_SERVER_ERROR', message: msg } });
    }
  });

  /**
   * POST /api/orders/:id/out-of-stock
   * Mark order as out-of-stock (Seller)
   * Requirement 12.4
   */
  router.post('/:id/out-of-stock', authenticate, requireRole(['seller', 'admin']), async (req: Request, res: Response) => {
    try {
      const order = await orderService.markOutOfStock(
        req.params.id,
        req.user!.userId,
        req.ip || 'unknown',
      );
      res.status(200).json({ data: order });
    } catch (error) {
      res.status(500).json({ error: { code: 'INTERNAL_SERVER_ERROR', message: (error as Error).message } });
    }
  });

  return router;
}
