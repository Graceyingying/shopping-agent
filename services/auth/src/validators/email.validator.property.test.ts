/**
 * Email Validator Property-Based Tests
 *
 * Property 10: Email format validation
 * **Validates: Requirements 1.1**
 *
 * Tests email validation using property-based testing with fast-check
 */

import * as fc from 'fast-check';
import { EmailValidator } from './email.validator.js';

describe('EmailValidator - Property Tests', () => {
  describe('Property 10: Email validation', () => {
    /**
     * Property: Valid email format should always be accepted
     *
     * For any valid email (local@domain.tld format), the validator should accept it
     */
    it('should accept all valid RFC 5322 compliant emails', () => {
      // Custom email generator that creates valid emails
      const validEmailArbitrary = fc.tuple(
        // Local part: alphanumeric and allowed special chars
        fc.stringOf(
          fc.oneof(
            fc.char().filter(c => /[a-zA-Z0-9.!#$%&'*+/=?^_`{|}~-]/.test(c))
          ),
          { minLength: 1, maxLength: 64 }
        ).filter(s => s.length > 0 && !s.startsWith('.') && !s.endsWith('.')),
        // Domain part: alphanumeric with dots and hyphens
        fc.stringOf(
          fc.oneof(
            fc.char().filter(c => /[a-zA-Z0-9-]/.test(c))
          ),
          { minLength: 1, maxLength: 63 }
        ).filter(s => s.length > 0 && !s.startsWith('-') && !s.endsWith('-')),
        // TLD: alphabetic only
        fc.stringOf(
          fc.char().filter(c => /[a-zA-Z]/.test(c)),
          { minLength: 2, maxLength: 6 }
        )
      ).map(([local, domain, tld]) => `${local}@${domain}.${tld}`);

      fc.assert(
        fc.property(validEmailArbitrary, (email) => {
          const result = EmailValidator.validate(email);
          // Valid emails should be accepted
          expect(result.isValid).toBe(true);
        }),
        { numRuns: 100 }
      );
    });

    /**
     * Property: Emails without @ symbol should always be rejected
     */
    it('should reject all emails without @ symbol', () => {
      const emailWithoutAtArbitrary = fc.string({ minLength: 1, maxLength: 50 })
        .filter(s => !s.includes('@'));

      fc.assert(
        fc.property(emailWithoutAtArbitrary, (email) => {
          const result = EmailValidator.validate(email);
          expect(result.isValid).toBe(false);
        }),
        { numRuns: 100 }
      );
    });

    /**
     * Property: Emails with multiple @ symbols should always be rejected
     */
    it('should reject all emails with multiple @ symbols', () => {
      const multipleAtArbitrary = fc.tuple(
        fc.string({ minLength: 1, maxLength: 20 }),
        fc.string({ minLength: 1, maxLength: 20 }),
        fc.string({ minLength: 1, maxLength: 20 })
      ).map(([part1, part2, part3]) => `${part1}@${part2}@${part3}`);

      fc.assert(
        fc.property(multipleAtArbitrary, (email) => {
          const result = EmailValidator.validate(email);
          expect(result.isValid).toBe(false);
        }),
        { numRuns: 100 }
      );
    });

    /**
     * Property: Emails without domain (no dot after @) should be rejected
     */
    it('should reject emails without dot in domain', () => {
      const noDotDomainArbitrary = fc.tuple(
        fc.string({ minLength: 1, maxLength: 20 }).filter(s => !s.includes('@')),
        fc.string({ minLength: 1, maxLength: 20 }).filter(s => !s.includes('.') && !s.includes('@'))
      ).map(([local, domain]) => `${local}@${domain}`);

      fc.assert(
        fc.property(noDotDomainArbitrary, (email) => {
          const result = EmailValidator.validate(email);
          expect(result.isValid).toBe(false);
        }),
        { numRuns: 100 }
      );
    });

    /**
     * Property: Emails exceeding maximum length should be rejected
     */
    it('should reject emails exceeding 254 characters', () => {
      const longEmailArbitrary = fc.tuple(
        fc.string({ minLength: 250, maxLength: 300 }),
        fc.constant('@example.com')
      ).map(([prefix, suffix]) => prefix + suffix);

      fc.assert(
        fc.property(longEmailArbitrary, (email) => {
          if (email.length > 254) {
            const result = EmailValidator.validate(email);
            expect(result.isValid).toBe(false);
          }
        }),
        { numRuns: 100 }
      );
    });

    /**
     * Property: Email validation should be case-insensitive for domain
     * (Both lowercase and uppercase domains should be treated equally)
     */
    it('should handle case variations consistently', () => {
      const emailArbitrary = fc.tuple(
        fc.string({ minLength: 1, maxLength: 20 }).filter(s => /^[a-z0-9]+$/.test(s)),
        fc.string({ minLength: 1, maxLength: 20 }).filter(s => /^[a-z0-9]+$/.test(s)),
        fc.string({ minLength: 2, maxLength: 6 }).filter(s => /^[a-z]+$/.test(s))
      );

      fc.assert(
        fc.property(emailArbitrary, ([local, domain, tld]) => {
          const lowerEmail = `${local}@${domain}.${tld}`;
          const upperEmail = `${local}@${domain.toUpperCase()}.${tld.toUpperCase()}`;

          const lowerResult = EmailValidator.validate(lowerEmail);
          const upperResult = EmailValidator.validate(upperEmail);

          // Both should have the same validity
          expect(lowerResult.isValid).toBe(upperResult.isValid);
        }),
        { numRuns: 100 }
      );
    });

    /**
     * Property: Whitespace trimming should not affect validation result
     */
    it('should handle whitespace consistently', () => {
      const emailWithWhitespaceArbitrary = fc.tuple(
        fc.string({ minLength: 0, maxLength: 5 }).filter(s => /^\s*$/.test(s)),
        fc.constant('user@example.com'),
        fc.string({ minLength: 0, maxLength: 5 }).filter(s => /^\s*$/.test(s))
      ).map(([prefix, email, suffix]) => prefix + email + suffix);

      fc.assert(
        fc.property(emailWithWhitespaceArbitrary, (email) => {
          const result = EmailValidator.validate(email);
          const trimmedResult = EmailValidator.validate(email.trim());

          // Should produce same result as trimmed version
          expect(result.isValid).toBe(trimmedResult.isValid);
        }),
        { numRuns: 100 }
      );
    });

    /**
     * Property: Empty or null inputs should always be rejected
     */
    it('should reject empty, null, or undefined inputs', () => {
      const invalidInputArbitrary = fc.oneof(
        fc.constant(''),
        fc.constant(null),
        fc.constant(undefined),
        fc.constant('   ')
      );

      fc.assert(
        fc.property(invalidInputArbitrary, (input) => {
          const result = EmailValidator.validate(input as any);
          expect(result.isValid).toBe(false);
        }),
        { numRuns: 50 }
      );
    });
  });
});
