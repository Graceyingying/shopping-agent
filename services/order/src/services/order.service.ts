/**
 * Order Service
 *
 * Core order management logic.
 *
 * Requirements:
 * - 9.1: Verify stock before adding to cart / placing order
 * - 9.2: Create order record with items, total, address
 * - 9.3: Generate unique order number, send confirmation email
 * - 9.4: Support order statuses
 * - 9.5: Listen to payment success event (MQ) and update status
 * - 9.8: Auto-cancel unpaid orders after 30 minutes
 * - 12.4: Seller marks out-of-stock → auto full refund
 */

import { PrismaClient, Prisma } from '@prisma/client';
import { generateOrderNumber } from '../utils/order-number.js';
import { isValidTransition, getAllowedTransitions, STATUS_LABELS } from '../utils/order-status-machine.js';
import { logAuditEvent } from '../utils/audit-logger.js';

// ─── Types ──────────────────────────────────────────────────────────────────

export interface CreateOrderRequest {
  buyerId: string;
  campaignId?: string;
  items: Array<{
    productId: string;
    productName: string;
    quantity: number;
    price: number;
  }>;
  shippingAddress: {
    recipientName: string;
    phone: string;
    address: string;
    city: string;
    postalCode: string;
  };
  agentFee?: number;
  domesticShippingFee?: number;
  ipAddress: string;
  userAgent?: string;
  requestId?: string;
}

export interface ListOrdersQuery {
  buyerId?: string;
  sellerId?: string;
  campaignId?: string;
  status?: string;
  page?: number;
  limit?: number;
}

// ─── Service ────────────────────────────────────────────────────────────────

export class OrderService {
  private prisma: PrismaClient;

  constructor(prisma: PrismaClient) {
    this.prisma = prisma;
  }

  /**
   * Create a new order inside a transaction.
   *
   * Steps:
   * 1. Verify product stock (Req 9.1)
   * 2. Reserve stock atomically
   * 3. Create Order + OrderItems
   * 4. Schedule auto-cancel job key in Redis (handled externally)
   *
   * Requirement 9.2, 9.3, 19.2 (complete within 3s)
   */
  async createOrder(data: CreateOrderRequest) {
    const orderNumber = generateOrderNumber();

    // Calculate totals
    const itemsAmount = data.items.reduce((sum, i) => sum + i.price * i.quantity, 0);
    const agentFee = data.agentFee ?? 0;
    const domesticShippingFee = data.domesticShippingFee ?? 0;

    // Use an interactive transaction for atomicity
    const order = await this.prisma.$transaction(async (tx) => {
      // 1. Check stock for every item (Req 9.1)
      for (const item of data.items) {
        const product = await tx.product.findUnique({
          where: { id: item.productId },
          select: { stock: true, status: true },
        });

        if (!product || product.status !== 'active') {
          throw new Error(`Product ${item.productId} is not available`);
        }
        if (product.stock < item.quantity) {
          throw new Error(`Insufficient stock for product ${item.productId}. Available: ${product.stock}, Requested: ${item.quantity}`);
        }
      }

      // 2. Reserve stock atomically
      for (const item of data.items) {
        await tx.product.update({
          where: { id: item.productId },
          data: { stock: { decrement: item.quantity } },
        });
      }

      // 3. Create Order
      const createdOrder = await tx.order.create({
        data: {
          orderNumber,
          buyerId: data.buyerId,
          campaignId: data.campaignId,
          itemsAmount: new Prisma.Decimal(itemsAmount),
          agentFee: new Prisma.Decimal(agentFee),
          domesticShippingFee: new Prisma.Decimal(domesticShippingFee),
          status: 'pending_payment',
          paymentStatus: 'pending',
          shippingAddress: data.shippingAddress as any,
          items: {
            create: data.items.map((item) => ({
              productId: item.productId,
              productName: item.productName,
              quantity: item.quantity,
              price: new Prisma.Decimal(item.price),
              subtotal: new Prisma.Decimal(item.price * item.quantity),
            })),
          },
        },
        include: {
          items: true,
        },
      });

      return createdOrder;
    });

    // Audit log
    await logAuditEvent({
      userId: data.buyerId,
      ipAddress: data.ipAddress,
      eventType: 'data_modification',
      action: 'create_order',
      resource: 'order',
      result: 'success',
      userAgent: data.userAgent,
      requestId: data.requestId,
      metadata: {
        orderId: order.id,
        orderNumber: order.orderNumber,
        itemCount: data.items.length,
        totalAmount: itemsAmount + agentFee + domesticShippingFee,
      },
    });

    return order;
  }

