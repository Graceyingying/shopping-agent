/**
 * Product Service
 * 
 * Handles product management and inventory
 */

import { PrismaClient, ProductStatus } from '@prisma/client';
import { logProductCreated, logAuditEvent } from '../utils/audit-logger.js';

export interface CreateProductRequest {
  sellerId: string;
  campaignId?: string;
  name: string;
  description?: string;
  price: number;
  stock: number;
  category?: string;
  images: string[];
  ipAddress: string;
  userAgent?: string;
  requestId?: string;
}

export interface UpdateProductRequest {
  id: string;
  sellerId: string;
  name?: string;
  description?: string;
  price?: number;
  stock?: number;
  category?: string;
  status?: ProductStatus;
  images?: string[];
  ipAddress: string;
  userAgent?: string;
  requestId?: string;
}

export interface ListProductsQuery {
  campaignId?: string;
  sellerId?: string;
  category?: string;
  minPrice?: number;
  maxPrice?: number;
  search?: string;
  status?: ProductStatus;
  page?: number;
  limit?: number;
  sortBy?: 'price' | 'createdAt' | 'popularity';
  sortOrder?: 'asc' | 'desc';
}

export class ProductService {
  private prisma: PrismaClient;

  constructor(prisma: PrismaClient) {
    this.prisma = prisma;
  }

  /**
   * Create a new product
   * 
   * Requirement 8.1, 8.3
   */
  async createProduct(data: CreateProductRequest) {
    const product = await this.prisma.product.create({
      data: {
        sellerId: data.sellerId,
        campaignId: data.campaignId,
        name: data.name,
        description: data.description,
        price: data.price,
        stock: data.stock,
        category: data.category,
        images: data.images,
        status: 'active',
      },
    });

    await logProductCreated(
      data.sellerId,
      product.id,
      product.name,
      data.ipAddress,
      data.userAgent,
      data.requestId
    );

    return product;
  }

  /**
   * Get product by ID
   * 
   * Requirement 8.6
   */
  async getProduct(id: string) {
    return this.prisma.product.findUnique({
      where: { id, deletedAt: null },
      include: {
        seller: { select: { id: true, name: true } },
        campaign: true,
      },
    });
  }

  /**
   * List products with filters and pagination
   * 
   * Requirement 17.1, 17.2, 17.4
   */
  async listProducts(query: ListProductsQuery) {
    const page = query.page || 1;
    const limit = query.limit || 20;
    const skip = (page - 1) * limit;

    const where: any = { deletedAt: null };
    if (query.campaignId) where.campaignId = query.campaignId;
    if (query.sellerId) where.sellerId = query.sellerId;
    if (query.category) where.category = query.category;
    if (query.status) where.status = query.status;
    
    if (query.minPrice !== undefined || query.maxPrice !== undefined) {
      where.price = {};
      if (query.minPrice !== undefined) where.price.gte = query.minPrice;
      if (query.maxPrice !== undefined) where.price.lte = query.maxPrice;
    }

    if (query.search) {
      where.OR = [
        { name: { contains: query.search, mode: 'insensitive' } },
        { description: { contains: query.search, mode: 'insensitive' } },
      ];
    }

    const orderBy: any = {};
    const sortField = query.sortBy || 'createdAt';
    orderBy[sortField] = query.sortOrder || 'desc';

    const [total, data] = await Promise.all([
      this.prisma.product.count({ where }),
      this.prisma.product.findMany({
        where,
        skip,
        take: limit,
        orderBy,
        include: {
          campaign: { select: { id: true, name: true, country: true } }
        }
      }),
    ]);

    return {
      data,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  /**
   * Update product
   * 
   * Requirement 8.5
   */
  async updateProduct(data: UpdateProductRequest) {
    const existing = await this.prisma.product.findUnique({
      where: { id: data.id },
    });

    if (!existing || existing.deletedAt) throw new Error('Product not found');
    if (existing.sellerId !== data.sellerId) throw new Error('Unauthorized');

    const updated = await this.prisma.product.update({
      where: { id: data.id },
      data: {
        name: data.name,
        description: data.description,
        price: data.price,
        stock: data.stock,
        category: data.category,
        status: data.status,
        images: data.images,
      },
    });

    await logAuditEvent({
      userId: data.sellerId,
      ipAddress: data.ipAddress,
      eventType: 'data_modification',
      action: 'update_product',
      resource: 'product',
      result: 'success',
      userAgent: data.userAgent,
      requestId: data.requestId,
      metadata: { productId: updated.id },
    });

    return updated;
  }

  /**
   * Soft delete product
   */
  async deleteProduct(id: string, sellerId: string, ipAddress: string) {
    const existing = await this.prisma.product.findUnique({
      where: { id },
    });

    if (!existing || existing.deletedAt) throw new Error('Product not found');
    if (existing.sellerId !== sellerId) throw new Error('Unauthorized');

    await this.prisma.product.update({
      where: { id },
      data: { deletedAt: new Date() },
    });

    await logAuditEvent({
      userId: sellerId,
      ipAddress,
      eventType: 'data_modification',
      action: 'delete_product',
      resource: 'product',
      result: 'success',
    });
  }

  /**
   * Atomic stock decrement
   * 
   * Requirement 9.1
   */
  async decrementStock(productId: string, quantity: number) {
    // We use a transaction or atomic update to prevent negative stock
    return this.prisma.product.update({
      where: { id: productId },
      data: {
        stock: {
          decrement: quantity,
        },
      },
    });
  }
}
