/**
 * Cart Routes
 *
 * Redis-backed shopping cart API
 */

import { Router } from 'express';
import type { Request, Response } from 'express';
import { authenticate, requireRole } from '../middleware/auth.middleware.js';
import { getCart, addToCart, updateCartItem, removeFromCart, clearCart } from '../services/cart.service.js';
import { z } from 'zod';

const addToCartSchema = z.object({
  productId: z.string().uuid(),
  productName: z.string().min(1),
  price: z.number().min(0),
  quantity: z.number().int().min(1),
  sellerId: z.string().uuid(),
  campaignId: z.string().uuid().optional(),
});

export function createCartRouter(): Router {
  const router = Router();

  /**
   * GET /api/cart
   */
  router.get('/', authenticate, requireRole(['buyer']), async (req: Request, res: Response) => {
    try {
      const items = await getCart(req.user!.userId);
      res.status(200).json({ data: items });
    } catch (error) {
      res.status(500).json({ error: { code: 'INTERNAL_SERVER_ERROR', message: (error as Error).message } });
    }
  });

  /**
   * POST /api/cart/items
   */
  router.post('/items', authenticate, requireRole(['buyer']), async (req: Request, res: Response) => {
    try {
      const item = addToCartSchema.parse(req.body);
      const items = await addToCart(req.user!.userId, item);
      res.status(200).json({ data: items });
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: { code: 'VALIDATION_ERROR', details: error.errors } });
      }
      res.status(500).json({ error: { code: 'INTERNAL_SERVER_ERROR', message: (error as Error).message } });
    }
  });

  /**
   * PUT /api/cart/items/:productId
   */
  router.put('/items/:productId', authenticate, requireRole(['buyer']), async (req: Request, res: Response) => {
    try {
      const { quantity } = req.body;
      if (typeof quantity !== 'number') {
        return res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: 'quantity is required' } });
      }
      const items = await updateCartItem(req.user!.userId, req.params.productId, quantity);
      res.status(200).json({ data: items });
    } catch (error) {
      res.status(500).json({ error: { code: 'INTERNAL_SERVER_ERROR', message: (error as Error).message } });
    }
  });

  /**
   * DELETE /api/cart/items/:productId
   */
  router.delete('/items/:productId', authenticate, requireRole(['buyer']), async (req: Request, res: Response) => {
    try {
      const items = await removeFromCart(req.user!.userId, req.params.productId);
      res.status(200).json({ data: items });
    } catch (error) {
      res.status(500).json({ error: { code: 'INTERNAL_SERVER_ERROR', message: (error as Error).message } });
    }
  });

  /**
   * DELETE /api/cart
   */
  router.delete('/', authenticate, requireRole(['buyer']), async (req: Request, res: Response) => {
    try {
      await clearCart(req.user!.userId);
      res.status(204).send();
    } catch (error) {
      res.status(500).json({ error: { code: 'INTERNAL_SERVER_ERROR', message: (error as Error).message } });
    }
  });

  return router;
}