  /**
   * Get a single order by ID
   */
  async getOrder(orderId: string) {
    return this.prisma.order.findUnique({
      where: { id: orderId },
      include: {
        items: true,
        buyer: { select: { id: true, name: true, email: true } },
        campaign: { select: { id: true, name: true } },
        payments: true,
      },
    });
  }

  /**
   * Get a single order by order number
   */
  async getOrderByNumber(orderNumber: string) {
    return this.prisma.order.findUnique({
      where: { orderNumber },
      include: {
        items: true,
        buyer: { select: { id: true, name: true, email: true } },
        campaign: { select: { id: true, name: true } },
        payments: true,
      },
    });
  }

  /**
   * List orders with pagination and filters
   */
  async listOrders(query: ListOrdersQuery) {
    const page = query.page || 1;
    const limit = query.limit || 20;
    const skip = (page - 1) * limit;

    const where: any = {};
    if (query.buyerId) where.buyerId = query.buyerId;
    if (query.campaignId) where.campaignId = query.campaignId;
    if (query.status) where.status = query.status;

    // If sellerId is provided, filter orders that contain products from this seller
    // This requires a subquery via campaign ownership or order items
    if (query.sellerId) {
      where.campaign = { sellerId: query.sellerId };
    }

    const [total, data] = await Promise.all([
      this.prisma.order.count({ where }),
      this.prisma.order.findMany({
        where,
        skip,
        take: limit,
        orderBy: { createdAt: 'desc' },
        include: {
          items: true,
          buyer: { select: { id: true, name: true } },
        },
      }),
    ]);

    return {
      data,
      pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
    };
  }

  /**
   * Update order status with state machine validation
   *
   * Requirement 9.4, 9.6
   */
  async updateOrderStatus(
    orderId: string,
    newStatus: string,
    userId: string,
    ipAddress: string,
  ) {
    const order = await this.prisma.order.findUnique({ where: { id: orderId } });
    if (!order) throw new Error('Order not found');

    if (!isValidTransition(order.status, newStatus)) {
      const allowed = getAllowedTransitions(order.status);
      throw new Error(
        `Invalid transition from "${order.status}" to "${newStatus}". Allowed: [${allowed.join(', ')}]`
      );
    }

    const updateData: any = { status: newStatus };

    // Set timestamps for terminal states
    if (newStatus === 'cancelled' || newStatus === 'out_of_stock') {
      updateData.cancelledAt = new Date();
    }
    if (newStatus === 'completed') {
      updateData.completedAt = new Date();
    }

    const updated = await this.prisma.order.update({
      where: { id: orderId },
      data: updateData,
      include: { items: true },
    });

    await logAuditEvent({
      userId,
      ipAddress,
      eventType: 'data_modification',
      action: 'update_order_status',
      resource: 'order',
      result: 'success',
      metadata: {
        orderId,
        from: order.status,
        to: newStatus,
        label: STATUS_LABELS[newStatus],
      },
    });

    return updated;
  }

