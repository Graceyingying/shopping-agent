/**
 * Campaign Routes
 * 
 * API endpoints for managing travel campaigns
 */

import { Router } from 'express';
import type { Request, Response } from 'express';
import { PrismaClient } from '@prisma/client';
import { CampaignService } from '../services/campaign.service.js';
import { authenticate, requireRole } from '../middleware/auth.middleware.js';
import { z } from 'zod';

const campaignSchema = z.object({
  name: z.string().min(1).max(255),
  country: z.string().min(1).max(100),
  startDate: z.string().datetime(),
  endDate: z.string().datetime(),
  orderCutoffTime: z.string().datetime(),
  estimatedShippingDate: z.string().datetime().optional(),
});

export function createCampaignRouter(prisma: PrismaClient): Router {
  const router = Router();
  const campaignService = new CampaignService(prisma);

  /**
   * POST /api/campaigns
   * Create a new campaign (Seller only)
   */
  router.post('/', authenticate, requireRole(['seller', 'admin']), async (req: Request, res: Response) => {
    try {
      const validatedData = campaignSchema.parse(req.body);
      
      const campaign = await campaignService.createCampaign({
        sellerId: req.user!.userId,
        name: validatedData.name,
        country: validatedData.country,
        startDate: new Date(validatedData.startDate),
        endDate: new Date(validatedData.endDate),
        orderCutoffTime: new Date(validatedData.orderCutoffTime),
        estimatedShippingDate: validatedData.estimatedShippingDate ? new Date(validatedData.estimatedShippingDate) : undefined,
        ipAddress: req.ip || 'unknown',
        userAgent: req.headers['user-agent'],
        requestId: req.headers['x-request-id'] as string,
      });

      res.status(201).json({ data: campaign });
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: { code: 'VALIDATION_ERROR', details: error.errors } });
      }
      res.status(500).json({ error: { code: 'INTERNAL_SERVER_ERROR', message: (error as Error).message } });
    }
  });

  /**
   * GET /api/campaigns
   * List campaigns
   */
  router.get('/', async (req: Request, res: Response) => {
    try {
      const { sellerId, status, page, limit } = req.query;
      const result = await campaignService.listCampaigns({
        sellerId: sellerId as string,
        status: status as any,
        page: page ? parseInt(page as string) : 1,
        limit: limit ? parseInt(limit as string) : 10,
      });

      res.status(200).json(result);
    } catch (error) {
      res.status(500).json({ error: { code: 'INTERNAL_SERVER_ERROR', message: (error as Error).message } });
    }
  });

  /**
   * GET /api/campaigns/:id
   * Get campaign details
   */
  router.get('/:id', async (req: Request, res: Response) => {
    try {
      const campaign = await campaignService.getCampaign(req.params.id);
      if (!campaign) {
        return res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Campaign not found' } });
      }
      res.status(200).json({ data: campaign });
    } catch (error) {
      res.status(500).json({ error: { code: 'INTERNAL_SERVER_ERROR', message: (error as Error).message } });
    }
  });

  /**
   * PATCH /api/campaigns/:id
   * Update campaign (Owner only)
   */
  router.patch('/:id', authenticate, requireRole(['seller', 'admin']), async (req: Request, res: Response) => {
    try {
      const validatedData = campaignSchema.partial().parse(req.body);
      
      const campaign = await campaignService.updateCampaign({
        id: req.params.id,
        sellerId: req.user!.userId,
        ...validatedData,
        startDate: validatedData.startDate ? new Date(validatedData.startDate) : undefined,
        endDate: validatedData.endDate ? new Date(validatedData.endDate) : undefined,
        orderCutoffTime: validatedData.orderCutoffTime ? new Date(validatedData.orderCutoffTime) : undefined,
        estimatedShippingDate: validatedData.estimatedShippingDate ? new Date(validatedData.estimatedShippingDate) : undefined,
        ipAddress: req.ip || 'unknown',
        userAgent: req.headers['user-agent'],
        requestId: req.headers['x-request-id'] as string,
      });

      res.status(200).json({ data: campaign });
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: { code: 'VALIDATION_ERROR', details: error.errors } });
      }
      if ((error as Error).message === 'Unauthorized') {
        return res.status(403).json({ error: { code: 'FORBIDDEN', message: 'Unauthorized' } });
      }
      res.status(500).json({ error: { code: 'INTERNAL_SERVER_ERROR', message: (error as Error).message } });
    }
  });

  return router;
}
