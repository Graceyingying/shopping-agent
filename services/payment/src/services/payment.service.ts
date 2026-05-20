/**
 * Payment Service
 * 
 * Handles payment processing and third-party integrations
 */

import { PrismaClient, PaymentMethod, PaymentStatus } from '@prisma/client';
import Stripe from 'stripe';
import { logAuditEvent } from '../utils/audit-logger.js';

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY || 'sk_test_mock', {
  apiVersion: '2023-10-16',
});

export interface CreatePaymentIntentRequest {
  orderId: string;
  userId: string;
  amount: number;
  currency: string;
  paymentMethod: PaymentMethod;
  ipAddress: string;
  userAgent?: string;
  requestId?: string;
}

export class PaymentService {
  private prisma: PrismaClient;

  constructor(prisma: PrismaClient) {
    this.prisma = prisma;
  }

  /**
   * Create a payment intent (Stripe)
   * 
   * Requirement 10.1, 10.2
   */
  async createPaymentIntent(data: CreatePaymentIntentRequest) {
    const order = await this.prisma.order.findUnique({
      where: { id: data.orderId },
    });

    if (!order) throw new Error('Order not found');
    if (order.status !== 'pending_payment') throw new Error('Order is not in pending_payment status');

    // Create a local payment record
    const payment = await this.prisma.payment.create({
      data: {
        orderId: data.orderId,
        amount: data.amount,
        currency: data.currency,
        method: data.paymentMethod,
        status: 'pending',
      },
    });

    let stripeIntentId: string | undefined;
    let clientSecret: string | undefined;

    if (data.paymentMethod === 'credit_card') {
      const intent = await stripe.paymentIntents.create({
        amount: Math.round(data.amount * 100), // Stripe expects cents
        currency: data.currency.toLowerCase(),
        metadata: {
          orderId: data.orderId,
          paymentId: payment.id,
          userId: data.userId,
        },
      });
      stripeIntentId = intent.id;
      clientSecret = intent.client_secret || undefined;

      // Update payment with transaction ID
      await this.prisma.payment.update({
        where: { id: payment.id },
        data: { transactionId: stripeIntentId },
      });
    }

    await logAuditEvent({
      userId: data.userId,
      ipAddress: data.ipAddress,
      eventType: 'transaction',
      action: 'create_payment_intent',
      resource: 'payment',
      result: 'success',
      userAgent: data.userAgent,
      requestId: data.requestId,
      metadata: { orderId: data.orderId, paymentId: payment.id, method: data.paymentMethod },
    });

    return {
      paymentId: payment.id,
      clientSecret,
      transactionId: stripeIntentId,
    };
  }

  /**
   * Handle Stripe Webhook
   * 
   * Requirement 10.5
   */
  async handleStripeWebhook(event: Stripe.Event) {
    const intent = event.data.object as Stripe.PaymentIntent;
    const orderId = intent.metadata.orderId;
    const paymentId = intent.metadata.paymentId;

    if (event.type === 'payment_intent.succeeded') {
      await this.processPaymentSuccess(paymentId, orderId);
    } else if (event.type === 'payment_intent.payment_failed') {
      await this.processPaymentFailure(paymentId, orderId, intent.last_payment_error?.message || 'Unknown error');
    }
  }

  /**
   * Manually confirm payment (Development / Testing)
   */
  async confirmPayment(paymentId: string, userId: string, ipAddress: string) {
    const payment = await this.prisma.payment.findUnique({
      where: { id: paymentId },
    });

    if (!payment) throw new Error('Payment not found');
    if (payment.status !== 'pending') throw new Error('Payment is not in pending status');

    await this.processPaymentSuccess(paymentId, payment.orderId);

    await logAuditEvent({
      userId,
      ipAddress,
      eventType: 'transaction',
      action: 'manual_confirm_payment',
      resource: 'payment',
      result: 'success',
      metadata: { paymentId, orderId: payment.orderId },
    });

    return { success: true };
  }

  /**
   * Process successful payment
   */
  public async processPaymentSuccess(paymentId: string, orderId: string) {
    await this.prisma.$transaction([
      // Update payment record
      this.prisma.payment.update({
        where: { id: paymentId },
        data: { status: 'completed', paidAt: new Date() },
      }),
      // Update order record (Requirement 9.5)
      this.prisma.order.update({
        where: { id: orderId },
        data: { status: 'paid', paymentStatus: 'completed' },
      }),
    ]);

    await logAuditEvent({
      ipAddress: 'system',
      eventType: 'transaction',
      action: 'payment_success',
      resource: 'payment',
      result: 'success',
      metadata: { orderId, paymentId },
    });
  }

  /**
   * Process failed payment
   */
  private async processPaymentFailure(paymentId: string, orderId: string, reason: string) {
    await this.prisma.payment.update({
      where: { id: paymentId },
      data: { status: 'failed' },
    });

    await logAuditEvent({
      ipAddress: 'system',
      eventType: 'transaction',
      action: 'payment_failure',
      resource: 'payment',
      result: 'failure',
      errorMessage: reason,
      metadata: { orderId, paymentId },
    });
  }

  /**
   * Process Refund
   * 
   * Requirement 12.1, 12.2, 12.4
   */
  async processRefund(paymentId: string, reason: string, adminId: string, ipAddress: string) {
    const payment = await this.prisma.payment.findUnique({
      where: { id: paymentId },
      include: { order: true },
    });

    if (!payment || payment.status !== 'completed') throw new Error('Payment not eligible for refund');

    // Perform Stripe refund if applicable
    if (payment.method === 'credit_card' && payment.transactionId) {
      await stripe.refunds.create({
        payment_intent: payment.transactionId,
        reason: 'requested_by_customer',
      });
    }

    await this.prisma.$transaction([
      this.prisma.payment.update({
        where: { id: paymentId },
        data: { status: 'refunded' },
      }),
      this.prisma.order.update({
        where: { id: payment.orderId },
        data: { status: 'refunded', paymentStatus: 'refunded' },
      }),
    ]);

    await logAuditEvent({
      userId: adminId,
      ipAddress,
      eventType: 'data_modification',
      action: 'process_refund',
      resource: 'payment',
      result: 'success',
      metadata: { paymentId, orderId: payment.orderId, reason },
    });
  }
}
