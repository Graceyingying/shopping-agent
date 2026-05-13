/**
 * Token Generator
 *
 * Generates secure random tokens for email verification and password reset
 * Also generates JWT tokens for authentication using RS256 algorithm
 * Requirement 1.3: Generate verification token
 * Requirement 1.7: Generate JWT Access Token and Refresh Token
 * Task 3.3.1: Use RS256 signing algorithm
 */

import crypto from 'crypto';
import jwt from 'jsonwebtoken';
import fs from 'fs';
import path from 'path';

/**
 * Token length in bytes (will be hex encoded, so actual string length is double)
 */
const TOKEN_LENGTH = 32;

/**
 * JWT Token Payload
 */
export interface JWTPayload {
  userId: string;
  role: string;
  email: string;
}

/**
 * Load RSA keys for JWT signing
 * In production, these should be loaded from secure key management service (AWS KMS, HashiCorp Vault)
 * For development, we generate them if they don't exist
 */
function loadOrGenerateKeys(): { privateKey: string; publicKey: string } {
  const keysDir = path.join(process.cwd(), 'keys');
  const privateKeyPath = path.join(keysDir, 'jwt-private.pem');
  const publicKeyPath = path.join(keysDir, 'jwt-public.pem');

  // Check if keys exist
  if (fs.existsSync(privateKeyPath) && fs.existsSync(publicKeyPath)) {
    return {
      privateKey: fs.readFileSync(privateKeyPath, 'utf8'),
      publicKey: fs.readFileSync(publicKeyPath, 'utf8'),
    };
  }

  // Generate keys for development
  console.warn('⚠️  JWT RSA keys not found. Generating new keys for development...');
  console.warn('⚠️  In production, use proper key management service (AWS KMS, HashiCorp Vault)');

  // Create keys directory if it doesn't exist
  if (!fs.existsSync(keysDir)) {
    fs.mkdirSync(keysDir, { recursive: true });
  }

  // Generate RSA key pair (2048 bits)
  const { privateKey, publicKey } = crypto.generateKeyPairSync('rsa', {
    modulusLength: 2048,
    publicKeyEncoding: {
      type: 'spki',
      format: 'pem',
    },
    privateKeyEncoding: {
      type: 'pkcs8',
      format: 'pem',
    },
  });

  // Save keys to files
  fs.writeFileSync(privateKeyPath, privateKey);
  fs.writeFileSync(publicKeyPath, publicKey);

  console.log('✅ RSA keys generated and saved to:', keysDir);

  return { privateKey, publicKey };
}

// Load RSA keys
const { privateKey: RSA_PRIVATE_KEY, publicKey: RSA_PUBLIC_KEY } = loadOrGenerateKeys();

/**
 * JWT Token Configuration
 * Task 3.3.1: Access Token expires in 15 minutes, Refresh Token expires in 7 days
 */
const JWT_CONFIG = {
  accessTokenExpiry: 15 * 60 as number,       // 15 minutes in seconds
  refreshTokenExpiry: 7 * 24 * 60 * 60 as number, // 7 days in seconds
  algorithm: 'RS256' as const, // RS256 signing algorithm
  issuer: 'secure-shopping-auth',
  audience: 'secure-shopping-api',
};

export class TokenGenerator {
  /**
   * Generate a secure random token
   *
   * @returns Hex-encoded random token
   */
  static generate(): string {
    return crypto.randomBytes(TOKEN_LENGTH).toString('hex');
  }

  /**
   * Generate a token with expiration timestamp
   *
   * @param expiresInHours - Number of hours until token expires
   * @returns Object containing token and expiration date
   */
  static generateWithExpiry(expiresInHours: number = 24): { token: string; expiresAt: Date } {
    const token = this.generate();
    const expiresAt = new Date();
    expiresAt.setHours(expiresAt.getHours() + expiresInHours);

    return {
      token,
      expiresAt,
    };
  }

  /**
   * Check if a token has expired
   *
   * @param expiresAt - Token expiration date
   * @returns true if token has expired, false otherwise
   */
  static isExpired(expiresAt: Date): boolean {
    return new Date() > expiresAt;
  }

  /**
   * Generate JWT Access Token
   *
   * Requirements:
   * - 1.7: Generate JWT Access Token
   * - Task 3.3.1: Use RS256 algorithm, 15 minute expiry
   *
   * @param userId - User ID
   * @param role - User role
   * @param email - User email
   * @returns JWT access token (expires in 15 minutes)
   */
  static generateAccessToken(userId: string, role: string, email: string): string {
    const payload: JWTPayload = {
      userId,
      role,
      email,
    };

    return jwt.sign(payload, RSA_PRIVATE_KEY, {
      algorithm: JWT_CONFIG.algorithm,
      expiresIn: JWT_CONFIG.accessTokenExpiry,
      issuer: JWT_CONFIG.issuer,
      audience: JWT_CONFIG.audience,
      jwtid: crypto.randomBytes(16).toString('hex'), // Unique token ID prevents duplicate tokens
    });
  }

