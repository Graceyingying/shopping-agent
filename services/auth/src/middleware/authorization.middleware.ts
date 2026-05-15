/**
 * Authorization Middleware
 *
 * Express middleware for role-based access control (RBAC) and resource ownership checks.
 *
 * Requirements:
 * - 2.1: Support three roles: buyer, seller, admin
 * - 2.2: Validate user role permissions when accessing resources
 * - 2.3: Deny buyers from accessing other buyers' orders
 * - 2.4: Deny sellers from modifying other sellers' products
 * - 2.6: Log all authorization failure events to Audit_Log
 *
 * This middleware:
 * 1. Validates JWT access token from Authorization header
 * 2. Checks user role against required roles (requireRole)
 * 3. Checks resource ownership for buyer/seller resources (requireOwnership)
 * 4. Logs all authorization failures to the audit log
 * 5. Returns 403 Forbidden without leaking resource existence information
 */

import type { Request, Response, NextFunction } from 'express';
import { TokenGenerator } from '../utils/token-generator.js';
import type { JWTPayload } from '../utils/token-generator.js';
import { logAuditEvent } from '../utils/audit-logger.js';

// ─── Types ────────────────────────────────────────────────────────────────────

/**
 * Supported user roles (Requirement 2.1)
 */
export type UserRole = 'buyer' | 'seller' | 'admin';

/**
 * Authenticated user attached to the request object
 */
export interface AuthenticatedUser {
  userId: string;
  role: UserRole;
  email: string;
}

/**
 * Extend Express Request to include authenticated user
 */
declare global {
  namespace Express {
    interface Request {
      user?: AuthenticatedUser;
    }
  }
}

/**
 * Options for the requireOwnership middleware
 */
export interface OwnershipOptions {
  /**
   * Function to extract the resource owner ID from the request.
   * Return null/undefined if the resource does not exist (middleware will return 403).
   */
  getResourceOwnerId: (req: Request) => string | null | undefined | Promise<string | null | undefined>;

  /**
   * Human-readable resource name for audit logging (e.g. "order", "product")
   */
  resourceName: string;
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

/**
 * Extract the client IP address from the request.
 * Respects the X-Forwarded-For header for requests behind a proxy.
 */
function extractIpAddress(req: Request): string {
  return (
    (req.headers['x-forwarded-for'] as string)?.split(',')[0]?.trim() ||
    req.socket?.remoteAddress ||
    'unknown'
  );
}

/**
 * Send a 403 Forbidden response and log the authorization failure.
 *
 * We always return 403 (not 404) to avoid leaking whether a resource exists
 * (Requirement 15.2 / design error-handling strategy).
 */
async function denyAccess(
  req: Request,
  res: Response,
  reason: string,
  action: string,
  resource: string,
  userId?: string
): Promise<void> {
  const ipAddress = extractIpAddress(req);

  // Log authorization failure (Requirement 2.6)
  await logAuditEvent({
    ...(userId !== undefined ? { userId } : {}),
    ipAddress,
    eventType: 'authorization',
    action,
    resource,
    result: 'failure',
    ...(req.headers['user-agent'] !== undefined ? { userAgent: req.headers['user-agent'] } : {}),
    ...(req.headers['x-request-id'] !== undefined ? { requestId: req.headers['x-request-id'] as string } : {}),
    metadata: {
      reason,
      path: req.path,
      method: req.method,
    },
    errorMessage: reason,
    errorCode: 'AUTHORIZATION_DENIED',
  });

  res.status(403).json({
    error: {
      code: 'FORBIDDEN',
      message: 'Access denied',
      timestamp: new Date().toISOString(),
      requestId: req.headers['x-request-id'] || 'unknown',
    },
  });
}

// ─── Middleware: authenticate ─────────────────────────────────────────────────

/**
 * Authenticate middleware
 *
 * Validates the JWT access token from the Authorization header and attaches
 * the decoded user payload to `req.user`.
 *
 * Returns 401 if the token is missing or invalid.
 * This middleware must run before requireRole or requireOwnership.
 *
 * Usage:
 * ```typescript
 * router.get('/protected', authenticate, requireRole(['admin']), handler);
 * ```
 */
export async function authenticate(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const authHeader = req.headers.authorization;

    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      res.status(401).json({
        error: {
          code: 'UNAUTHORIZED',
          message: 'Authentication required',
          timestamp: new Date().toISOString(),
          requestId: req.headers['x-request-id'] || 'unknown',
        },
      });
      return;
    }

    const token = authHeader.slice(7); // Remove "Bearer " prefix

    const payload: JWTPayload = TokenGenerator.verifyAccessToken(token);

    req.user = {
      userId: payload.userId,
      role: payload.role as UserRole,
      email: payload.email,
    };

