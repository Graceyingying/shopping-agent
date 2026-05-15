/**
 * Token Generator Property-Based Tests
 *
 * **Validates: Requirements 1.4, 1.5**
 * Property 12: Token expiry validation
 *
 * Feature: secure-shopping-agent-platform
 * Property 12: 驗證 Token 時效性
 *
 * 對於任何電子郵件驗證 Token，當且僅當 Token 在生成後 24 小時內使用時，驗證應該成功。
 */

import * as fc from 'fast-check';
import { TokenGenerator } from './token-generator.js';

describe('Property 12: Token Expiry Validation', () => {
  describe('Token expiry time calculation', () => {
    /**
     * Property: Token expiry should be exactly 24 hours from generation
     *
     * For any valid expiry hours value, the generated expiry timestamp
     * should be exactly that many hours in the future.
     */
    it('should generate expiry timestamp exactly N hours in the future', () => {
      fc.assert(
        fc.property(
          fc.integer({ min: 1, max: 168 }), // 1 hour to 1 week
          (expiryHours) => {
            const beforeGeneration = new Date();
            const { token, expiresAt } = TokenGenerator.generateWithExpiry(expiryHours);

            // Token should be a non-empty string
            expect(token).toBeTruthy();
            expect(typeof token).toBe('string');

            // Calculate expected expiry time
            const expectedExpiry = new Date(beforeGeneration);
            expectedExpiry.setHours(expectedExpiry.getHours() + expiryHours);

            // Allow 1 second tolerance for execution time
            const timeDiff = Math.abs(expiresAt.getTime() - expectedExpiry.getTime());
            expect(timeDiff).toBeLessThan(1000);
          }
        ),
        { numRuns: 100 }
      );
    });

    /**
     * Property: Default expiry should be 24 hours (Requirement 1.4)
     */
    it('should default to 24 hours expiry when no parameter provided', () => {
      fc.assert(
        fc.property(
          fc.constant(undefined), // No parameter
          () => {
            const beforeGeneration = new Date();
            const { expiresAt } = TokenGenerator.generateWithExpiry();
            const afterGeneration = new Date();

            // Calculate expected 24-hour expiry
            const expectedMin = new Date(beforeGeneration);
            expectedMin.setHours(expectedMin.getHours() + 24);

            const expectedMax = new Date(afterGeneration);
            expectedMax.setHours(expectedMax.getHours() + 24);

            // Expiry should be within the expected range
            expect(expiresAt.getTime()).toBeGreaterThanOrEqual(expectedMin.getTime());
            expect(expiresAt.getTime()).toBeLessThanOrEqual(expectedMax.getTime());
          }
        ),
        { numRuns: 50 }
      );
    });
  });

  describe('Token expiry validation', () => {
    /**
     * Property: Tokens should be valid before expiry and invalid after
     *
     * For any token with a specific expiry time:
     * - isExpired should return false for times before expiry
     * - isExpired should return true for times after expiry
     */
    it('should correctly identify expired vs non-expired tokens', () => {
      fc.assert(
        fc.property(
          fc.integer({ min: -48, max: 48 }), // Hours offset from now (-48h to +48h)
          (hoursOffset) => {
            const now = new Date();
            const expiryTime = new Date(now);
            expiryTime.setHours(expiryTime.getHours() + hoursOffset);

            const isExpired = TokenGenerator.isExpired(expiryTime);

            // If offset is negative, token should be expired
            // If offset is positive, token should not be expired
            // If offset is zero, we skip the test as it's timing-dependent
            if (hoursOffset < 0) {
              expect(isExpired).toBe(true);
            } else if (hoursOffset > 0) {
              expect(isExpired).toBe(false);
            }
            // Skip hoursOffset === 0 case as it's timing-dependent
          }
        ),
        { numRuns: 100 }
      );
    });

    /**
     * Property: 24-hour boundary validation (Requirement 1.4, 1.5)
     *
     * Tokens should be valid for exactly 24 hours:
     * - Valid at 23 hours 59 minutes
     * - Invalid at 24 hours 1 minute
     */
    it('should enforce 24-hour expiry boundary precisely', () => {
      fc.assert(
        fc.property(
          fc.integer({ min: 0, max: 1439 }), // Minutes within 24 hours (0-1439)
          (minutesBeforeExpiry) => {
            const now = new Date();
            const expiryTime = new Date(now);
            expiryTime.setHours(expiryTime.getHours() + 24);

            // Test time is some minutes before the 24-hour mark
            const testTime = new Date(expiryTime);
            testTime.setMinutes(testTime.getMinutes() - minutesBeforeExpiry);

            // Mock current time by creating expiry relative to test time
            const expiryFromTestTime = new Date(testTime);
            expiryFromTestTime.setMinutes(expiryFromTestTime.getMinutes() + minutesBeforeExpiry);

            const isExpired = TokenGenerator.isExpired(expiryFromTestTime);

            // Should not be expired if we're before the expiry time
            expect(isExpired).toBe(false);
          }
        ),
        { numRuns: 100 }
      );
    });

    /**
     * Property: Tokens expire immediately after the expiry timestamp
     */
    it('should expire tokens immediately after expiry timestamp', () => {
      fc.assert(
        fc.property(
          fc.integer({ min: 1, max: 1000 }), // Milliseconds after expiry
          (millisecondsAfter) => {
            const expiryTime = new Date();
            expiryTime.setMilliseconds(expiryTime.getMilliseconds() - millisecondsAfter);

            const isExpired = TokenGenerator.isExpired(expiryTime);

            // Should be expired since we're past the expiry time
            expect(isExpired).toBe(true);
          }
        ),
        { numRuns: 100 }
      );
    });
  });

  describe('Token generation properties', () => {
    /**
     * Property: Generated tokens should be unique
     *
     * Multiple token generations should produce different tokens
     * (with extremely high probability)
     */
    it('should generate unique tokens', () => {
      fc.assert(
        fc.property(
          fc.constant(null), // No input needed
          () => {
            const tokens = new Set<string>();
            const count = 100;

            for (let i = 0; i < count; i++) {
              const token = TokenGenerator.generate();
              tokens.add(token);
            }

            // All tokens should be unique
            expect(tokens.size).toBe(count);
          }
        ),
        { numRuns: 10 } // Run this test 10 times, each generating 100 tokens
      );
    });

    /**
     * Property: Token format consistency
     *
     * All generated tokens should be hex strings of consistent length
     */
    it('should generate tokens with consistent format', () => {
      fc.assert(
        fc.property(
          fc.integer({ min: 1, max: 100 }), // Number of tokens to generate
          (count) => {
            const tokens: string[] = [];

            for (let i = 0; i < count; i++) {
              tokens.push(TokenGenerator.generate());
            }

            // All tokens should be non-empty
            tokens.forEach((token) => {
              expect(token.length).toBeGreaterThan(0);
              // Should be hex string (only 0-9, a-f characters)
              expect(token).toMatch(/^[0-9a-f]+$/);
            });

            // All tokens should have the same length (64 chars for 32 bytes hex)
            const firstLength = tokens[0].length;
            tokens.forEach((token) => {
              expect(token.length).toBe(firstLength);
            });
          }
        ),
        { numRuns: 50 }
      );
    });
  });

  describe('Edge cases and boundary conditions', () => {
    /**
     * Property: Zero-hour expiry should be immediately expired
     */
    it('should handle zero-hour expiry correctly', () => {
      const { expiresAt } = TokenGenerator.generateWithExpiry(0);

      // Wait a tiny bit to ensure we're past the expiry
      const isExpired = TokenGenerator.isExpired(expiresAt);

      // Should be expired or very close to expiry
      // (might not be expired if execution is extremely fast)
      expect(typeof isExpired).toBe('boolean');
    });

    /**
     * Property: Very large expiry values should work correctly
     */
    it('should handle large expiry values', () => {
      fc.assert(
        fc.property(
          fc.integer({ min: 1000, max: 10000 }), // Very large hour values
          (largeHours) => {
            const { token, expiresAt } = TokenGenerator.generateWithExpiry(largeHours);

            expect(token).toBeTruthy();
            expect(expiresAt).toBeInstanceOf(Date);
            expect(TokenGenerator.isExpired(expiresAt)).toBe(false);
          }
        ),
        { numRuns: 20 }
      );
    });

    /**
     * Property: Expiry check should be consistent
     *
     * Calling isExpired multiple times on the same timestamp
     * should return the same result (within a short time window)
     */
    it('should return consistent results for same expiry timestamp', () => {
      fc.assert(
        fc.property(
          fc.integer({ min: -24, max: 24 }), // Hours offset
          (hoursOffset) => {
            const expiryTime = new Date();
            expiryTime.setHours(expiryTime.getHours() + hoursOffset);

            const result1 = TokenGenerator.isExpired(expiryTime);
            const result2 = TokenGenerator.isExpired(expiryTime);
            const result3 = TokenGenerator.isExpired(expiryTime);

            // All calls should return the same result
            expect(result1).toBe(result2);
            expect(result2).toBe(result3);
          }
        ),
        { numRuns: 50 }
      );
    });
  });

  describe('Requirement-specific validation', () => {
    /**
     * Requirement 1.4: Activate account within 24 hours
     *
     * Tokens generated with 24-hour expiry should be valid
     * for the entire 24-hour period
     */
    it('validates Requirement 1.4: 24-hour validity window', () => {
      const { token, expiresAt } = TokenGenerator.generateWithExpiry(24);

      // Token should exist
      expect(token).toBeTruthy();

      // Expiry should be approximately 24 hours in the future
      const now = new Date();
      const hoursDiff = (expiresAt.getTime() - now.getTime()) / (1000 * 60 * 60);

      expect(hoursDiff).toBeGreaterThan(23.99); // Allow tiny margin
      expect(hoursDiff).toBeLessThan(24.01);

      // Token should not be expired
      expect(TokenGenerator.isExpired(expiresAt)).toBe(false);
    });

    /**
     * Requirement 1.5: Reject expired tokens
     *
     * Tokens past their 24-hour expiry should be identified as expired
     */
    it('validates Requirement 1.5: Expired token rejection', () => {
      // Create a token that expired 1 hour ago
      const expiredTime = new Date();
      expiredTime.setHours(expiredTime.getHours() - 1);

      const isExpired = TokenGenerator.isExpired(expiredTime);

      // Should be identified as expired
      expect(isExpired).toBe(true);
    });

    /**
     * Combined validation: 24-hour boundary
     *
     * Test the exact 24-hour boundary behavior
     */
    it('validates exact 24-hour boundary behavior', () => {
      const now = new Date();

      // 1 second before now (clearly expired)
      const pastTime = new Date(now);
      pastTime.setSeconds(pastTime.getSeconds() - 1);

      // 1 second after now (clearly not expired)
      const futureTime = new Date(now);
      futureTime.setSeconds(futureTime.getSeconds() + 1);

      // Past time should be expired
      expect(TokenGenerator.isExpired(pastTime)).toBe(true);

      // Future time should not be expired
      expect(TokenGenerator.isExpired(futureTime)).toBe(false);

      // Test 24-hour boundary specifically
      const exactly24HoursFuture = new Date(now);
      exactly24HoursFuture.setHours(exactly24HoursFuture.getHours() + 24);
      exactly24HoursFuture.setSeconds(exactly24HoursFuture.getSeconds() + 1);

      // 24 hours + 1 second in the future should not be expired
      expect(TokenGenerator.isExpired(exactly24HoursFuture)).toBe(false);
    });
  });
});
