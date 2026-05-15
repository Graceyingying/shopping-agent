/**
 * Password Validator Property-Based Tests
 *
 * Property 11: Password complexity validation
 * **Validates: Requirements 1.2**
 *
 * Tests password complexity validation using property-based testing with fast-check
 */

import * as fc from 'fast-check';
import { PasswordValidator } from './password.validator.js';

describe('PasswordValidator - Property Tests', () => {
  describe('Property 11: Password complexity validation', () => {
    /**
     * Property: Valid passwords meeting all requirements should always be accepted
     *
     * Requirements:
     * - At least 12 characters
     * - Contains uppercase letter
     * - Contains lowercase letter
     * - Contains number
     * - Contains special character
     */
    it('should accept all passwords meeting complexity requirements', () => {
      // Custom generator for valid passwords
      const validPasswordArbitrary = fc.tuple(
        // Uppercase letters
        fc.stringOf(fc.char().filter(c => /[A-Z]/.test(c)), { minLength: 1, maxLength: 5 }),
        // Lowercase letters
        fc.stringOf(fc.char().filter(c => /[a-z]/.test(c)), { minLength: 1, maxLength: 5 }),
        // Numbers
        fc.stringOf(fc.char().filter(c => /[0-9]/.test(c)), { minLength: 1, maxLength: 5 }),
        // Special characters
        fc.stringOf(fc.char().filter(c => /[!@#$%^&*()_+\-=\[\]{};':"\\|,.<>\/?]/.test(c)), { minLength: 1, maxLength: 5 }),
        // Additional characters to reach minimum length
        fc.stringOf(fc.char().filter(c => /[a-zA-Z0-9!@#$%^&*()]/.test(c)), { minLength: 0, maxLength: 10 })
      ).map(([upper, lower, num, special, extra]) => {
        // Shuffle all parts together
        const combined = (upper + lower + num + special + extra).split('');
        for (let i = combined.length - 1; i > 0; i--) {
          const j = Math.floor(Math.random() * (i + 1));
          [combined[i], combined[j]] = [combined[j], combined[i]];
        }
        return combined.join('');
      }).filter(pwd => pwd.length >= 12 && pwd.length <= 128);

      fc.assert(
        fc.property(validPasswordArbitrary, (password) => {
          const result = PasswordValidator.validate(password);
          expect(result.isValid).toBe(true);
          expect(result.errors).toHaveLength(0);
        }),
        { numRuns: 100 }
      );
    });

    /**
     * Property: Passwords shorter than 12 characters should always be rejected
     */
    it('should reject all passwords shorter than 12 characters', () => {
      const shortPasswordArbitrary = fc.string({ minLength: 1, maxLength: 11 });

      fc.assert(
        fc.property(shortPasswordArbitrary, (password) => {
          const result = PasswordValidator.validate(password);
          expect(result.isValid).toBe(false);
          expect(result.errors.some(e => e.includes('at least 12 characters'))).toBe(true);
        }),
        { numRuns: 100 }
      );
    });

    /**
     * Property: Passwords without uppercase letters should always be rejected
     */
    it('should reject all passwords without uppercase letters', () => {
      const noUppercaseArbitrary = fc.stringOf(
        fc.char().filter(c => /[^A-Z]/.test(c)),
        { minLength: 12, maxLength: 20 }
      );

      fc.assert(
        fc.property(noUppercaseArbitrary, (password) => {
          const result = PasswordValidator.validate(password);
          expect(result.isValid).toBe(false);
          expect(result.errors.some(e => e.includes('uppercase letter'))).toBe(true);
        }),
        { numRuns: 100 }
      );
    });

    /**
     * Property: Passwords without lowercase letters should always be rejected
     */
    it('should reject all passwords without lowercase letters', () => {
      const noLowercaseArbitrary = fc.stringOf(
        fc.char().filter(c => /[^a-z]/.test(c)),
        { minLength: 12, maxLength: 20 }
      );

      fc.assert(
        fc.property(noLowercaseArbitrary, (password) => {
          const result = PasswordValidator.validate(password);
          expect(result.isValid).toBe(false);
          expect(result.errors.some(e => e.includes('lowercase letter'))).toBe(true);
        }),
        { numRuns: 100 }
      );
    });

    /**
     * Property: Passwords without numbers should always be rejected
     */
    it('should reject all passwords without numbers', () => {
      const noNumberArbitrary = fc.stringOf(
        fc.char().filter(c => /[^0-9]/.test(c)),
        { minLength: 12, maxLength: 20 }
      );

      fc.assert(
        fc.property(noNumberArbitrary, (password) => {
          const result = PasswordValidator.validate(password);
          expect(result.isValid).toBe(false);
          expect(result.errors.some(e => e.includes('number'))).toBe(true);
        }),
        { numRuns: 100 }
      );
    });

    /**
     * Property: Passwords without special characters should always be rejected
     */
    it('should reject all passwords without special characters', () => {
      const noSpecialArbitrary = fc.stringOf(
        fc.char().filter(c => /[a-zA-Z0-9]/.test(c)),
        { minLength: 12, maxLength: 20 }
      );

      fc.assert(
        fc.property(noSpecialArbitrary, (password) => {
          const result = PasswordValidator.validate(password);
          expect(result.isValid).toBe(false);
          expect(result.errors.some(e => e.includes('special character'))).toBe(true);
        }),
        { numRuns: 100 }
      );
    });

    /**
     * Property: Passwords exceeding 128 characters should always be rejected
     */
    it('should reject all passwords exceeding 128 characters', () => {
      const longPasswordArbitrary = fc.string({ minLength: 129, maxLength: 200 });

      fc.assert(
        fc.property(longPasswordArbitrary, (password) => {
          const result = PasswordValidator.validate(password);
          expect(result.isValid).toBe(false);
          expect(result.errors.some(e => e.includes('must not exceed 128 characters'))).toBe(true);
        }),
        { numRuns: 100 }
      );
    });

    /**
     * Property: Password strength should increase with complexity
     *
     * A password with more character types should have equal or higher strength
     */
    it('should assign higher or equal strength to more complex passwords', () => {
      const passwordPairArbitrary = fc.tuple(
        // Simple password (only lowercase)
        fc.stringOf(fc.char().filter(c => /[a-z]/.test(c)), { minLength: 12, maxLength: 15 }),
        // Complex password (all types)
        fc.tuple(
          fc.stringOf(fc.char().filter(c => /[A-Z]/.test(c)), { minLength: 1, maxLength: 3 }),
          fc.stringOf(fc.char().filter(c => /[a-z]/.test(c)), { minLength: 1, maxLength: 3 }),
          fc.stringOf(fc.char().filter(c => /[0-9]/.test(c)), { minLength: 1, maxLength: 3 }),
          fc.stringOf(fc.char().filter(c => /[!@#$%^&*()]/.test(c)), { minLength: 1, maxLength: 3 })
        ).map(([u, l, n, s]) => u + l + n + s)
      );

      fc.assert(
        fc.property(passwordPairArbitrary, ([simple, complex]) => {
          const simpleStrength = PasswordValidator.getStrength(simple);
          const complexStrength = PasswordValidator.getStrength(complex);

          // Complex password should have higher or equal strength
          expect(complexStrength).toBeGreaterThanOrEqual(simpleStrength);
        }),
        { numRuns: 100 }
      );
    });

    /**
     * Property: Validation should be consistent (idempotent)
     *
     * Validating the same password multiple times should produce the same result
     */
    it('should produce consistent results for the same password', () => {
      const passwordArbitrary = fc.string({ minLength: 0, maxLength: 50 });

      fc.assert(
        fc.property(passwordArbitrary, (password) => {
          const result1 = PasswordValidator.validate(password);
          const result2 = PasswordValidator.validate(password);

          expect(result1.isValid).toBe(result2.isValid);
          expect(result1.errors).toEqual(result2.errors);
        }),
        { numRuns: 100 }
      );
    });

    /**
     * Property: Empty, null, or undefined inputs should always be rejected
     */
    it('should reject empty, null, or undefined inputs', () => {
      const invalidInputArbitrary = fc.oneof(
        fc.constant(''),
        fc.constant(null),
        fc.constant(undefined)
      );

      fc.assert(
        fc.property(invalidInputArbitrary, (input) => {
          const result = PasswordValidator.validate(input as any);
          expect(result.isValid).toBe(false);
          expect(result.errors).toContain('Password is required');
        }),
        { numRuns: 50 }
      );
    });

    /**
     * Property: isValid() should match validate().isValid
     */
    it('should have isValid() consistent with validate().isValid', () => {
      const passwordArbitrary = fc.string({ minLength: 0, maxLength: 50 });

      fc.assert(
        fc.property(passwordArbitrary, (password) => {
          const validateResult = PasswordValidator.validate(password);
          const isValidResult = PasswordValidator.isValid(password);

          expect(isValidResult).toBe(validateResult.isValid);
        }),
        { numRuns: 100 }
      );
    });
  });
});