  /**
   * Cancel an order and release reserved stock
   *
   * Requirement 9.8 (auto-cancel), also used for manual cancel
   */
  async cancelOrder(orderId: string, userId: string, ipAddress: string) {
    return this.prisma.$transaction(async (tx) => {
      const order = await tx.order.findUnique({
        where: { id: orderId },
        include: { items: true },
      });

      if (!order) throw new Error('Order not found');
      if (order.status !== 'pending_payment') {
        throw new Error('Only pending_payment orders can be cancelled');
      }

      // Release reserved stock
      for (const item of order.items) {
        await tx.product.update({
          where: { id: item.productId },
          data: { stock: { increment: item.quantity } },
        });
      }

      const updated = await tx.order.update({
        where: { id: orderId },
        data: {
          status: 'cancelled',
          cancelledAt: new Date(),
        },
      });

      await logAuditEvent({
        userId,
        ipAddress,
        eventType: 'data_modification',
        action: 'cancel_order',
        resource: 'order',
        result: 'success',
        metadata: { orderId, orderNumber: order.orderNumber },
      });

      return updated;
    });
  }

  /**
   * Mark order as out-of-stock (seller-initiated)
   *
   * Requirement 12.4: seller marks items as out-of-stock → auto refund
   */
  async markOutOfStock(orderId: string, sellerId: string, ipAddress: string) {
    return this.prisma.$transaction(async (tx) => {
      const order = await tx.order.findUnique({
        where: { id: orderId },
        include: { items: true },
      });

      if (!order) throw new Error('Order not found');

      if (!isValidTransition(order.status, 'out_of_stock')) {
        throw new Error(`Cannot mark order as out-of-stock from status "${order.status}"`);
      }

      // Release stock
      for (const item of order.items) {
        await tx.product.update({
          where: { id: item.productId },
          data: { stock: { increment: item.quantity } },
        });
      }

      const updated = await tx.order.update({
        where: { id: orderId },
        data: {
          status: 'out_of_stock',
          paymentStatus: 'refunded',
          cancelledAt: new Date(),
        },
      });

      await logAuditEvent({
        userId: sellerId,
        ipAddress,
        eventType: 'data_modification',
        action: 'mark_out_of_stock',
        resource: 'order',
        result: 'success',
        metadata: { orderId, orderNumber: order.orderNumber },
      });

      // TODO: Publish event to RabbitMQ for Payment Service to initiate refund
      // await publishEvent('order.out_of_stock', { orderId, orderNumber: order.orderNumber });

      return updated;
    });
  }

  /**
   * Handle payment success event (called from MQ consumer)
   *
   * Requirement 9.5
   */
  async handlePaymentSuccess(orderId: string) {
    const order = await this.prisma.order.findUnique({ where: { id: orderId } });
    if (!order) throw new Error('Order not found');

    if (order.status !== 'pending_payment') {
      console.warn(`[OrderService] Payment success for order ${orderId} but status is ${order.status}, skipping`);
      return order;
    }

    return this.prisma.order.update({
      where: { id: orderId },
      data: {
        status: 'paid',
        paymentStatus: 'completed',
      },
    });
  }

  /**
   * Auto-cancel expired unpaid orders
   *
   * Requirement 9.8: cancel orders unpaid after 30 minutes
   * This is designed to be called by a cron job / scheduler
   */
  async cancelExpiredOrders() {
    const thirtyMinutesAgo = new Date(Date.now() - 30 * 60 * 1000);

    const expiredOrders = await this.prisma.order.findMany({
      where: {
        status: 'pending_payment',
        createdAt: { lt: thirtyMinutesAgo },
      },
      include: { items: true },
    });

    let cancelledCount = 0;
    for (const order of expiredOrders) {
      try {
        await this.cancelOrder(order.id, 'system', 'system');
        cancelledCount++;
        console.log(`[OrderService] Auto-cancelled expired order: ${order.orderNumber}`);
      } catch (err) {
        console.error(`[OrderService] Failed to auto-cancel order ${order.orderNumber}:`, err);
      }
    }

    return cancelledCount;
  }
}
