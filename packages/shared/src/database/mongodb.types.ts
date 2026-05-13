/**
 * MongoDB Types
 *
 * Type definitions for MongoDB collections and documents
 */

import { ObjectId } from 'mongodb';

/**
 * Audit Event Types
 * Categorizes different types of events that should be logged
 */
export type AuditEventType =
  | 'authentication'      // Login, logout, registration
  | 'authorization'       // Permission checks, access denials
  | 'data_access'        // Reading personal data
  | 'data_modification'  // Creating, updating, deleting data
  | 'payment'            // Payment transactions, refunds
  | 'security_event';    // Security alerts, anomalies

/**
 * Audit Event Result
 * Indicates whether the operation succeeded or failed
 */
export type AuditEventResult = 'success' | 'failure';

/**
 * Audit Log Document
 * Structure of documents stored in the audit_logs collection
 *
 * Satisfies requirements 14.1-14.5:
 * - Records authentication events (14.1)
 * - Records personal data access/modification (14.2)
 * - Records transactions and refunds (14.3)
 * - Records authorization failures and security events (14.4)
 * - Includes timestamp, userId, operation type, IP address, and result (14.5)
 */
export interface AuditLogDocument {
  _id?: ObjectId;

  // Core fields (Requirement 14.5)
  timestamp: Date;
  userId?: string | undefined;   // Optional - some events may not have a user (e.g., failed login)
  ipAddress: string;
  eventType: AuditEventType;
  action: string;            // Specific action taken (e.g., "login", "create_order", "update_profile")
  resource: string;          // Resource affected (e.g., "user", "order", "payment")
  result: AuditEventResult;

  // Additional context
  userAgent?: string | undefined;   // Browser/client information
  requestId?: string | undefined;   // Correlation ID for request tracking
  sessionId?: string | undefined;   // Session identifier

  // Event-specific metadata
  metadata?: {
    // For authentication events
    email?: string;
    role?: string;
    failureReason?: string;

    // For data access/modification
    resourceId?: string;
    changes?: Record<string, any>;
    previousValues?: Record<string, any>;

    // For payment events
    orderId?: string;
    paymentId?: string;
    amount?: number;
    currency?: string;
    paymentMethod?: string;

    // For authorization events
    requiredPermission?: string;
    denialReason?: string;

    // For security events
    anomalyType?: string;
    severity?: 'low' | 'medium' | 'high' | 'critical';

    // Additional custom fields
    [key: string]: any;
  };

  // Error information (for failed operations)
  errorMessage?: string | undefined;
  errorCode?: string | undefined;

  // Retention metadata
  expiresAt?: Date | undefined;   // For automatic cleanup (TTL index)
}

/**
 * Audit Query Parameters
 * Used for filtering and searching audit logs
 */
export interface AuditQuery {
  // Time range
  startDate?: Date;
  endDate?: Date;

  // Filters
  userId?: string;
  eventType?: AuditEventType;
  action?: string;
  resource?: string;
  result?: AuditEventResult;
  ipAddress?: string;

  // Pagination
  page?: number;
  limit?: number;

  // Sorting
  sortBy?: 'timestamp' | 'userId' | 'eventType';
  sortOrder?: 'asc' | 'desc';
}

/**
 * Audit Log Statistics
 * Aggregated statistics for audit logs
 */
export interface AuditLogStats {
  totalEvents: number;
  successCount: number;
  failureCount: number;
  eventsByType: Record<AuditEventType, number>;
  topUsers: Array<{ userId: string; count: number }>;
  topActions: Array<{ action: string; count: number }>;
}
