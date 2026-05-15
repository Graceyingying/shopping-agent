/**
 * Token Generator Extra Tests
 *
 * Additional tests for extractTokenId and getRemainingTTL methods
 * that are not covered in the main token-generator.test.ts
 */

import { TokenGenerator } from './token-generator.js';
import jwt from 'jsonwebtoken';

describe('TokenGenerator - Additional Coverage', () => {
  describe('extractTokenId', () => {
    it('should extract jti from a valid refresh token', () => {
      const userId = 'user-123';
      const refreshToken = TokenGenerator.generateRefreshToken(userId);

      const tokenId = TokenGenerator.extractTokenId(refreshToken);

      expect(tokenId).toBeDefined();
      expect(typeof tokenId).toBe('string');
      expect(tokenId.length).toBeGreaterThan(0);
    });

    it('should extract jti from a valid access token', () => {
      const accessToken = TokenGenerator.generateAccessToken('user-123', 'buyer', 'test@example.com');

      const tokenId = TokenGenerator.extractTokenId(accessToken);

      expect(tokenId).toBeDefined();
      expect(typeof tokenId).toBe('string');
    });

    it('should throw error for token without jti claim', () => {
      // Create a token without jti
      const publicKey = TokenGenerator.getPublicKey();
      // Use a simple HS256 token without jti
      const tokenWithoutJti = jwt.sign(
        { userId: 'user-123', type: 'refresh' },
        'some-secret',
        { algorithm: 'HS256' }
      );

      expect(() => TokenGenerator.extractTokenId(tokenWithoutJti)).toThrow();
    });

    it('should throw error for invalid token string', () => {
      expect(() => TokenGenerator.extractTokenId('not-a-jwt')).toThrow('Failed to extract token ID');
    });

    it('should throw error for empty string', () => {
      expect(() => TokenGenerator.extractTokenId('')).toThrow();
    });

    it('should return consistent jti for the same token', () => {
      const refreshToken = TokenGenerator.generateRefreshToken('user-123');

      const tokenId1 = TokenGenerator.extractTokenId(refreshToken);
      const tokenId2 = TokenGenerator.extractTokenId(refreshToken);

      expect(tokenId1).toBe(tokenId2);
    });

    it('should return different jti for different tokens', () => {
      const token1 = TokenGenerator.generateRefreshToken('user-123');
      const token2 = TokenGenerator.generateRefreshToken('user-123');

      const tokenId1 = TokenGenerator.extractTokenId(token1);
      const tokenId2 = TokenGenerator.extractTokenId(token2);

      expect(tokenId1).not.toBe(tokenId2);
    });
  });

  describe('getRemainingTTL', () => {
    it('should return positive TTL for a valid non-expired token', () => {
      const refreshToken = TokenGenerator.generateRefreshToken('user-123');

      const ttl = TokenGenerator.getRemainingTTL(refreshToken);

      // Refresh token expires in 7 days = 604800 seconds
      expect(ttl).toBeGreaterThan(0);
      expect(ttl).toBeLessThanOrEqual(7 * 24 * 60 * 60);
    });

    it('should return approximately 7 days TTL for a fresh refresh token', () => {
      const refreshToken = TokenGenerator.generateRefreshToken('user-123');

      const ttl = TokenGenerator.getRemainingTTL(refreshToken);

      // Should be close to 7 days (604800 seconds), within 5 seconds tolerance
      const sevenDaysInSeconds = 7 * 24 * 60 * 60;
      expect(ttl).toBeGreaterThan(sevenDaysInSeconds - 5);
      expect(ttl).toBeLessThanOrEqual(sevenDaysInSeconds);
    });

    it('should return approximately 15 minutes TTL for a fresh access token', () => {
      const accessToken = TokenGenerator.generateAccessToken('user-123', 'buyer', 'test@example.com');

      const ttl = TokenGenerator.getRemainingTTL(accessToken);

      // Should be close to 15 minutes (900 seconds), within 5 seconds tolerance
      expect(ttl).toBeGreaterThan(895);
      expect(ttl).toBeLessThanOrEqual(900);
    });

    it('should return 0 for an expired token', () => {
      // Create a token that is already expired
      const publicKey = TokenGenerator.getPublicKey();
      const expiredToken = jwt.sign(
        { userId: 'user-123', type: 'refresh', jti: 'test-jti' },
        'some-secret',
        { algorithm: 'HS256', expiresIn: -1 } // Already expired
      );

      const ttl = TokenGenerator.getRemainingTTL(expiredToken);

      expect(ttl).toBe(0);
    });

    it('should return 0 for an invalid token', () => {
      const ttl = TokenGenerator.getRemainingTTL('invalid-token');

      expect(ttl).toBe(0);
    });

    it('should return 0 for empty string', () => {
      const ttl = TokenGenerator.getRemainingTTL('');

      expect(ttl).toBe(0);
    });

    it('should return 0 for token without exp claim', () => {
      // Create a token without expiry
      const tokenWithoutExp = jwt.sign(
        { userId: 'user-123' },
        'some-secret',
        { algorithm: 'HS256' }
      );

      const ttl = TokenGenerator.getRemainingTTL(tokenWithoutExp);

      expect(ttl).toBe(0);
    });

    it('should return non-negative value (never negative)', () => {
      const refreshToken = TokenGenerator.generateRefreshToken('user-123');
      const ttl = TokenGenerator.getRemainingTTL(refreshToken);

      expect(ttl).toBeGreaterThanOrEqual(0);
    });
  });

  describe('verifyRefreshToken - missing jti', () => {
    it('should throw error when refresh token is missing jti claim', () => {
      // Create a refresh token without jti
      const privateKey = require('fs').readFileSync(
        require('path').join(process.cwd(), 'keys', 'jwt-private.pem'),
        'utf8'
      );

      const tokenWithoutJti = jwt.sign(
        { userId: 'user-123', type: 'refresh' },
        privateKey,
        {
          algorithm: 'RS256',
          expiresIn: '7d',
          issuer: 'secure-shopping-auth',
          audience: 'secure-shopping-api',
        }
      );

      expect(() => TokenGenerator.verifyRefreshToken(tokenWithoutJti)).toThrow('Token missing jti claim');
    });
  });
});
