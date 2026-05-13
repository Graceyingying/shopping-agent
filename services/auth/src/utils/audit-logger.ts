/**
 * Audit Logger
 *
 * Helper utility for logging audit events to MongoDB
 * Requirement 14.1: Log login events to audit log
 */

import { getAuditLogsCollection } from '@secure-shopping/shared/database';
import type { AuditLogDocument, AuditEventType, AuditEventResult } from '@secure-shopping/shared/database';

/**
 * Log an audit event
 *
 * Requirements:
 * - 14.1: Record authentication events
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
  sessionId?: string | undefined;
  metadata?: any;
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
      sessionId: event.sessionId,
      metadata: event.metadata,
      errorMessage: event.errorMessage,
      errorCode: event.errorCode,
    };

    await collection.insertOne(auditLog);
  } catch (error) {
    // Log to console but don't throw - audit logging should not break the main flow
    console.error('[AuditLogger] Failed to log audit event:', error);
  }
}

/**
 * Log successful login event
 *
 * @param userId - User ID
 * @param email - User email
 * @param role - User role
 * @param ipAddress - Client IP address
 * @param userAgent - Client user agent
 * @param requestId - Request ID
 * @param sessionId - Session ID
 */
export async function logLoginSuccess(
  userId: string,
  email: string,
  role: string,
  ipAddress: string,
  userAgent?: string,
  requestId?: string,
  sessionId?: string
): Promise<void> {
  await logAuditEvent({
    userId,
    ipAddress,
    eventType: 'authentication',
    action: 'login',
    resource: 'user',
    result: 'success',
    userAgent,
    requestId,
    sessionId,
    metadata: {
      email,
      role,
    },
  });
}

/**
 * Log failed login event
 *
 * @param email - User email (if provided)
 * @param ipAddress - Client IP address
 * @param failureReason - Reason for failure
 * @param userAgent - Client user agent
 * @param requestId - Request ID
 */
export async function logLoginFailure(
  email: string | undefined,
  ipAddress: string,
  failureReason: string,
  userAgent?: string,
  requestId?: string
): Promise<void> {
  await logAuditEvent({
    ipAddress,
    eventType: 'authentication',
    action: 'login',
    resource: 'user',
    result: 'failure',
    userAgent,
    requestId,
    metadata: {
      email,
      failureReason,
    },
    errorMessage: failureReason,
  });
}

/**
 * Log account locked event
 *
 * @param userId - User ID
 * @param email - User email
 * @param ipAddress - Client IP address
 * @param lockedUntil - Lock expiration time
 * @param userAgent - Client user agent
 * @param requestId - Request ID
 */
export async function logAccountLocked(
  userId: string,
  email: string,
  ipAddress: string,
  lockedUntil: Date,
  userAgent?: string,
  requestId?: string
): Promise<void> {
  await logAuditEvent({
    userId,
    ipAddress,
    eventType: 'security_event',
    action: 'account_locked',
    resource: 'user',
    result: 'success',
    userAgent,
    requestId,
    metadata: {
      email,
      lockedUntil: lockedUntil.toISOString(),
      reason: 'Too many failed login attempts',
      severity: 'medium',
    },
  });
}

/**
 * Log logout event
 *
 * @param userId - User ID
 * @param ipAddress - Client IP address
 * @param userAgent - Client user agent
 * @param requestId - Request ID
 * @param sessionId - Session ID
 */
export async function logLogout(
  userId: string,
  ipAddress: string,
  userAgent?: string,
  requestId?: string,
  sessionId?: string
): Promise<void> {
  await logAuditEvent({
    userId,
    ipAddress,
    eventType: 'authentication',
    action: 'logout',
    resource: 'user',
    result: 'success',
    userAgent,
    requestId,
    sessionId,
  });
}

/**
 * Log token refresh event
 *
 * @param userId - User ID
 * @param ipAddress - Client IP address
 * @param userAgent - Client user agent
 * @param requestId - Request ID
 */
export async function logTokenRefresh(
  userId: string,
  ipAddress: string,
  userAgent?: string,
  requestId?: string
): Promise<void> {
  await logAuditEvent({
    userId,
    ipAddress,
    eventType: 'authentication',
    action: 'token_refresh',
    resource: 'token',
    result: 'success',
    userAgent,
    requestId,
  });
}

/**
 * Log failed token refresh event
 *
 * @param ipAddress - Client IP address
 * @param failureReason - Reason for failure
 * @param userAgent - Client user agent
 * @param requestId - Request ID
 */
