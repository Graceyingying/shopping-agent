/**
 * Auth Service
 *
 * Handles user registration, login, and authentication logic
 */

import { PrismaClient } from '@secure-shopping/shared/database';
import crypto from 'crypto';
import { EmailValidator } from '../validators/email.validator.js';
import { PasswordValidator } from '../validators/password.validator.js';
import { PasswordHasher } from '../utils/password-hasher.js';
import { TokenGenerator } from '../utils/token-generator.js';
import { createSession, deleteSession, deleteUserSessions } from '@secure-shopping/shared/cache';
import { logLoginSuccess, logLoginFailure, logAccountLocked, logTokenRefresh, logTokenRefreshFailure, logLogout, logPasswordResetRequest, logPasswordResetSuccess, logPasswordResetFailure, logReAuthSuccess, logReAuthFailure } from '../utils/audit-logger.js';
import { addToBlacklist, isBlacklisted } from '../utils/token-blacklist.js';
import { createStepUpToken } from '../utils/step-up-token.js';
import { sendVerificationEmail, sendPasswordResetEmail } from '../utils/email.service.js';

export interface RegisterRequest {
  email: string;
  password: string;
  name: string;
  role: 'buyer' | 'seller';
}

export interface RegisterResponse {
  userId: string;
  message: string;
}

export interface LoginRequest {
  email: string;
  password: string;
  ipAddress: string;
  userAgent?: string;
  requestId?: string;
}

export interface LoginResponse {
  accessToken: string;
  refreshToken: string;
  sessionId: string;
  user: {
    id: string;
    email: string;
    name: string;
    role: string;
  };
}

export interface RefreshTokenRequest {
  refreshToken: string;
  ipAddress: string;
  userAgent?: string;
  requestId?: string;
}

export interface RefreshTokenResponse {
  accessToken: string;
}

export interface LogoutRequest {
  refreshToken: string;
  sessionId?: string;
  ipAddress: string;
  userAgent?: string;
  requestId?: string;
}

export interface ForgotPasswordRequest {
  email: string;
  ipAddress: string;
  userAgent?: string;
  requestId?: string;
}

export interface ResetPasswordRequest {
  token: string;
  newPassword: string;
  ipAddress: string;
  userAgent?: string;
  requestId?: string;
}

export interface ReAuthenticateRequest {
  /** The admin user's current password */
  password: string;
  /** User ID of the authenticated admin (from JWT) */
  userId: string;
  ipAddress: string;
  userAgent?: string;
  requestId?: string;
}

export interface ReAuthenticateResponse {
  /** Short-lived step-up token (15 minutes, stored in Redis) */
  stepUpToken: string;
  /** Token expiry in seconds from now */
  expiresIn: number;
}

/**
 * Account lock configuration
 * Requirement 1.6: Lock account after 5 failed attempts for 30 minutes
 */
const ACCOUNT_LOCK_CONFIG = {
  maxFailedAttempts: 5,
  lockDurationMinutes: 30,
};

/**
 * Password reset token configuration
 * Requirement 16.4: Reset token valid for 1 hour
 */
const PASSWORD_RESET_CONFIG = {
  tokenExpiryHours: 1,
  tokenBytes: 32, // 32 bytes = 64 hex chars
};

export class AuthService {
  private prisma: PrismaClient;
  private passwordHasher: PasswordHasher;

  constructor(prisma: PrismaClient, passwordHasher: PasswordHasher) {
    this.prisma = prisma;
    this.passwordHasher = passwordHasher;
  }

