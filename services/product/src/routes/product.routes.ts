/**
 * Product Routes
 * 
 * API endpoints for managing products
 */

import { Router } from 'express';
import type { Request, Response } from 'express';
import { PrismaClient } from '@prisma/client';
import { ProductService } from '../services/product.service.js';
import { authenticate, requireRole } from '../middleware/auth.middleware.js';
import { getPresignedUploadUrl, getPublicUrl } from '../utils/s3-helper.js';
import { z } from 'zod';

const productSchema = z.object({
  campaignId: z.string().uuid().optional(),
  name: z.string().min(1).max(500),
  description: z.string().optional(),
  price: z.number().min(0),
  stock: z.number().int().min(0),
  category: z.string().optional(),
  images: z.array(z.string().url()),
});

export function createProductRouter(prisma: PrismaClient): Router {
  const router = Router();
  const productService = new ProductService(prisma);

  /**
   * POST /api/products
   * Create a new product (Seller only)
   */
  router.post('/', authenticate, requireRole(['seller', 'admin']), async (req: Request, res: Response) => {
    try {
      const validatedData = productSchema.parse(req.body);
      
      const product = await productService.createProduct({
        sellerId: req.user!.userId,
        ...validatedData,
        ipAddress: req.ip || 'unknown',
        userAgent: req.headers['user-agent'],
        requestId: req.headers['x-request-id'] as string,
      });

      res.status(201).json({ data: product });
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: { code: 'VALIDATION_ERROR', details: error.errors } });
      }
      res.status(500).json({ error: { code: 'INTERNAL_SERVER_ERROR', message: (error as Error).message } });
    }
  });

  /**
   * GET /api/products/upload-url
   * Get a pre-signed URL for image upload
   */
  router.get('/upload-url', authenticate, requireRole(['seller', 'admin']), async (req: Request, res: Response) => {
    try {
      const fileName = req.query.fileName as string;
      if (!fileName) {
        return res.status(400).json({ error: { code: 'MISSING_FILENAME', message: 'fileName is required' } });
      }

      // Generate a unique object name
      const uniqueName = `${req.user!.userId}/${Date.now()}-${fileName}`;
      const uploadUrl = await getPresignedUploadUrl(uniqueName);
      const publicUrl = getPublicUrl(uniqueName);

      res.status(200).json({
        data: {
          uploadUrl,
          publicUrl,
        }
      });
    } catch (error) {
      res.status(500).json({ error: { code: 'INTERNAL_SERVER_ERROR', message: (error as Error).message } });
    }
  });

  /**
   * GET /api/products
   * List products with filters
   */
  router.get('/', async (req: Request, res: Response) => {
    try {
      const query = req.query;
      const result = await productService.listProducts({
        campaignId: query.campaignId as string,
        sellerId: query.sellerId as string,
        category: query.category as string,
        minPrice: query.minPrice ? parseFloat(query.minPrice as string) : undefined,
        maxPrice: query.maxPrice ? parseFloat(query.maxPrice as string) : undefined,
        search: query.search as string,
        status: query.status as any,
        page: query.page ? parseInt(query.page as string) : 1,
        limit: query.limit ? parseInt(query.limit as string) : 20,
        sortBy: query.sortBy as any,
        sortOrder: query.sortOrder as any,
      });

      res.status(200).json(result);
    } catch (error) {
      res.status(500).json({ error: { code: 'INTERNAL_SERVER_ERROR', message: (error as Error).message } });
    }
  });

  /**
   * GET /api/products/:id
   * Get product details
   */
  router.get('/:id', async (req: Request, res: Response) => {
    try {
      const product = await productService.getProduct(req.params.id);
      if (!product) {
        return res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Product not found' } });
      }
      res.status(200).json({ data: product });
    } catch (error) {
      res.status(500).json({ error: { code: 'INTERNAL_SERVER_ERROR', message: (error as Error).message } });
    }
  });

  /**
   * PATCH /api/products/:id
   * Update product (Owner only)
   */
  router.patch('/:id', authenticate, requireRole(['seller', 'admin']), async (req: Request, res: Response) => {
    try {
      const validatedData = productSchema.partial().parse(req.body);
      
      const product = await productService.updateProduct({
        id: req.params.id,
        sellerId: req.user!.userId,
        ...validatedData,
        ipAddress: req.ip || 'unknown',
        userAgent: req.headers['user-agent'],
        requestId: req.headers['x-request-id'] as string,
      });

      res.status(200).json({ data: product });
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

  /**
   * DELETE /api/products/:id
   * Soft delete product
   */
  router.delete('/:id', authenticate, requireRole(['seller', 'admin']), async (req: Request, res: Response) => {
    try {
      await productService.deleteProduct(req.params.id, req.user!.userId, req.ip || 'unknown');
      res.status(204).send();
    } catch (error) {
      if ((error as Error).message === 'Unauthorized') {
        return res.status(403).json({ error: { code: 'FORBIDDEN', message: 'Unauthorized' } });
      }
      res.status(500).json({ error: { code: 'INTERNAL_SERVER_ERROR', message: (error as Error).message } });
    }
  });

  return router;
}
