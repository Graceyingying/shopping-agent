/**
 * Campaign Service
 * 
 * Handles travel campaign management (連線行程)
 */

import { PrismaClient, CampaignStatus } from '@prisma/client';
import { logAuditEvent } from '../utils/audit-logger.js';

export interface CreateCampaignRequest {
  sellerId: string;
  name: string;
  country: string;
  startDate: Date;
  endDate: Date;
  orderCutoffTime: Date;
  estimatedShippingDate?: Date;
  ipAddress: string;
  userAgent?: string;
  requestId?: string;
}

export interface UpdateCampaignRequest {
  id: string;
  sellerId: string; // For authorization
  name?: string;
  country?: string;
  startDate?: Date;
  endDate?: Date;
  orderCutoffTime?: Date;
  estimatedShippingDate?: Date;
  status?: CampaignStatus;
  ipAddress: string;
  userAgent?: string;
  requestId?: string;
}

export interface ListCampaignsQuery {
  sellerId?: string;
  status?: CampaignStatus;
  page?: number;
  limit?: number;
}

export class CampaignService {
  private prisma: PrismaClient;

  constructor(prisma: PrismaClient) {
    this.prisma = prisma;
  }

  /**
   * Create a new campaign
   * 
   * @param data - Campaign data
   * @returns Created campaign
   */
  async createCampaign(data: CreateCampaignRequest) {
    const campaign = await this.prisma.campaign.create({
      data: {
        sellerId: data.sellerId,
        name: data.name,
        country: data.country,
        startDate: data.startDate,
        endDate: data.endDate,
        orderCutoffTime: data.orderCutoffTime,
        estimatedShippingDate: data.estimatedShippingDate,
        status: 'active',
      },
    });

    await logAuditEvent({
      userId: data.sellerId,
      ipAddress: data.ipAddress,
      eventType: 'data_modification',
      action: 'create_campaign',
      resource: 'campaign',
      result: 'success',
      userAgent: data.userAgent,
      requestId: data.requestId,
      metadata: { campaignId: campaign.id, name: campaign.name },
    });

    return campaign;
  }

  /**
   * Get campaign by ID
   * 
   * @param id - Campaign ID
   * @returns Campaign or null
   */
  async getCampaign(id: string) {
    return this.prisma.campaign.findUnique({
      where: { id },
      include: {
        seller: {
          select: {
            id: true,
            name: true,
          },
        },
      },
    });
  }

  /**
   * List campaigns with pagination and filters
   * 
   * @param query - List query
   * @returns Paginated campaigns
   */
  async listCampaigns(query: ListCampaignsQuery) {
    const page = query.page || 1;
    const limit = query.limit || 10;
    const skip = (page - 1) * limit;

    const where: any = {};
    if (query.sellerId) where.sellerId = query.sellerId;
    if (query.status) where.status = query.status;

    const [total, data] = await Promise.all([
      this.prisma.campaign.count({ where }),
      this.prisma.campaign.findMany({
        where,
        skip,
        take: limit,
        orderBy: { startDate: 'desc' },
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
   * Update campaign
   * 
   * @param data - Update data
   * @returns Updated campaign
   */
  async updateCampaign(data: UpdateCampaignRequest) {
    // Authorization check: ensure seller owns the campaign
    const existing = await this.prisma.campaign.findUnique({
      where: { id: data.id },
    });

    if (!existing) throw new Error('Campaign not found');
    if (existing.sellerId !== data.sellerId) throw new Error('Unauthorized');

    const updated = await this.prisma.campaign.update({
      where: { id: data.id },
      data: {
        name: data.name,
        country: data.country,
        startDate: data.startDate,
        endDate: data.endDate,
        orderCutoffTime: data.orderCutoffTime,
        estimatedShippingDate: data.estimatedShippingDate,
        status: data.status,
      },
    });

    await logAuditEvent({
      userId: data.sellerId,
      ipAddress: data.ipAddress,
      eventType: 'data_modification',
      action: 'update_campaign',
      resource: 'campaign',
      result: 'success',
      userAgent: data.userAgent,
      requestId: data.requestId,
      metadata: { campaignId: updated.id },
    });

    return updated;
  }

  /**
   * Delete campaign
   * 
   * @param id - Campaign ID
   * @param sellerId - Seller ID for authorization
   * @param ipAddress - IP address
   */
  async deleteCampaign(id: string, sellerId: string, ipAddress: string) {
    const existing = await this.prisma.campaign.findUnique({
      where: { id },
    });

    if (!existing) throw new Error('Campaign not found');
    if (existing.sellerId !== sellerId) throw new Error('Unauthorized');

    await this.prisma.campaign.delete({
      where: { id },
    });

    await logAuditEvent({
      userId: sellerId,
      ipAddress,
      eventType: 'data_modification',
      action: 'delete_campaign',
      resource: 'campaign',
      result: 'success',
    });
  }
}
