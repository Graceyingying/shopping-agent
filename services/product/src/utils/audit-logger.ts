/**
 * Product Service Audit Logger
 *
 * Helper utility for logging audit events to MongoDB
 * Requirement 14.2: Log personal data access/modification
 * Requirement 14.3: Log transactions and operations
 */

import { getAuditLogsCollection } from '@secure-shopping/shared/database';
import type { AuditLogDocument, AuditEventType, AuditEventResult } from '@secure-shopping/shared/database';

/**
 * Log an audit event
 *
 * Requirements:
 * - 14.2: Record data modification events
 * - 14.5: Include timestamp, userId, operation type, IP address, and result
 *
 * @param event - Audit event data
 */
export async function logAuditEvent(event: {
  userId?: string | undefined;
  ipAddress: string;
  eventType: AuditEventType;
  action: string;
  resource: string;
  result: AuditEventResult;
  userAgent?: string | undefined;
  requestId?: string | undefined;
  metadata?: Record<string, unknown>;
  errorMessage?: string | undefined;
  errorCode?: string | undefined;
}): Promise<void> {
  try {
    const collection = getAuditLogsCollection();

    const auditLog: AuditLogDocument = {
      timestamp: new Date(),
      userId: event.userId,
      ipAddress: event.ipAddress,
      eventType: event.eventType,
      action: event.action,
      resource: event.resource,
      result: event.result,
      userAgent: event.userAgent,
      requestId: event.requestId,
      metadata: event.metadata,
      errorMessage: event.errorMessage,
      errorCode: event.errorCode,
    };

    await collection.insertOne(auditLog);
  } catch (error) {
    // Log to console but don't throw - audit logging should not break the main flow
    console.error('[ProductAuditLogger] Failed to log audit event:', error);
  }
}

/**
 * Log product creation event
 *
 * Requirement 8.5: Record product modification history to Audit_Log
 *
 * @param sellerId - Seller user ID
 * @param productId - Created product ID
 * @param productName - Product name
 * @param ipAddress - Client IP address
 * @param userAgent - Client user agent
 * @param requestId - Request ID
 */
export async function logProductCreated(
  sellerId: string,
  productId: string,
  productName: string,
  ipAddress: string,
  userAgent?: string,
  requestId?: string
): Promise<void> {
  await logAuditEvent({
    userId: sellerId,
    ipAddress,
    eventType: 'data_modification',
    action: 'create_product',
    resource: 'product',
    result: 'success',
    userAgent,
    requestId,
    metadata: {
      productId,
      productName,
    },
  });
}

/**
 * Log product creation failure event
 *
 * @param sellerId - Seller user ID (if known)
 * @param ipAddress - Client IP address
 * @param failureReason - Reason for failure
 * @param userAgent - Client user agent
 * @param requestId - Request ID
 */
export async function logProductCreationFailed(
  sellerId: string | undefined,
  ipAddress: string,
  failureReason: string,
  userAgent?: string,
  requestId?: string
): Promise<void> {
  await logAuditEvent({
    userId: sellerId,
    ipAddress,
    eventType: 'data_modification',
    action: 'create_product',
    resource: 'product',
    result: 'failure',
    userAgent,
    requestId,
    errorMessage: failureReason,
    errorCode: 'PRODUCT_CREATION_FAILED',
  });
}
