/**
 * Order Service Audit Logger
 *
 * Mirrors the pattern from product service.
 */

import { getAuditLogsCollection } from '@secure-shopping/shared/database';
import type { AuditLogDocument, AuditEventType, AuditEventResult } from '@secure-shopping/shared/database';

export async function logAuditEvent(event: {
  userId?: string;
  ipAddress: string;
  eventType: AuditEventType;
  action: string;
  resource: string;
  result: AuditEventResult;
  userAgent?: string;
  requestId?: string;
  metadata?: Record<string, unknown>;
  errorMessage?: string;
  errorCode?: string;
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
    console.error('[OrderAuditLogger] Failed to log audit event:', error);
  }
}
