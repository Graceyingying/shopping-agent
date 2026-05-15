/**
 * Email Validator Unit Tests
 *
 * Tests for email validation logic
 */

import { EmailValidator } from './email.validator.js';

describe('EmailValidator', () => {
  describe('validate', () => {
    it('should accept valid email addresses', () => {
      const validEmails = [
        'user@example.com',
        'test.user@example.com',
        'user+tag@example.co.uk',
        'user_name@example.com',
        'user123@test-domain.com',
        'a@b.co',
        'test@subdomain.example.com',
      ];

      validEmails.forEach(email => {
        const result = EmailValidator.validate(email);
        expect(result.isValid).toBe(true);
        expect(result.error).toBeUndefined();
      });
    });

    it('should reject email without @ symbol', () => {
      const result = EmailValidator.validate('userexample.com');
      expect(result.isValid).toBe(false);
      expect(result.error).toBe('Email must contain @ symbol');
    });

    it('should reject email with multiple @ symbols', () => {
      const result = EmailValidator.validate('user@@example.com');
      expect(result.isValid).toBe(false);
      expect(result.error).toBe('Email must contain only one @ symbol');
    });

    it('should reject email without domain', () => {
      const result = EmailValidator.validate('user@');
      expect(result.isValid).toBe(false);
      expect(result.error).toBe('Email domain cannot be empty');
    });

    it('should reject email without local part', () => {
      const result = EmailValidator.validate('@example.com');
      expect(result.isValid).toBe(false);
      expect(result.error).toBe('Email local part cannot be empty');
    });

    it('should reject email without dot in domain', () => {
      const result = EmailValidator.validate('user@example');
      expect(result.isValid).toBe(false);
      expect(result.error).toBe('Email domain must contain at least one dot');
    });

    it('should reject empty email', () => {
      const result = EmailValidator.validate('');
      expect(result.isValid).toBe(false);
      expect(result.error).toBe('Email cannot be empty');
    });

    it('should reject email with only whitespace', () => {
      const result = EmailValidator.validate('   ');
      expect(result.isValid).toBe(false);
      expect(result.error).toBe('Email cannot be empty');
    });

    it('should reject email exceeding maximum length', () => {
      const longEmail = 'a'.repeat(250) + '@example.com';
      const result = EmailValidator.validate(longEmail);
      expect(result.isValid).toBe(false);
      expect(result.error).toContain('must not exceed');
    });

    it('should reject email with local part exceeding maximum length', () => {
      const longLocal = 'a'.repeat(65) + '@example.com';
      const result = EmailValidator.validate(longLocal);
      expect(result.isValid).toBe(false);
      expect(result.error).toContain('local part must not exceed');
    });

    it('should reject email with domain starting with dot', () => {
      const result = EmailValidator.validate('user@.example.com');
      expect(result.isValid).toBe(false);
      expect(result.error).toBe('Email domain format is invalid');
    });

    it('should reject email with domain ending with dot', () => {
      const result = EmailValidator.validate('user@example.com.');
      expect(result.isValid).toBe(false);
      expect(result.error).toBe('Email domain format is invalid');
    });

    it('should reject email with invalid characters', () => {
      const result = EmailValidator.validate('user name@example.com');
      expect(result.isValid).toBe(false);
      expect(result.error).toBe('Email format is invalid');
    });

    it('should handle null input', () => {
      const result = EmailValidator.validate(null as any);
      expect(result.isValid).toBe(false);
      expect(result.error).toBe('Email is required');
    });

    it('should handle undefined input', () => {
      const result = EmailValidator.validate(undefined as any);
      expect(result.isValid).toBe(false);
      expect(result.error).toBe('Email is required');
    });

    it('should trim whitespace from email', () => {
      const result = EmailValidator.validate('  user@example.com  ');
      expect(result.isValid).toBe(true);
    });
  });

  describe('isValid', () => {
    it('should return true for valid email', () => {
      expect(EmailValidator.isValid('user@example.com')).toBe(true);
    });

    it('should return false for invalid email', () => {
      expect(EmailValidator.isValid('invalid-email')).toBe(false);
    });
  });
});
