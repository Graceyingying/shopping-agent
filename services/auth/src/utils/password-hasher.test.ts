/**
 * Password Hasher Unit Tests
 *
 * Tests for the password hashing utility
 * Requirement 6.4: Hash password using bcrypt with cost factor 12
 */

import { PasswordHasher, passwordHasher } from './password-hasher.js';

describe('PasswordHasher', () => {
  let hasher: PasswordHasher;

  beforeEach(() => {
    // Use a lower cost factor for faster tests
    hasher = new PasswordHasher(4);
  });

  describe('hash', () => {
    it('should hash a password and return a bcrypt hash', async () => {
      const password = 'SecurePassword123!';
      const hash = await hasher.hash(password);

      expect(hash).toBeDefined();
      expect(typeof hash).toBe('string');
      // bcrypt hashes start with $2b$ or $2a$
      expect(hash).toMatch(/^\$2[ab]\$/);
    });

    it('should produce different hashes for the same password (salt)', async () => {
      const password = 'SecurePassword123!';
      const hash1 = await hasher.hash(password);
      const hash2 = await hasher.hash(password);

      expect(hash1).not.toBe(hash2);
    });

    it('should throw error for empty password', async () => {
      await expect(hasher.hash('')).rejects.toThrow('Password must be a non-empty string');
    });

    it('should throw error for null password', async () => {
      await expect(hasher.hash(null as any)).rejects.toThrow('Password must be a non-empty string');
    });

    it('should throw error for undefined password', async () => {
      await expect(hasher.hash(undefined as any)).rejects.toThrow('Password must be a non-empty string');
    });

    it('should throw error for non-string password', async () => {
      await expect(hasher.hash(12345 as any)).rejects.toThrow('Password must be a non-empty string');
    });

    it('should hash passwords of various lengths', async () => {
      const shortPassword = 'Short1!';
      const longPassword = 'A'.repeat(100) + '1!';

      const shortHash = await hasher.hash(shortPassword);
      const longHash = await hasher.hash(longPassword);

      expect(shortHash).toMatch(/^\$2[ab]\$/);
      expect(longHash).toMatch(/^\$2[ab]\$/);
    });

    it('should hash passwords with special characters', async () => {
      const specialPassword = '!@#$%^&*()_+-=[]{}|;:,.<>?';
      const hash = await hasher.hash(specialPassword);

      expect(hash).toMatch(/^\$2[ab]\$/);
    });

    it('should hash passwords with unicode characters', async () => {
      const unicodePassword = 'Pässwörd123!中文';
      const hash = await hasher.hash(unicodePassword);

      expect(hash).toMatch(/^\$2[ab]\$/);
    });
  });

  describe('verify', () => {
    it('should return true for correct password', async () => {
      const password = 'SecurePassword123!';
      const hash = await hasher.hash(password);

      const result = await hasher.verify(password, hash);
      expect(result).toBe(true);
    });

    it('should return false for incorrect password', async () => {
      const password = 'SecurePassword123!';
      const wrongPassword = 'WrongPassword123!';
      const hash = await hasher.hash(password);

      const result = await hasher.verify(wrongPassword, hash);
      expect(result).toBe(false);
    });

    it('should return false for empty password against valid hash', async () => {
      const password = 'SecurePassword123!';
      const hash = await hasher.hash(password);

      await expect(hasher.verify('', hash)).rejects.toThrow('Password must be a non-empty string');
    });

    it('should throw error for null password', async () => {
      const hash = await hasher.hash('SomePassword123!');
      await expect(hasher.verify(null as any, hash)).rejects.toThrow('Password must be a non-empty string');
    });

    it('should throw error for undefined password', async () => {
      const hash = await hasher.hash('SomePassword123!');
      await expect(hasher.verify(undefined as any, hash)).rejects.toThrow('Password must be a non-empty string');
    });

    it('should throw error for empty hash', async () => {
      await expect(hasher.verify('password', '')).rejects.toThrow('Hash must be a non-empty string');
    });

    it('should throw error for null hash', async () => {
      await expect(hasher.verify('password', null as any)).rejects.toThrow('Hash must be a non-empty string');
    });

    it('should throw error for undefined hash', async () => {
      await expect(hasher.verify('password', undefined as any)).rejects.toThrow('Hash must be a non-empty string');
    });

    it('should return false for password with different case', async () => {
      const password = 'SecurePassword123!';
      const hash = await hasher.hash(password);

      const result = await hasher.verify('securepassword123!', hash);
      expect(result).toBe(false);
    });

    it('should return false for password with extra whitespace', async () => {
      const password = 'SecurePassword123!';
      const hash = await hasher.hash(password);

      const result = await hasher.verify(' SecurePassword123! ', hash);
      expect(result).toBe(false);
    });

    it('should return false for invalid hash format', async () => {
      // bcrypt.compare with invalid hash returns false (not a valid bcrypt hash)
      const result = await hasher.verify('password', 'not-a-valid-hash');
      expect(result).toBe(false);
    });
  });

  describe('Default cost factor', () => {
    it('should use cost factor 12 by default', () => {
      const defaultHasher = new PasswordHasher();
      // Access private property for testing
      expect((defaultHasher as any).rounds).toBe(12);
    });

    it('should accept custom cost factor', () => {
      const customHasher = new PasswordHasher(10);
      expect((customHasher as any).rounds).toBe(10);
    });
  });

  describe('Singleton export', () => {
    it('should export a singleton passwordHasher instance', () => {
      expect(passwordHasher).toBeDefined();
      expect(passwordHasher).toBeInstanceOf(PasswordHasher);
    });

    it('should use default cost factor 12 for singleton', () => {
      expect((passwordHasher as any).rounds).toBe(12);
    });
  });

  describe('Round-trip', () => {
    it('should successfully hash and verify a password', async () => {
      const password = 'TestPassword123!@#';
      const hash = await hasher.hash(password);
      const isValid = await hasher.verify(password, hash);

      expect(isValid).toBe(true);
    });

    it('should fail verification with wrong password after hashing', async () => {
      const password = 'CorrectPassword123!';
      const wrongPassword = 'WrongPassword456!';

      const hash = await hasher.hash(password);
      const isValid = await hasher.verify(wrongPassword, hash);

      expect(isValid).toBe(false);
    });
  });
});
