/**
 * @secure-shopping/types
 *
 * Shared TypeScript type definitions for the Secure Shopping Agent Platform.
 * Add shared interfaces, enums, and type aliases here as the project grows.
 */

// ─── Common utility types ─────────────────────────────────────────────────────

/** Generic paginated response wrapper */
export interface PaginatedResponse<T> {
  data: T[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

/** Standard API error response */
export interface ApiErrorResponse {
  error: {
    code: string;
    message: string;
    details?: unknown;
    timestamp: string;
    requestId: string;
  };
}

/** Standard API success response */
export interface ApiSuccessResponse<T = void> {
  data?: T;
  message?: string;
}

// ─── Domain enums (mirrors Prisma enums for use outside the shared package) ──

export type UserRole = 'buyer' | 'seller' | 'admin';

export type OrderStatus =
  | 'pending_payment'
  | 'paid'
  | 'purchasing'
  | 'returning'
  | 'shipped_locally'
  | 'completed'
  | 'cancelled'
  | 'refunded'
  | 'out_of_stock';

export type PaymentStatus = 'pending' | 'completed' | 'failed' | 'refunded';

export type PaymentMethod =
  | 'stripe'
  | 'paypal'
  | 'ecpay'
  | 'newebpay'
  | 'linepay'
  | 'applepay';

export type ProductStatus = 'active' | 'inactive' | 'sold_out';

export type EscrowStatus = 'held' | 'released' | 'refunded';

export type RefundStatus = 'pending' | 'completed' | 'failed';
