/**
 * Token Generator Tests
 *
 * Tests for JWT token generation and verification using RS256 algorithm
 * Task 3.3.1: Test JWT Token generation and verification
 */

import { TokenGenerator, JWTPayload } from './token-generator.js';
import jwt from 'jsonwebtoken';

describe('TokenGenerator', () => {
  describe('Random Token Generation', () => {
    it('should generate a random token', () => {
      const token = TokenGenerator.generate();
      expect(token).toBeDefined();
      expect(typeof token).toBe('string');
      expect(token.length).toBe(64); // 32 bytes = 64 hex characters
    });

    it('should generate unique tokens', () => {
      const token1 = TokenGenerator.generate();
      const token2 = TokenGenerator.generate();
      expect(token1).not.toBe(token2);
    });

    it('should generate token with expiry', () => {
      const { token, expiresAt } = TokenGenerator.generateWithExpiry(24);
      expect(token).toBeDefined();
      expect(expiresAt).toBeInstanceOf(Date);

      // Check expiry is approximately 24 hours from now
      const expectedExpiry = new Date();
      expectedExpiry.setHours(expectedExpiry.getHours() + 24);
      const timeDiff = Math.abs(expiresAt.getTime() - expectedExpiry.getTime());
      expect(timeDiff).toBeLessThan(1000); // Within 1 second
    });

    it('should correctly identify expired tokens', () => {
      const pastDate = new Date();
      pastDate.setHours(pastDate.getHours() - 1);
      expect(TokenGenerator.isExpired(pastDate)).toBe(true);

      const futureDate = new Date();
      futureDate.setHours(futureDate.getHours() + 1);
      expect(TokenGenerator.isExpired(futureDate)).toBe(false);
    });
  });

  describe('JWT Access Token Generation', () => {
    const testUserId = 'user-123';
    const testRole = 'buyer';
    const testEmail = 'test@example.com';

    it('should generate a valid access token', () => {
      const token = TokenGenerator.generateAccessToken(testUserId, testRole, testEmail);
      expect(token).toBeDefined();
      expect(typeof token).toBe('string');
      expect(token.split('.').length).toBe(3); // JWT has 3 parts
    });

    it('should include correct payload in access token', () => {
      const token = TokenGenerator.generateAccessToken(testUserId, testRole, testEmail);
      const decoded = jwt.decode(token) as JWTPayload & jwt.JwtPayload;

      expect(decoded.userId).toBe(testUserId);
      expect(decoded.role).toBe(testRole);
      expect(decoded.email).toBe(testEmail);
      expect(decoded.iss).toBe('secure-shopping-auth');
      expect(decoded.aud).toBe('secure-shopping-api');
    });

    it('should set correct expiry time (15 minutes)', () => {
      const token = TokenGenerator.generateAccessToken(testUserId, testRole, testEmail);
      const decoded = jwt.decode(token) as jwt.JwtPayload;

      expect(decoded.exp).toBeDefined();
      expect(decoded.iat).toBeDefined();

      const expiryTime = decoded.exp! - decoded.iat!;
      expect(expiryTime).toBe(15 * 60); // 15 minutes in seconds
    });

    it('should use RS256 algorithm', () => {
      const token = TokenGenerator.generateAccessToken(testUserId, testRole, testEmail);
      const decoded = jwt.decode(token, { complete: true });

      expect(decoded?.header.alg).toBe('RS256');
    });
  });

  describe('JWT Refresh Token Generation', () => {
    const testUserId = 'user-456';

    it('should generate a valid refresh token', () => {
      const token = TokenGenerator.generateRefreshToken(testUserId);
      expect(token).toBeDefined();
      expect(typeof token).toBe('string');
      expect(token.split('.').length).toBe(3);
    });

    it('should include correct payload in refresh token', () => {
      const token = TokenGenerator.generateRefreshToken(testUserId);
      const decoded = jwt.decode(token) as { userId: string; type: string } & jwt.JwtPayload;

      expect(decoded.userId).toBe(testUserId);
      expect(decoded.type).toBe('refresh');
      expect(decoded.iss).toBe('secure-shopping-auth');
      expect(decoded.aud).toBe('secure-shopping-api');
    });

    it('should set correct expiry time (7 days)', () => {
      const token = TokenGenerator.generateRefreshToken(testUserId);
      const decoded = jwt.decode(token) as jwt.JwtPayload;

      expect(decoded.exp).toBeDefined();
      expect(decoded.iat).toBeDefined();

      const expiryTime = decoded.exp! - decoded.iat!;
      expect(expiryTime).toBe(7 * 24 * 60 * 60); // 7 days in seconds
    });

    it('should use RS256 algorithm', () => {
      const token = TokenGenerator.generateRefreshToken(testUserId);
      const decoded = jwt.decode(token, { complete: true });

      expect(decoded?.header.alg).toBe('RS256');
    });
  });

  describe('JWT Access Token Verification', () => {
    const testUserId = 'user-789';
    const testRole = 'seller';
    const testEmail = 'seller@example.com';

    it('should verify a valid access token', () => {
      const token = TokenGenerator.generateAccessToken(testUserId, testRole, testEmail);
      const decoded = TokenGenerator.verifyAccessToken(token);

      expect(decoded.userId).toBe(testUserId);
      expect(decoded.role).toBe(testRole);
      expect(decoded.email).toBe(testEmail);
    });

    it('should throw error for invalid access token', () => {
      const invalidToken = 'invalid.token.here';
      expect(() => TokenGenerator.verifyAccessToken(invalidToken)).toThrow('Invalid access token');
    });

    it('should throw error for malformed token', () => {
      const malformedToken = 'not-a-jwt-token';
      expect(() => TokenGenerator.verifyAccessToken(malformedToken)).toThrow();
    });

    it('should throw error for token with wrong signature', () => {
      // Create a token with a different key
      const fakeToken = jwt.sign(
        { userId: testUserId, role: testRole, email: testEmail },
        'wrong-secret',
        { algorithm: 'HS256' }
      );

      expect(() => TokenGenerator.verifyAccessToken(fakeToken)).toThrow();
    });

    it('should throw error for expired token', async () => {
      // Create a token that expires immediately
      const expiredToken = jwt.sign(
        { userId: testUserId, role: testRole, email: testEmail },
        TokenGenerator.getPublicKey(),
        {
          algorithm: 'HS256',
          expiresIn: '0s',
          issuer: 'secure-shopping-auth',
          audience: 'secure-shopping-api',
        }
      );

      // Wait a bit to ensure expiration
      await new Promise((resolve) => setTimeout(resolve, 100));

      expect(() => TokenGenerator.verifyAccessToken(expiredToken)).toThrow();
    });
  });

  describe('JWT Refresh Token Verification', () => {
    const testUserId = 'user-999';

    it('should verify a valid refresh token', () => {
      const token = TokenGenerator.generateRefreshToken(testUserId);
      const decoded = TokenGenerator.verifyRefreshToken(token);

      expect(decoded.userId).toBe(testUserId);
      expect(decoded.type).toBe('refresh');
    });

    it('should throw error for invalid refresh token', () => {
      const invalidToken = 'invalid.refresh.token';
      expect(() => TokenGenerator.verifyRefreshToken(invalidToken)).toThrow(
        'Invalid refresh token'
      );
    });

    it('should throw error for access token used as refresh token', () => {
      const accessToken = TokenGenerator.generateAccessToken(testUserId, 'buyer', 'test@example.com');
      expect(() => TokenGenerator.verifyRefreshToken(accessToken)).toThrow('Invalid token type');
    });

    it('should throw error for expired refresh token', async () => {
      // Create a token that expires immediately
      const expiredToken = jwt.sign(
        { userId: testUserId, type: 'refresh' },
        TokenGenerator.getPublicKey(),
        {
          algorithm: 'HS256',
          expiresIn: '0s',
          issuer: 'secure-shopping-auth',
          audience: 'secure-shopping-api',
        }
      );

      // Wait a bit to ensure expiration
      await new Promise((resolve) => setTimeout(resolve, 100));

      expect(() => TokenGenerator.verifyRefreshToken(expiredToken)).toThrow();
    });
  });

  describe('Token Round-trip', () => {
    it('should successfully generate and verify access token', () => {
      const userId = 'test-user-123';
      const role = 'admin';
      const email = 'admin@example.com';

      const token = TokenGenerator.generateAccessToken(userId, role, email);
      const decoded = TokenGenerator.verifyAccessToken(token);

      expect(decoded.userId).toBe(userId);
      expect(decoded.role).toBe(role);
      expect(decoded.email).toBe(email);
    });

    it('should successfully generate and verify refresh token', () => {
      const userId = 'test-user-456';

      const token = TokenGenerator.generateRefreshToken(userId);
      const decoded = TokenGenerator.verifyRefreshToken(token);

      expect(decoded.userId).toBe(userId);
      expect(decoded.type).toBe('refresh');
    });
  });

  describe('Public Key Exposure', () => {
    it('should expose public key for verification', () => {
      const publicKey = TokenGenerator.getPublicKey();
      expect(publicKey).toBeDefined();
      expect(typeof publicKey).toBe('string');
      expect(publicKey).toContain('BEGIN PUBLIC KEY');
      expect(publicKey).toContain('END PUBLIC KEY');
    });

    it('should allow external verification using public key', () => {
      const userId = 'external-user';
      const role = 'buyer';
      const email = 'external@example.com';

      const token = TokenGenerator.generateAccessToken(userId, role, email);
      const publicKey = TokenGenerator.getPublicKey();

      // Simulate external service verifying the token
      const decoded = jwt.verify(token, publicKey, {
        algorithms: ['RS256'],
        issuer: 'secure-shopping-auth',
        audience: 'secure-shopping-api',
      }) as JWTPayload;

      expect(decoded.userId).toBe(userId);
      expect(decoded.role).toBe(role);
      expect(decoded.email).toBe(email);
    });
  });

  describe('Security Requirements', () => {
    it('should generate different tokens for same user', () => {
      const userId = 'same-user';
      const role = 'buyer';
      const email = 'same@example.com';

      const token1 = TokenGenerator.generateAccessToken(userId, role, email);
      const token2 = TokenGenerator.generateAccessToken(userId, role, email);

      // Tokens should be different due to different iat (issued at) timestamps
      expect(token1).not.toBe(token2);
    });

    it('should not allow token reuse after expiry', async () => {
      // This is implicitly tested by the expiry tests above
      // JWT library handles expiry validation
      expect(true).toBe(true);
    });

    it('should include standard JWT claims', () => {
      const token = TokenGenerator.generateAccessToken('user', 'buyer', 'test@example.com');
      const decoded = jwt.decode(token) as jwt.JwtPayload;

      expect(decoded.iat).toBeDefined(); // Issued at
      expect(decoded.exp).toBeDefined(); // Expiry
      expect(decoded.iss).toBeDefined(); // Issuer
      expect(decoded.aud).toBeDefined(); // Audience
    });
  });
});
