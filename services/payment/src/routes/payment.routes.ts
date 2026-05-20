/**
 * Payment Routes
 * 
 * API endpoints for payment processing
 */

import { Router } from 'express';
import type { Request, Response } from 'express';
import { PrismaClient } from '@prisma/client';
import { PaymentService } from '../services/payment.service.js';
import { authenticate, requireRole } from '../middleware/auth.middleware.js';
import { z } from 'zod';
import Stripe from 'stripe';

const paymentIntentSchema = z.object({
  orderId: z.string().uuid(),
  amount: z.number().positive(),
  currency: z.string().length(3),
  paymentMethod: z.enum(['credit_card', 'bank_transfer', 'line_pay', 'ecpay']),
});

export function createPaymentRouter(prisma: PrismaClient): Router {
  const router = Router();
  const paymentService = new PaymentService(prisma);

  /**
   * POST /api/payments/intent
   * Create a payment intent
   */
  router.post('/intent', authenticate, async (req: Request, res: Response) => {
    try {
      const validatedData = paymentIntentSchema.parse(req.body);
      
      const result = await paymentService.createPaymentIntent({
        ...validatedData,
        userId: req.user!.userId,
        ipAddress: req.ip || 'unknown',
        userAgent: req.headers['user-agent'],
        requestId: req.headers['x-request-id'] as string,
      });

      res.status(200).json({ data: result });
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: { code: 'VALIDATION_ERROR', details: error.errors } });
      }
      res.status(500).json({ error: { code: 'INTERNAL_SERVER_ERROR', message: (error as Error).message } });
    }
  });

  /**
   * POST /api/payments/:paymentId/confirm
   * Manually confirm payment (Dev only)
   */
  router.post('/:paymentId/confirm', authenticate, async (req: Request, res: Response) => {
    try {
      const result = await paymentService.confirmPayment(
        req.params.paymentId,
        req.user!.userId,
        req.ip || 'unknown'
      );
      res.status(200).json({ data: result });
    } catch (error) {
      res.status(500).json({ error: { code: 'INTERNAL_SERVER_ERROR', message: (error as Error).message } });
    }
  });

  /**
   * POST /api/payments/webhook/stripe
   * Stripe webhook endpoint
   */
  router.post('/webhook/stripe', async (req: Request, res: Response) => {
    const sig = req.headers['stripe-signature'];
    const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET;

    if (!sig || !webhookSecret) {
      return res.status(400).send('Webhook Error: Missing signature or secret');
    }

    try {
      // Note: req.body must be the raw body for Stripe signature verification
      // We assume express.raw() or similar is used for this specific route
      const stripe = new Stripe(process.env.STRIPE_SECRET_KEY || '', { apiVersion: '2023-10-16' });
      const event = stripe.webhooks.constructEvent(req.body, sig, webhookSecret);

      await paymentService.handleStripeWebhook(event);

      res.status(200).json({ received: true });
    } catch (err) {
      res.status(400).send(`Webhook Error: ${(err as Error).message}`);
    }
  });

  /**
   * POST /api/payments/refunds/:paymentId
   * Process refund (Admin/Seller only)
   */
  router.post('/refunds/:paymentId', authenticate, requireRole(['seller', 'admin']), async (req: Request, res: Response) => {
    try {
      const { reason } = req.body;
      if (!reason) {
        return res.status(400).json({ error: { code: 'MISSING_REASON', message: 'Refund reason is required' } });
      }

      await paymentService.processRefund(
        req.params.paymentId,
        reason,
        req.user!.userId,
        req.ip || 'unknown'
      );

      res.status(200).json({ message: 'Refund processed successfully' });
    } catch (error) {
      res.status(500).json({ error: { code: 'INTERNAL_SERVER_ERROR', message: (error as Error).message } });
    }
  });

  return router;
}