  /**
   * Generate JWT Refresh Token
   *
   * Requirements:
   * - 1.7: Generate JWT Refresh Token
   * - Task 3.3.1: Use RS256 algorithm, 7 day expiry
   *
   * @param userId - User ID
   * @returns JWT refresh token (expires in 7 days)
   */
  static generateRefreshToken(userId: string): string {
    // Generate unique token ID (jti) for blacklisting
    const tokenId = crypto.randomBytes(16).toString('hex');

    const payload = {
      userId,
      type: 'refresh',
      jti: tokenId, // JWT ID for blacklisting
    };

    return jwt.sign(payload, RSA_PRIVATE_KEY, {
      algorithm: JWT_CONFIG.algorithm,
      expiresIn: JWT_CONFIG.refreshTokenExpiry,
      issuer: JWT_CONFIG.issuer,
      audience: JWT_CONFIG.audience,
    });
  }

  /**
   * Verify JWT Access Token
   *
   * Requirements:
   * - Task 3.3.1: Verify token using RS256 algorithm
   *
   * @param token - JWT access token
   * @returns Decoded token payload
   * @throws Error if token is invalid or expired
   */
  static verifyAccessToken(token: string): JWTPayload {
    try {
      const decoded = jwt.verify(token, RSA_PUBLIC_KEY, {
        algorithms: [JWT_CONFIG.algorithm],
        issuer: JWT_CONFIG.issuer,
        audience: JWT_CONFIG.audience,
      }) as JWTPayload;

      return decoded;
    } catch (error) {
      if (error instanceof jwt.TokenExpiredError) {
        throw new Error('Access token has expired');
      }
      if (error instanceof jwt.JsonWebTokenError) {
        throw new Error('Invalid access token');
      }
      throw error;
    }
  }

  /**
   * Verify JWT Refresh Token
   *
   * Requirements:
   * - Task 3.3.1: Verify token using RS256 algorithm
   *
   * @param token - JWT refresh token
   * @returns Decoded token payload with userId, type, and jti
   * @throws Error if token is invalid or expired
   */
  static verifyRefreshToken(token: string): { userId: string; type: string; jti: string } {
    try {
      const decoded = jwt.verify(token, RSA_PUBLIC_KEY, {
        algorithms: [JWT_CONFIG.algorithm],
        issuer: JWT_CONFIG.issuer,
        audience: JWT_CONFIG.audience,
      }) as { userId: string; type: string; jti: string };

      if (decoded.type !== 'refresh') {
        throw new Error('Invalid token type');
      }

      if (!decoded.jti) {
        throw new Error('Token missing jti claim');
      }

      return decoded;
    } catch (error) {
      if (error instanceof jwt.TokenExpiredError) {
        throw new Error('Refresh token has expired');
      }
      if (error instanceof jwt.JsonWebTokenError) {
        throw new Error('Invalid refresh token');
      }
      throw error;
    }
  }

  /**
   * Get public key for token verification
   * This can be exposed via API endpoint for other services to verify tokens
   *
   * @returns RSA public key in PEM format
   */
  static getPublicKey(): string {
    return RSA_PUBLIC_KEY;
  }

  /**
   * Extract token ID (jti) from JWT token
   * Used for blacklisting refresh tokens
   *
   * @param token - JWT token
   * @returns Token ID (jti claim)
   */
  static extractTokenId(token: string): string {
    try {
      const decoded = jwt.decode(token) as any;
      if (!decoded || !decoded.jti) {
        throw new Error('Token does not contain jti claim');
      }
      return decoded.jti;
    } catch (error) {
      throw new Error('Failed to extract token ID');
    }
  }

  /**
   * Get remaining TTL for a JWT token in seconds
   *
   * @param token - JWT token
   * @returns Remaining TTL in seconds, or 0 if expired
   */
  static getRemainingTTL(token: string): number {
    try {
      const decoded = jwt.decode(token) as any;
      if (!decoded || !decoded.exp) {
        return 0;
      }

      const expiryTime = decoded.exp * 1000; // Convert to milliseconds
      const now = Date.now();
      const remainingMs = expiryTime - now;

      return Math.max(0, Math.ceil(remainingMs / 1000)); // Convert to seconds
    } catch (error) {
      return 0;
    }
  }
}