export async function logTokenRefreshFailure(
  ipAddress: string,
  failureReason: string,
  userAgent?: string,
  requestId?: string
): Promise<void> {
  await logAuditEvent({
    ipAddress,
    eventType: 'authentication',
    action: 'token_refresh',
    resource: 'token',
    result: 'failure',
    userAgent,
    requestId,
    errorMessage: failureReason,
  });
}

/**
 * Log password reset request event (forgot password)
 *
 * @param email - User email
 * @param ipAddress - Client IP address
 * @param userAgent - Client user agent
 * @param requestId - Request ID
 */
export async function logPasswordResetRequest(
  email: string,
  ipAddress: string,
  userAgent?: string,
  requestId?: string
): Promise<void> {
  await logAuditEvent({
    ipAddress,
    eventType: 'security_event',
    action: 'password_reset_request',
    resource: 'user',
    result: 'success',
    userAgent,
    requestId,
    metadata: {
      email,
    },
  });
}

/**
 * Log successful password reset event
 *
 * @param userId - User ID
 * @param ipAddress - Client IP address
 * @param userAgent - Client user agent
 * @param requestId - Request ID
 */
export async function logPasswordResetSuccess(
  userId: string,
  ipAddress: string,
  userAgent?: string,
  requestId?: string
): Promise<void> {
  await logAuditEvent({
    userId,
    ipAddress,
    eventType: 'security_event',
    action: 'password_reset',
    resource: 'user',
    result: 'success',
    userAgent,
    requestId,
    metadata: {
      sessionsInvalidated: true,
    },
  });
}

/**
 * Log failed password reset event
 *
 * @param ipAddress - Client IP address
 * @param failureReason - Reason for failure
 * @param userAgent - Client user agent
 * @param requestId - Request ID
 */
export async function logPasswordResetFailure(
  ipAddress: string,
  failureReason: string,
  userAgent?: string,
  requestId?: string
): Promise<void> {
  await logAuditEvent({
    ipAddress,
    eventType: 'security_event',
    action: 'password_reset',
    resource: 'user',
    result: 'failure',
    userAgent,
    requestId,
    errorMessage: failureReason,
  });
}

// ─── Re-authentication (Step-Up) Audit Events ────────────────────────────────

/**
 * Log a successful admin re-authentication (step-up) event
 *
 * Requirement 2.5: Log re-authentication events
 *
 * @param userId - Admin user ID
 * @param ipAddress - Client IP address
 * @param userAgent - Client user agent
 * @param requestId - Request ID
 */
export async function logReAuthSuccess(
  userId: string,
  ipAddress: string,
  userAgent?: string,
  requestId?: string
): Promise<void> {
  await logAuditEvent({
    userId,
    ipAddress,
    eventType: 'authentication',
    action: 're_authenticate',
    resource: 'user',
    result: 'success',
    userAgent,
    requestId,
    metadata: {
      stepUp: true,
    },
  });
}

/**
 * Log a failed admin re-authentication (step-up) attempt
 *
 * Requirement 2.5: Log re-authentication events
 *
 * @param userId - Admin user ID (if known)
 * @param ipAddress - Client IP address
 * @param failureReason - Reason for failure
 * @param userAgent - Client user agent
 * @param requestId - Request ID
 */
export async function logReAuthFailure(
  userId: string | undefined,
  ipAddress: string,
  failureReason: string,
  userAgent?: string,
  requestId?: string
): Promise<void> {
  await logAuditEvent({
    userId,
    ipAddress,
    eventType: 'authentication',
    action: 're_authenticate',
    resource: 'user',
    result: 'failure',
    userAgent,
    requestId,
    metadata: {
      stepUp: true,
      failureReason,
    },
    errorMessage: failureReason,
  });
}

/**
 * Log when a step-up token is used to access a sensitive operation
 *
 * Requirement 2.5: Log step-up token usage
 *
 * @param userId - Admin user ID
 * @param ipAddress - Client IP address
 * @param sensitiveOperation - Description of the sensitive operation being performed
 * @param userAgent - Client user agent
 * @param requestId - Request ID
 */
export async function logStepUpTokenUsed(
  userId: string,
  ipAddress: string,
  sensitiveOperation: string,
  userAgent?: string,
  requestId?: string
): Promise<void> {
  await logAuditEvent({
    userId,
    ipAddress,
    eventType: 'authorization',
    action: 'step_up_token_used',
    resource: sensitiveOperation,
    result: 'success',
    userAgent,
    requestId,
    metadata: {
      stepUp: true,
      sensitiveOperation,
    },
  });
}
