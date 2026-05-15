/**
 * Auth Routes
 *
 * Defines API endpoints for authentication
 */

import { Router } from 'express';
import type { Request, Response, NextFunction } from 'express';
import { AuthService } from '../services/auth.service.js';
import { authenticate, requireRole } from '../middleware/authorization.middleware.js';

export interface AuthRouterConfig {
  /** Whether to set the Secure flag on session cookies. Defaults to NODE_ENV === 'production'. */
  secureCookies?: boolean;
}

/** Extract client IP from request */
function getIpAddress(req: Request): string {
  return (
    (req.headers['x-forwarded-for'] as string)?.split(',')[0]?.trim() ||
    req.socket.remoteAddress ||
    'unknown'
  );
}

/** Extract optional string header value */
function getOptionalHeader(req: Request, name: string): string | undefined {
  const val = req.headers[name];
  if (Array.isArray(val)) return val[0];
  return val;
}

export function createAuthRouter(authService: AuthService, config?: AuthRouterConfig): Router {
  const router = Router();
  const secureCookies = config?.secureCookies ?? process.env.NODE_ENV === 'production';

  /** Shared cookie options used for both set and clear operations */
  const sessionCookieOptions = {
    httpOnly: true,
    secure: secureCookies,
    sameSite: 'strict' as const,
    path: '/',
  };

  /** Cookie name — intentionally opaque to avoid revealing session semantics */
  const SESSION_COOKIE_NAME = 'sid';

  /**
   * POST /api/auth/register
   *
   * Register a new user
   *
   * Request body:
   * - email: string
   * - password: string
   * - name: string
   * - role: 'buyer' | 'seller'
   *
   * Response:
   * - 201: { userId: string, message: string }
   * - 400: { error: { code: string, message: string } }
   * - 409: { error: { code: string, message: string } }
   */
  router.post('/register', async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { email, password, name, role } = req.body;

      // Validate required fields
      if (!email || !password || !name || !role) {
        res.status(400).json({
          error: {
            code: 'MISSING_FIELDS',
            message: 'Email, password, name, and role are required',
            timestamp: new Date().toISOString(),
            requestId: req.headers['x-request-id'] || 'unknown',
          },
        });
        return;
      }

      const result = await authService.register({
        email,
        password,
        name,
        role,
      });

      res.status(201).json(result);
    } catch (error) {
      // Handle specific errors
      if (error instanceof Error) {
        if (error.message.includes('already exists')) {
          res.status(409).json({
            error: {
              code: 'USER_EXISTS',
              message: error.message,
              timestamp: new Date().toISOString(),
              requestId: req.headers['x-request-id'] || 'unknown',
            },
          });
          return;
        }

        const msg = error.message.toLowerCase();
        if (
          msg.includes('email') ||
          msg.includes('password') ||
          msg.includes('name') ||
          msg.includes('role')
        ) {
          res.status(400).json({
            error: {
              code: 'VALIDATION_ERROR',
              message: error.message,
              timestamp: new Date().toISOString(),
              requestId: req.headers['x-request-id'] || 'unknown',
            },
          });
          return;
        }
      }

      // Pass to error handler middleware
      next(error);
    }
  });

  /**
   * POST /api/auth/verify-email
   *
   * Verify email using verification token
   *
   * Request body:
   * - token: string
   *
   * Response:
   * - 200: { message: string }
   * - 400: { error: { code: string, message: string } }
   */
  router.post('/verify-email', async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { token } = req.body;

      if (!token) {
        res.status(400).json({
          error: {
            code: 'MISSING_TOKEN',
            message: 'Verification token is required',
            timestamp: new Date().toISOString(),
            requestId: req.headers['x-request-id'] || 'unknown',
          },
        });
        return;
      }

      await authService.verifyEmail(token);

      res.status(200).json({
        message: 'Email verified successfully',
      });
    } catch (error) {
      if (error instanceof Error) {
        if (error.message.includes('expired')) {
          res.status(400).json({
            error: {
              code: 'TOKEN_EXPIRED',
              message: error.message,
              timestamp: new Date().toISOString(),
              requestId: req.headers['x-request-id'] || 'unknown',
            },
          });
          return;
        }

        if (error.message.includes('already verified')) {
          res.status(409).json({
            error: {
              code: 'ALREADY_VERIFIED',
              message: error.message,
              timestamp: new Date().toISOString(),
              requestId: req.headers['x-request-id'] || 'unknown',
            },
          });
          return;
        }

        if (error.message.includes('Invalid')) {
          res.status(400).json({
            error: {
              code: 'INVALID_TOKEN',
              message: error.message,
              timestamp: new Date().toISOString(),
              requestId: req.headers['x-request-id'] || 'unknown',
            },
          });
          return;
        }
      }

      next(error);
    }
  });

  /**
   * POST /api/auth/resend-verification
   *
   * Resend verification email
   *
   * Request body:
   * - email: string
   *
   * Response:
   * - 200: { message: string }
   * - 400: { error: { code: string, message: string } }
   */
  router.post('/resend-verification', async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { email } = req.body;

      if (!email) {
        res.status(400).json({
          error: {
            code: 'MISSING_EMAIL',
            message: 'Email is required',
            timestamp: new Date().toISOString(),
            requestId: req.headers['x-request-id'] || 'unknown',
          },
        });
        return;
      }

      await authService.resendVerificationEmail(email);

      res.status(200).json({
        message: 'Verification email sent successfully',
      });
    } catch (error) {
      if (error instanceof Error) {
        res.status(400).json({
          error: {
            code: 'RESEND_FAILED',
            message: error.message,
            timestamp: new Date().toISOString(),
            requestId: req.headers['x-request-id'] || 'unknown',
          },
        });
        return;
      }

      next(error);
    }
  });

  /**
   * POST /api/auth/login
   *
   * Login user
   *
   * Requirements:
   * - 1.1: Validate email format
   * - 1.2: Validate password
   * - 1.6: Check account lock status
   * - 1.7: Generate JWT tokens and create session
   * - 14.1: Log login events
   *
   * Request body:
   * - email: string
   * - password: string
   *
   * Response:
   * - 200: { accessToken: string, refreshToken: string, sessionId: string, user: object }
   * - 400: { error: { code: string, message: string } }
   * - 401: { error: { code: string, message: string } }
   * - 403: { error: { code: string, message: string } }
   */
  router.post('/login', async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { email, password } = req.body;

      // Validate required fields
      if (!email || !password) {
        res.status(400).json({
          error: {
            code: 'MISSING_FIELDS',
            message: 'Email and password are required',
            timestamp: new Date().toISOString(),
            requestId: req.headers['x-request-id'] || 'unknown',
          },
        });
        return;
      }

      const ipAddress = getIpAddress(req);
      const userAgent = getOptionalHeader(req, 'user-agent');
      const requestId = getOptionalHeader(req, 'x-request-id');

      const result = await authService.login({
        email,
        password,
        ipAddress,
        ...(userAgent !== undefined ? { userAgent } : {}),
        ...(requestId !== undefined ? { requestId } : {}),
      });

      // Set session cookie (HttpOnly, Secure, SameSite)
      // Requirement 1.7, 16.5: Session security attributes
      res.cookie(SESSION_COOKIE_NAME, result.sessionId, {
        ...sessionCookieOptions,
        maxAge: 30 * 60 * 1000, // 30 minutes
      });

      res.status(200).json({
        accessToken: result.accessToken,
        refreshToken: result.refreshToken,
        user: result.user,
      });
    } catch (error) {
      if (error instanceof Error) {
        // Account locked
        if (error.message.includes('locked')) {
          res.status(403).json({
            error: {
              code: 'ACCOUNT_LOCKED',
              message: error.message,
              timestamp: new Date().toISOString(),
              requestId: req.headers['x-request-id'] || 'unknown',
            },
          });
          return;
        }

        // Email not verified
        if (error.message.includes('verify your email')) {
          res.status(403).json({
            error: {
              code: 'EMAIL_NOT_VERIFIED',
              message: error.message,
              timestamp: new Date().toISOString(),
              requestId: req.headers['x-request-id'] || 'unknown',
            },
          });
          return;
        }

        // Invalid credentials or validation errors
        if (error.message.includes('Invalid') || error.message.toLowerCase().includes('email')) {
          res.status(401).json({
            error: {
              code: 'INVALID_CREDENTIALS',
              message: error.message,
              timestamp: new Date().toISOString(),
              requestId: req.headers['x-request-id'] || 'unknown',
            },
          });
          return;
        }
      }

      // Pass to error handler middleware
      next(error);
    }
  });

  /**
   * POST /api/auth/refresh
   *
   * Refresh access token using refresh token
   *
   * Requirements:
   * - 1.7: Generate new Access Token using valid Refresh Token
   * - Task 3.3.2: Verify Refresh Token, generate new Access Token, log event
   *
   * Request body:
   * - refreshToken: string
   *
   * Response:
   * - 200: { accessToken: string }
   * - 400: { error: { code: string, message: string } }
   * - 401: { error: { code: string, message: string } }
   */
  router.post('/refresh', async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { refreshToken } = req.body;

      // Validate required field
      if (!refreshToken) {
        res.status(400).json({
          error: {
            code: 'MISSING_REFRESH_TOKEN',
            message: 'Refresh token is required',
            timestamp: new Date().toISOString(),
            requestId: req.headers['x-request-id'] || 'unknown',
          },
        });
        return;
      }

      const ipAddress = getIpAddress(req);
      const userAgent = getOptionalHeader(req, 'user-agent');
      const requestId = getOptionalHeader(req, 'x-request-id');

      const result = await authService.refreshToken({
        refreshToken,
        ipAddress,
        ...(userAgent !== undefined ? { userAgent } : {}),
        ...(requestId !== undefined ? { requestId } : {}),
      });

      res.status(200).json(result);
    } catch (error) {
      if (error instanceof Error) {
        // Token expired or invalid
        if (
          error.message.includes('expired') ||
          error.message.includes('Invalid') ||
          error.message.includes('revoked')
        ) {
          res.status(401).json({
            error: {
              code: 'INVALID_REFRESH_TOKEN',
              message: error.message,
              timestamp: new Date().toISOString(),
              requestId: req.headers['x-request-id'] || 'unknown',
            },
          });
          return;
        }

        // Email not verified
        if (error.message.includes('Email not verified')) {
          res.status(403).json({
            error: {
              code: 'EMAIL_NOT_VERIFIED',
              message: error.message,
              timestamp: new Date().toISOString(),
              requestId: req.headers['x-request-id'] || 'unknown',
            },
          });
          return;
        }

        // Account locked
        if (error.message.includes('locked')) {
          res.status(403).json({
            error: {
              code: 'ACCOUNT_LOCKED',
              message: error.message,
              timestamp: new Date().toISOString(),
              requestId: req.headers['x-request-id'] || 'unknown',
            },
          });
          return;
        }
      }

      // Pass to error handler middleware
      next(error);
    }
  });

  /**
   * POST /api/auth/logout
   *
   * Logout user
   *
   * Requirements:
   * - 16.3: Invalidate session and add refresh token to blacklist
   * - 14.1: Log logout event to audit log
   * - Task 3.4.1: Implement logout API
   *
   * Request body:
   * - refreshToken: string
   *
   * Response:
   * - 200: { message: string }
   * - 400: { error: { code: string, message: string } }
   */
  router.post('/logout', async (req: Request, res: Response): Promise<void> => {
    try {
      const { refreshToken } = req.body;

      // Validate required field
      if (!refreshToken) {
        // Clear session cookie even when refreshToken is missing (Requirement 16.3)
        res.clearCookie(SESSION_COOKIE_NAME, sessionCookieOptions);
        res.status(400).json({
          error: {
            code: 'MISSING_REFRESH_TOKEN',
            message: 'Refresh token is required',
            timestamp: new Date().toISOString(),
            requestId: req.headers['x-request-id'] || 'unknown',
          },
        });
        return;
      }

      // Get sessionId from cookie
      const sessionId = req.cookies?.[SESSION_COOKIE_NAME] as string | undefined;

      const ipAddress = getIpAddress(req);
      const userAgent = getOptionalHeader(req, 'user-agent');
      const requestId = getOptionalHeader(req, 'x-request-id');

      await authService.logout({
        refreshToken,
        ...(sessionId !== undefined ? { sessionId } : {}),
        ipAddress,
        ...(userAgent !== undefined ? { userAgent } : {}),
        ...(requestId !== undefined ? { requestId } : {}),
      });

      // Clear session cookie (Requirement 16.3)
      res.clearCookie(SESSION_COOKIE_NAME, sessionCookieOptions);

      res.status(200).json({
        message: 'Logout successful',
      });
    } catch (_error) {
      // Logout should always succeed from user perspective
      // Even if there's an error, clear the cookie and return success
      res.clearCookie(SESSION_COOKIE_NAME, sessionCookieOptions);

      res.status(200).json({
        message: 'Logout successful',
      });
    }
  });

  /**
   * POST /api/auth/forgot-password
   *
   * Initiate password reset flow
   *
   * Requirements:
   * - 16.4: Generate reset token with 1 hour expiry, send reset email
   *
   * Request body:
   * - email: string
   *
   * Response:
   * - 200: { message: string }  (always returns 200 to prevent email enumeration)
   */
  router.post('/forgot-password', async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { email } = req.body;

      if (!email) {
        res.status(400).json({
          error: {
            code: 'MISSING_EMAIL',
            message: 'Email is required',
            timestamp: new Date().toISOString(),
            requestId: req.headers['x-request-id'] || 'unknown',
          },
        });
        return;
      }

      const ipAddress = getIpAddress(req);
      const userAgent = getOptionalHeader(req, 'user-agent');
      const requestId = getOptionalHeader(req, 'x-request-id');

      await authService.forgotPassword({
        email,
        ipAddress,
        ...(userAgent !== undefined ? { userAgent } : {}),
        ...(requestId !== undefined ? { requestId } : {}),
      });

      // Always return 200 to prevent email enumeration
      res.status(200).json({
        message: 'If an account with that email exists, a password reset link has been sent.',
      });
    } catch (error) {
      next(error);
    }
  });

  /**
   * POST /api/auth/reset-password
   *
   * Reset password using reset token
   *
   * Requirements:
   * - 16.4: Validate token, update password, invalidate ALL sessions
   *
   * Request body:
   * - token: string
   * - newPassword: string
   *
   * Response:
   * - 200: { message: string }
   * - 400: { error: { code: string, message: string } }
   */
  router.post('/reset-password', async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { token, newPassword } = req.body;

      if (!token || !newPassword) {
        res.status(400).json({
          error: {
            code: 'MISSING_FIELDS',
            message: 'Token and new password are required',
            timestamp: new Date().toISOString(),
            requestId: req.headers['x-request-id'] || 'unknown',
          },
        });
        return;
      }

      const ipAddress = getIpAddress(req);
      const userAgent = getOptionalHeader(req, 'user-agent');
      const requestId = getOptionalHeader(req, 'x-request-id');

      await authService.resetPassword({
        token,
        newPassword,
        ipAddress,
        ...(userAgent !== undefined ? { userAgent } : {}),
        ...(requestId !== undefined ? { requestId } : {}),
      });

      // Clear session cookie since all sessions are now invalidated
      res.clearCookie(SESSION_COOKIE_NAME, sessionCookieOptions);

      res.status(200).json({
        message: 'Password reset successful. Please log in with your new password.',
      });
    } catch (error) {
      if (error instanceof Error) {
        if (error.message.includes('Invalid or expired')) {
          res.status(400).json({
            error: {
              code: 'INVALID_RESET_TOKEN',
              message: error.message,
              timestamp: new Date().toISOString(),
              requestId: req.headers['x-request-id'] || 'unknown',
            },
          });
          return;
        }

        // Password validation errors
        if (
          error.message.includes('Password must') ||
          error.message.includes('characters') ||
          error.message.includes('uppercase') ||
          error.message.includes('lowercase') ||
          error.message.includes('number') ||
          error.message.includes('special character')
        ) {
          res.status(400).json({
            error: {
              code: 'VALIDATION_ERROR',
              message: error.message,
              timestamp: new Date().toISOString(),
              requestId: req.headers['x-request-id'] || 'unknown',
            },
          });
          return;
        }
      }

      next(error);
    }
  });

  /**
   * POST /api/auth/re-authenticate
   *
   * Admin secondary (step-up) authentication
   *
   * Requirement 2.5: When an admin performs a sensitive operation, require secondary
   * identity verification.
   *
   * The admin must be already authenticated (valid JWT in Authorization header).
   * They provide their current password; on success a short-lived step-up token
   * (15 minutes, stored in Redis) is returned.
   *
   * Request body:
   * - password: string  (admin's current password)
   *
   * Response:
   * - 200: { stepUpToken: string, expiresIn: number }
   * - 400: { error: { code: string, message: string } }
   * - 401: { error: { code: string, message: string } }
   * - 403: { error: { code: string, message: string } }
   */
  router.post(
    '/re-authenticate',
    authenticate,
    requireRole(['admin']),
    async (req: Request, res: Response, next: NextFunction): Promise<void> => {
      try {
        const { password } = req.body;

        if (!password) {
          res.status(400).json({
            error: {
              code: 'MISSING_FIELDS',
              message: 'Password is required',
              timestamp: new Date().toISOString(),
              requestId: req.headers['x-request-id'] || 'unknown',
            },
          });
          return;
        }

        const ipAddress = getIpAddress(req);
        const userAgent = getOptionalHeader(req, 'user-agent');
        const requestId = getOptionalHeader(req, 'x-request-id');

        const result = await authService.reAuthenticate({
          password,
          userId: req.user!.userId,
          ipAddress,
          ...(userAgent !== undefined ? { userAgent } : {}),
          ...(requestId !== undefined ? { requestId } : {}),
        });

        res.status(200).json(result);
      } catch (error) {
        if (error instanceof Error) {
          if (error.message === 'Invalid credentials') {
            res.status(401).json({
              error: {
                code: 'INVALID_CREDENTIALS',
                message: 'Invalid password',
                timestamp: new Date().toISOString(),
                requestId: req.headers['x-request-id'] || 'unknown',
              },
            });
            return;
          }

          if (error.message.includes('only required for admin')) {
            res.status(403).json({
              error: {
                code: 'FORBIDDEN',
                message: error.message,
                timestamp: new Date().toISOString(),
                requestId: req.headers['x-request-id'] || 'unknown',
              },
            });
            return;
          }
        }

        next(error);
      }
    }
  );

  return router;
}