    next();
  } catch (_error) {
    res.status(401).json({
      error: {
        code: 'UNAUTHORIZED',
        message: 'Authentication required',
        timestamp: new Date().toISOString(),
        requestId: req.headers['x-request-id'] || 'unknown',
      },
    });
  }
}

// ─── Middleware: requireRole ──────────────────────────────────────────────────

/**
 * Role-based access control middleware factory (Requirement 2.2)
 *
 * Returns a middleware that allows only users whose role is in `allowedRoles`.
 * Requires `authenticate` to have run first (i.e. `req.user` must be set).
 *
 * Authorization failures are logged to the audit log (Requirement 2.6).
 *
 * Usage:
 * ```typescript
 * // Only admins can access this route
 * router.delete('/users/:id', authenticate, requireRole(['admin']), handler);
 *
 * // Buyers and sellers can access this route
 * router.get('/products', authenticate, requireRole(['buyer', 'seller', 'admin']), handler);
 * ```
 *
 * @param allowedRoles - Array of roles that are permitted to access the route
 */
export function requireRole(allowedRoles: UserRole[]) {
  return async function roleMiddleware(
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    // If authenticate middleware was not applied, treat as unauthenticated
    if (!req.user) {
      res.status(401).json({
        error: {
          code: 'UNAUTHORIZED',
          message: 'Authentication required',
          timestamp: new Date().toISOString(),
          requestId: req.headers['x-request-id'] || 'unknown',
        },
      });
      return;
    }

    const { userId, role } = req.user;

    // Check if the user's role is in the allowed list (Requirement 2.2)
    if (!allowedRoles.includes(role)) {
      await denyAccess(
        req,
        res,
        `Role '${role}' is not authorized. Required: [${allowedRoles.join(', ')}]`,
        `${req.method.toLowerCase()}_${req.path.replace(/\//g, '_').replace(/^_/, '')}`,
        req.path,
        userId
      );
      return;
    }

    next();
  };
}

// ─── Middleware: requireOwnership ─────────────────────────────────────────────

/**
 * Resource ownership middleware factory (Requirements 2.3, 2.4)
 *
 * Returns a middleware that verifies the authenticated user owns the requested
 * resource. Admin users bypass the ownership check.
 *
 * - Buyers are denied access to other buyers' orders (Requirement 2.3)
 * - Sellers are denied from modifying other sellers' products (Requirement 2.4)
 *
 * Authorization failures are logged to the audit log (Requirement 2.6).
 *
 * IMPORTANT: When the resource is not found, this middleware returns 403 (not 404)
 * to avoid leaking information about resource existence (Requirement 15.2).
 *
 * Requires `authenticate` to have run first (i.e. `req.user` must be set).
 *
 * Usage:
 * ```typescript
 * // Ensure buyer can only access their own orders
 * router.get(
 *   '/orders/:orderId',
 *   authenticate,
 *   requireOwnership({
 *     resourceName: 'order',
 *     getResourceOwnerId: async (req) => {
 *       const order = await orderService.findById(req.params.orderId);
 *       return order?.buyerId ?? null;
 *     },
 *   }),
 *   handler
 * );
 * ```
 *
 * @param options - Ownership check configuration
 */
export function requireOwnership(options: OwnershipOptions) {
  return async function ownershipMiddleware(
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    // If authenticate middleware was not applied, treat as unauthenticated
    if (!req.user) {
      res.status(401).json({
        error: {
          code: 'UNAUTHORIZED',
          message: 'Authentication required',
          timestamp: new Date().toISOString(),
          requestId: req.headers['x-request-id'] || 'unknown',
        },
      });
      return;
    }

    const { userId, role } = req.user;

    // Admin users bypass ownership checks
    if (role === 'admin') {
      return next();
    }

    try {
      // Resolve the resource owner ID
      const ownerId = await options.getResourceOwnerId(req);

      // Resource not found — return 403 to avoid leaking existence (Requirement 15.2)
      if (ownerId === null || ownerId === undefined) {
        await denyAccess(
          req,
          res,
          `Resource '${options.resourceName}' not found or access denied`,
          `access_${options.resourceName}`,
          options.resourceName,
          userId
        );
        return;
      }

      // Check ownership (Requirements 2.3, 2.4)
      if (ownerId !== userId) {
        await denyAccess(
          req,
          res,
          `User '${userId}' does not own ${options.resourceName}. Owner: '${ownerId}'`,
          `access_${options.resourceName}`,
          options.resourceName,
          userId
        );
        return;
      }

      next();
    } catch (error) {
      // Unexpected error during ownership resolution — deny access and log
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      console.error(`[AuthorizationMiddleware] Error resolving ownership for ${options.resourceName}:`, error);

      await denyAccess(
        req,
        res,
        `Error resolving ownership: ${errorMessage}`,
        `access_${options.resourceName}`,
        options.resourceName,
        userId
      );
    }
  };
}