  /**
   * Register a new user
   *
   * Requirements:
   * - 1.1: Validate email format
   * - 1.2: Validate password complexity
   * - 6.4: Hash password using bcrypt
   * - 1.3: Generate verification token and send email
   *
   * @param data - Registration data
   * @returns Registration response with user ID and message
   * @throws Error if validation fails or user already exists
   */
  async register(data: RegisterRequest): Promise<RegisterResponse> {
    // Normalize email first so the same value is used for validation and DB operations
    const normalizedEmail = data.email?.toLowerCase().trim() ?? '';

    // Validate email format (Requirement 1.1)
    const emailValidation = EmailValidator.validate(normalizedEmail);
    if (!emailValidation.isValid) {
      throw new Error(emailValidation.error || 'Invalid email format');
    }

    // Validate password complexity (Requirement 1.2)
    const passwordValidation = PasswordValidator.validate(data.password);
    if (!passwordValidation.isValid) {
      throw new Error(passwordValidation.errors.join(', '));
    }

    // Validate name
    if (!data.name || data.name.trim().length === 0) {
      throw new Error('Name is required');
    }

    if (data.name.trim().length > 255) {
      throw new Error('Name must not exceed 255 characters');
    }

    // Validate role
    if (!['buyer', 'seller'].includes(data.role)) {
      throw new Error('Role must be either buyer or seller');
    }

    // Check if user already exists (use normalizedEmail)
    const existingUser = await this.prisma.user.findUnique({
      where: { email: normalizedEmail },
    });

    if (existingUser) {
      throw new Error('User with this email already exists');
    }

    // Hash password (Requirement 6.4)
    const passwordHash = await this.passwordHasher.hash(data.password);

    // Generate verification token (Requirement 1.3)
    const { token, expiresAt } = TokenGenerator.generateWithExpiry(24);

    // Create user with normalizedEmail
    const user = await this.prisma.user.create({
      data: {
        email: normalizedEmail,
        passwordHash,
        name: data.name.trim(),
        role: data.role,
        emailVerified: false,
        emailVerificationToken: token,
        emailVerificationExpires: expiresAt,
      },
    });

    // Send verification email (Requirement 1.3)
    try {
      await sendVerificationEmail(user.email, user.name, token);
    } catch (emailError) {
      // Log but don't fail registration — user can request resend
      console.error(`[AuthService] Failed to send verification email to ${user.email}:`, emailError);
    }

    return {
      userId: user.id,
      message: 'Registration successful. Please check your email to verify your account.',
    };
  }

  /**
   * Verify email using verification token
   *
   * Requirements:
   * - 1.4: Activate account within 24 hours
   * - 1.5: Reject expired tokens
   *
   * @param token - Email verification token
   * @throws Error if token is invalid or expired
   */
  async verifyEmail(token: string): Promise<void> {
    if (!token || typeof token !== 'string') {
      throw new Error('Invalid verification token');
    }

    // Find user with this token
    const user = await this.prisma.user.findUnique({
      where: {
        emailVerificationToken: token,
      },
    });

    if (!user) {
      throw new Error('Invalid verification token');
    }

    // Check if already verified
    if (user.emailVerified) {
      throw new Error('Email already verified');
    }

    // Check if token has expired (Requirement 1.5)
    if (!user.emailVerificationExpires || TokenGenerator.isExpired(user.emailVerificationExpires)) {
      throw new Error('Verification token has expired. Please request a new verification email.');
    }

    // Activate account (Requirement 1.4)
    await this.prisma.user.update({
      where: { id: user.id },
      data: {
        emailVerified: true,
        emailVerificationToken: null,
        emailVerificationExpires: null,
      },
    });
  }

  /**
   * Resend verification email
   *
   * @param email - User email
   * @throws Error if user not found or already verified
   */
  async resendVerificationEmail(email: string): Promise<void> {
    const user = await this.prisma.user.findUnique({
      where: { email: email.toLowerCase().trim() },
    });

    if (!user) {
      throw new Error('User not found');
    }

    if (user.emailVerified) {
      throw new Error('Email already verified');
    }

    // Generate new verification token
    const { token, expiresAt } = TokenGenerator.generateWithExpiry(24);

    await this.prisma.user.update({
      where: { id: user.id },
      data: {
        emailVerificationToken: token,
        emailVerificationExpires: expiresAt,
      },
    });

    // Send verification email
    try {
      await sendVerificationEmail(user.email, user.name, token);
    } catch (emailError) {
      console.error(`[AuthService] Failed to resend verification email to ${user.email}:`, emailError);
      throw new Error('Failed to send verification email. Please try again later.');
    }
  }

