/**
 * Password Validator Unit Tests
 *
 * Tests for password complexity validation
 */

import { PasswordValidator } from './password.validator.js';

describe('PasswordValidator', () => {
  describe('validate', () => {
    it('should accept valid passwords', () => {
      const validPasswords = [
        'SecurePass123!',
        'MyP@ssw0rd2024',
        'Str0ng!P@ssword',
        'C0mpl3x#Pass',
        'Test123!@#ABC',
      ];

      validPasswords.forEach(password => {
        const result = PasswordValidator.validate(password);
        expect(result.isValid).toBe(true);
        expect(result.errors).toHaveLength(0);
      });
    });

    it('should reject password shorter than 12 characters', () => {
      const result = PasswordValidator.validate('Short1!');
      expect(result.isValid).toBe(false);
      expect(result.errors).toContain('Password must be at least 12 characters long');
    });

    it('should reject password without uppercase letter', () => {
      const result = PasswordValidator.validate('lowercase123!');
      expect(result.isValid).toBe(false);
      expect(result.errors).toContain('Password must contain at least one uppercase letter');
    });

    it('should reject password without lowercase letter', () => {
      const result = PasswordValidator.validate('UPPERCASE123!');
      expect(result.isValid).toBe(false);
      expect(result.errors).toContain('Password must contain at least one lowercase letter');
    });

    it('should reject password without number', () => {
      const result = PasswordValidator.validate('NoNumbersHere!');
      expect(result.isValid).toBe(false);
      expect(result.errors).toContain('Password must contain at least one number');
    });

    it('should reject password without special character', () => {
      const result = PasswordValidator.validate('NoSpecialChar123');
      expect(result.isValid).toBe(false);
      expect(result.errors).toContain('Password must contain at least one special character');
    });

    it('should return multiple errors for password with multiple issues', () => {
      const result = PasswordValidator.validate('short');
      expect(result.isValid).toBe(false);
      expect(result.errors.length).toBeGreaterThan(1);
      expect(result.errors).toContain('Password must be at least 12 characters long');
      expect(result.errors).toContain('Password must contain at least one uppercase letter');
      expect(result.errors).toContain('Password must contain at least one number');
      expect(result.errors).toContain('Password must contain at least one special character');
    });

    it('should reject password exceeding maximum length', () => {
      const longPassword = 'A1!' + 'a'.repeat(130);
      const result = PasswordValidator.validate(longPassword);
      expect(result.isValid).toBe(false);
      expect(result.errors).toContain('Password must not exceed 128 characters');
    });

    it('should handle null input', () => {
      const result = PasswordValidator.validate(null as any);
      expect(result.isValid).toBe(false);
      expect(result.errors).toContain('Password is required');
    });

    it('should handle undefined input', () => {
      const result = PasswordValidator.validate(undefined as any);
      expect(result.isValid).toBe(false);
      expect(result.errors).toContain('Password is required');
    });

    it('should handle empty string', () => {
      const result = PasswordValidator.validate('');
      expect(result.isValid).toBe(false);
      expect(result.errors).toContain('Password is required');
    });

    it('should accept various special characters', () => {
      const specialChars = ['!', '@', '#', '$', '%', '^', '&', '*', '(', ')', '_', '+', '-', '=', '[', ']', '{', '}', ';', ':', '"', '|', ',', '.', '<', '>', '/', '?'];

      specialChars.forEach(char => {
        const password = `TestPass123${char}`;
        const result = PasswordValidator.validate(password);
        expect(result.isValid).toBe(true);
      });
    });
  });

  describe('isValid', () => {
    it('should return true for valid password', () => {
      expect(PasswordValidator.isValid('SecurePass123!')).toBe(true);
    });

    it('should return false for invalid password', () => {
      expect(PasswordValidator.isValid('weak')).toBe(false);
    });
  });

  describe('getStrength', () => {
    it('should return 0 for empty password', () => {
      expect(PasswordValidator.getStrength('')).toBe(0);
    });

    it('should return low strength for weak password', () => {
      const strength = PasswordValidator.getStrength('password');
      expect(strength).toBeLessThan(3);
    });

    it('should return high strength for strong password', () => {
      const strength = PasswordValidator.getStrength('VeryStr0ng!P@ssw0rd2024');
      expect(strength).toBeGreaterThanOrEqual(4);
    });

    it('should cap strength at 5', () => {
      const strength = PasswordValidator.getStrength('VeryStr0ng!P@ssw0rd2024WithExtraLength');
      expect(strength).toBeLessThanOrEqual(5);
    });
  });
});