  /**
   * Login user
   *
   * Requirements:
   * - 1.1: Validate email format
   * - 1.2: Validate password
   * - 1.6: Check account lock status (5 failed attempts = 30 min lock)
   * - 1.7: Generate JWT Access Token and Refresh Token, Create Session
   * - 14.1: Log login events to audit log
   *
   * @param data - Login request data
   * @returns Login response with tokens and user info
   * @throws Error if validation fails, account is locked, or credentials are invalid
   */
  async login(data: LoginRequest): Promise<LoginResponse> {
    // Validate email format (Requirement 1.1)
    const emailValidation = EmailValidator.validate(data.email);
    if (!emailValidation.isValid) {
      await logLoginFailure(
        data.email,
        data.ipAddress,
        'Invalid email format',
        data.userAgent,
        data.requestId
      );
      throw new Error(emailValidation.error || 'Invalid email format');
    }

    // Find user by email (exclude soft-deleted accounts)
    const user = await this.prisma.user.findFirst({
      where: {
        email: data.email.toLowerCase().trim(),
        deletedAt: null,
      },
    });

    if (!user) {
      await logLoginFailure(
        data.email,
        data.ipAddress,
        'User not found',
        data.userAgent,
        data.requestId
      );
      throw new Error('Invalid email or password');
    }

    // Check if account is locked (Requirement 1.6)
    if (user.accountLockedUntil && user.accountLockedUntil > new Date()) {
      const lockTimeRemaining = Math.ceil(
        (user.accountLockedUntil.getTime() - Date.now()) / 1000 / 60
      );
      await logLoginFailure(
        data.email,
        data.ipAddress,
        `Account locked for ${lockTimeRemaining} more minutes`,
        data.userAgent,
        data.requestId
      );
      throw new Error(
        `Account is locked due to too many failed login attempts. Please try again in ${lockTimeRemaining} minutes.`
      );
    }

    // Verify password (Requirement 1.2)
    const isPasswordValid = await this.passwordHasher.verify(data.password, user.passwordHash);

    if (!isPasswordValid) {
      // Increment failed login attempts
      const newFailedAttempts = user.failedLoginAttempts + 1;
      let accountLockedUntil: Date | null = null;

      // Lock account if max attempts reached (Requirement 1.6)
      if (newFailedAttempts >= ACCOUNT_LOCK_CONFIG.maxFailedAttempts) {
        accountLockedUntil = new Date();
        accountLockedUntil.setMinutes(
          accountLockedUntil.getMinutes() + ACCOUNT_LOCK_CONFIG.lockDurationMinutes
        );

        await logAccountLocked(
          user.id,
          user.email,
          data.ipAddress,
          accountLockedUntil,
          data.userAgent,
          data.requestId
        );
      }

      await this.prisma.user.update({
        where: { id: user.id },
        data: {
          failedLoginAttempts: newFailedAttempts,
          accountLockedUntil,
        },
      });

      await logLoginFailure(
        data.email,
        data.ipAddress,
        'Invalid password',
        data.userAgent,
        data.requestId
      );

      if (accountLockedUntil) {
        throw new Error(
          `Too many failed login attempts. Account locked for ${ACCOUNT_LOCK_CONFIG.lockDurationMinutes} minutes.`
        );
      }

      throw new Error('Invalid email or password');
    }

    // Check if email is verified (admin bypasses this requirement)
    if (!user.emailVerified && user.role !== 'admin') {
      await logLoginFailure(
        data.email,
        data.ipAddress,
        'Email not verified',
        data.userAgent,
        data.requestId
      );
      throw new Error('Please verify your email before logging in');
    }

    // Reset failed login attempts on successful login
    await this.prisma.user.update({
      where: { id: user.id },
      data: {
        failedLoginAttempts: 0,
        accountLockedUntil: null,
      },
    });

    // Generate JWT tokens (Requirement 1.7)
    const accessToken = TokenGenerator.generateAccessToken(user.id, user.role, user.email);
    const refreshToken = TokenGenerator.generateRefreshToken(user.id);

    // Create session in Redis (Requirement 1.7)
    const { sessionId } = await createSession(
      user.id,
      user.role,
      data.ipAddress,
      data.userAgent
    );

    // Log successful login (Requirement 14.1)
    await logLoginSuccess(
      user.id,
      user.email,
      user.role,
      data.ipAddress,
      data.userAgent,
      data.requestId,
      sessionId
    );

    return {
      accessToken,
      refreshToken,
      sessionId,
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        role: user.role,
      },
    };
  }

  /**
   * Refresh access token using refresh token
   *
   * Requirements:
   * - 1.7: Generate new Access Token using valid Refresh Token
   * - Task 3.3.2: Verify Refresh Token, generate new Access Token, log event
   * - Task 3.4.1: Check refresh token blacklist before accepting
   *
   * @param data - Refresh token request data
   * @returns New access token
   * @throws Error if refresh token is invalid or expired
   */
  async refreshToken(data: RefreshTokenRequest): Promise<RefreshTokenResponse> {
    try {
      // Verify refresh token (Requirement 1.7)
      const decoded = TokenGenerator.verifyRefreshToken(data.refreshToken);

      // Check if token is blacklisted (Task 3.4.1)
      const blacklisted = await isBlacklisted(decoded.jti);
      if (blacklisted) {
        await logTokenRefreshFailure(
          data.ipAddress,
          'Refresh token has been revoked',
          data.userAgent,
          data.requestId
        );
        throw new Error('Refresh token has been revoked');
      }

      // Get user from database
      const user = await this.prisma.user.findUnique({
        where: { id: decoded.userId },
      });

      if (!user) {
        await logTokenRefreshFailure(
          data.ipAddress,
          'User not found',
          data.userAgent,
          data.requestId
        );
        throw new Error('Invalid refresh token');
      }

      // Check if user is still active (not deleted)
      if (user.deletedAt) {
        await logTokenRefreshFailure(
          data.ipAddress,
          'User account deleted',
          data.userAgent,
          data.requestId
        );
        throw new Error('Invalid refresh token');
      }

      // Check if email is verified (admin bypasses this requirement)
      if (!user.emailVerified && user.role !== 'admin') {
        await logTokenRefreshFailure(
          data.ipAddress,
          'Email not verified',
          data.userAgent,
          data.requestId
        );
        throw new Error('Email not verified');
      }

      // Check if account is locked
      if (user.accountLockedUntil && user.accountLockedUntil > new Date()) {
        await logTokenRefreshFailure(
          data.ipAddress,
          'Account locked',
          data.userAgent,
          data.requestId
        );
        throw new Error('Account is locked');
      }

      // Generate new access token (Task 3.3.2)
      const accessToken = TokenGenerator.generateAccessToken(user.id, user.role, user.email);

      // Log token refresh event (Task 3.3.2)
      await logTokenRefresh(
        user.id,
        data.ipAddress,
        data.userAgent,
        data.requestId
      );

      return {
        accessToken,
      };
    } catch (error) {
      // If it's a token verification error, log it
      if (error instanceof Error &&
          (error.message.includes('expired') || error.message.includes('Invalid'))) {
        await logTokenRefreshFailure(
          data.ipAddress,
          error.message,
          data.userAgent,
          data.requestId
        );
      }
      throw error;
    }
  }

  /**
   * Logout user
   *
   * Requirements:
   * - 16.3: Invalidate session and add refresh token to blacklist
   * - 14.1: Log logout event to audit log
   * - Task 3.4.1: Implement logout API
   *
   * @param data - Logout request data
   * @throws Error if refresh token is invalid
   */
  async logout(data: LogoutRequest): Promise<void> {
    try {
      // Verify refresh token to get user ID and token ID
      const decoded = TokenGenerator.verifyRefreshToken(data.refreshToken);

      // Delete session from Redis if sessionId provided (Requirement 16.3)
      if (data.sessionId) {
        await deleteSession(data.sessionId);
      }

      // Add refresh token to blacklist (Requirement 16.3)
      const ttl = TokenGenerator.getRemainingTTL(data.refreshToken);
      if (ttl > 0) {
        await addToBlacklist(decoded.jti, ttl);
      }

      // Log logout event (Requirement 14.1)
      await logLogout(
        decoded.userId,
        data.ipAddress,
        data.userAgent,
        data.requestId,
        data.sessionId
      );
    } catch (error) {
      // If token is invalid or expired, still consider logout successful
      // but log the error for audit purposes
      if (error instanceof Error) {
        console.error('[AuthService] Logout error:', error.message);
      }
      // Don't throw error - logout should always succeed from user perspective
    }
  }

  /**
   * Initiate password reset flow (forgot password)
   *
   * Requirements:
   * - 16.4: Generate reset token with 1 hour expiry
   * - Sends reset email (stubbed until notification service is ready)
   *
   * Always returns success to prevent email enumeration attacks.
   *
   * @param data - Forgot password request data
   */
  async forgotPassword(data: ForgotPasswordRequest): Promise<void> {
    // Validate email format
    const emailValidation = EmailValidator.validate(data.email);
    if (!emailValidation.isValid) {
      // Return silently to prevent email enumeration
      return;
    }

    const normalizedEmail = data.email.toLowerCase().trim();

    // Find user by email
    const user = await this.prisma.user.findUnique({
      where: { email: normalizedEmail },
    });

    // Log the request regardless of whether user exists (audit trail)
    await logPasswordResetRequest(normalizedEmail, data.ipAddress, data.userAgent, data.requestId);

    // If user doesn't exist, return silently to prevent email enumeration
    if (!user || user.deletedAt) {
      return;
    }

    // Generate a cryptographically secure random token (plaintext, sent to user)
    const plainToken = crypto.randomBytes(PASSWORD_RESET_CONFIG.tokenBytes).toString('hex');

    // Hash the token before storing in DB (security best practice)
    const tokenHash = crypto.createHash('sha256').update(plainToken).digest('hex');

    // Calculate expiry (1 hour from now)
    const expiresAt = new Date();
    expiresAt.setHours(expiresAt.getHours() + PASSWORD_RESET_CONFIG.tokenExpiryHours);

    // Store hashed token in database
    await this.prisma.user.update({
      where: { id: user.id },
      data: {
        passwordResetToken: tokenHash,
        passwordResetExpires: expiresAt,
      },
    });

    // Send password reset email (Requirement 16.4)
    try {
      await sendPasswordResetEmail(user.email, user.name, plainToken);
    } catch (emailError) {
      // Log but don't expose the error to prevent email enumeration
      console.error(`[AuthService] Failed to send password reset email to ${user.email}:`, emailError);
    }
  }

  /**
   * Reset password using reset token
   *
   * Requirements:
   * - 16.4: Validate token, update password, invalidate ALL sessions
   *
   * @param data - Reset password request data
   * @throws Error if token is invalid, expired, or password is weak
   */
  async resetPassword(data: ResetPasswordRequest): Promise<void> {
    // Validate new password complexity
    const passwordValidation = PasswordValidator.validate(data.newPassword);
    if (!passwordValidation.isValid) {
      await logPasswordResetFailure(
        data.ipAddress,
        'Invalid password: ' + passwordValidation.errors.join(', '),
        data.userAgent,
        data.requestId
      );
      throw new Error(passwordValidation.errors.join(', '));
    }

    if (!data.token || typeof data.token !== 'string') {
      await logPasswordResetFailure(
        data.ipAddress,
        'Invalid reset token',
        data.userAgent,
        data.requestId
      );
      throw new Error('Invalid or expired password reset token');
    }

    // Hash the incoming token to compare with stored hash
    const tokenHash = crypto.createHash('sha256').update(data.token).digest('hex');

    // Find user with matching token hash
    const user = await this.prisma.user.findFirst({
      where: {
        passwordResetToken: tokenHash,
      },
    });

    if (!user) {
      await logPasswordResetFailure(
        data.ipAddress,
        'Invalid reset token',
        data.userAgent,
        data.requestId
      );
      throw new Error('Invalid or expired password reset token');
    }

    // Check if token has expired (Requirement 16.4: 1 hour expiry)
    if (!user.passwordResetExpires || user.passwordResetExpires < new Date()) {
      await logPasswordResetFailure(
        data.ipAddress,
        'Reset token has expired',
        data.userAgent,
        data.requestId
      );
      throw new Error('Invalid or expired password reset token');
    }

    // Hash the new password
    const newPasswordHash = await this.passwordHasher.hash(data.newPassword);

    // Update password and clear reset token fields
    await this.prisma.user.update({
      where: { id: user.id },
      data: {
        passwordHash: newPasswordHash,
        passwordResetToken: null,
        passwordResetExpires: null,
        // Also reset failed login attempts and unlock account
        failedLoginAttempts: 0,
        accountLockedUntil: null,
      },
    });

    // Invalidate ALL user sessions in Redis (Requirement 16.4)
    const deletedSessions = await deleteUserSessions(user.id);
    console.log(`[AuthService] Invalidated ${deletedSessions} session(s) for user ${user.id} after password reset`);

    // Log successful password reset
    await logPasswordResetSuccess(user.id, data.ipAddress, data.userAgent, data.requestId);
  }

  /**
   * Admin re-authentication (step-up)
   *
   * Requirement 2.5: When an admin performs a sensitive operation, require secondary
   * identity verification.
   *
   * Flow:
   * 1. Verify the admin's current password against the stored hash.
   * 2. On success, generate a short-lived step-up token stored in Redis (15 min TTL).
   * 3. Return the step-up token to the client.
   * 4. Log the re-authentication event to the audit log.
   *
   * @param data - Re-authentication request data
   * @returns Step-up token and expiry
   * @throws Error if user not found, not an admin, or password is incorrect
   */
  async reAuthenticate(data: ReAuthenticateRequest): Promise<ReAuthenticateResponse> {
    // Fetch the user from the database
    const user = await this.prisma.user.findFirst({
      where: {
        id: data.userId,
        deletedAt: null,
      },
    });

    if (!user) {
      await logReAuthFailure(
        data.userId,
        data.ipAddress,
        'User not found',
        data.userAgent,
        data.requestId
      );
      throw new Error('Invalid credentials');
    }

    // Only admins need step-up authentication
    if (user.role !== 'admin') {
      await logReAuthFailure(
        data.userId,
        data.ipAddress,
        'User is not an admin',
        data.userAgent,
        data.requestId
      );
      throw new Error('Step-up authentication is only required for admin users');
    }

    // Verify the password
    const isPasswordValid = await this.passwordHasher.verify(data.password, user.passwordHash);

    if (!isPasswordValid) {
      await logReAuthFailure(
        data.userId,
        data.ipAddress,
        'Invalid password',
        data.userAgent,
        data.requestId
      );
      throw new Error('Invalid credentials');
    }

    // Generate and store the step-up token in Redis
    const stepUpToken = await createStepUpToken(user.id, data.ipAddress);

    // Log successful re-authentication
    await logReAuthSuccess(user.id, data.ipAddress, data.userAgent, data.requestId);

    return {
      stepUpToken,
      expiresIn: 15 * 60, // 15 minutes in seconds
    };
  }
}
