/**
 * Password Hasher
 *
 * Handles password hashing and verification using bcrypt
 * Requirement 6.4: Hash password using bcrypt with cost factor 12
 */

import bcrypt from 'bcryptjs';

/**
 * Bcrypt cost factor (number of rounds)
 * Higher values = more secure but slower
 * Requirement: Cost factor 12
 */
const BCRYPT_ROUNDS = 12;

export interface IPasswordHasher {
  hash(password: string): Promise<string>;
  verify(password: string, hash: string): Promise<boolean>;
}

export class PasswordHasher implements IPasswordHasher {
  private readonly rounds: number;

  constructor(rounds: number = BCRYPT_ROUNDS) {
    this.rounds = rounds;
  }

  /**
   * Hash a password using bcrypt
   *
   * @param password - Plain text password to hash
   * @returns Hashed password
   * @throws Error if hashing fails
   */
  async hash(password: string): Promise<string> {
    if (!password || typeof password !== 'string') {
      throw new Error('Password must be a non-empty string');
    }

    try {
      const hash = await bcrypt.hash(password, this.rounds);
      return hash;
    } catch (error) {
      throw new Error(`Failed to hash password: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  /**
   * Verify a password against a hash
   *
   * @param password - Plain text password to verify
   * @param hash - Hashed password to compare against
   * @returns true if password matches hash, false otherwise
   * @throws Error if verification fails
   */
  async verify(password: string, hash: string): Promise<boolean> {
    if (!password || typeof password !== 'string') {
      throw new Error('Password must be a non-empty string');
    }

    if (!hash || typeof hash !== 'string') {
      throw new Error('Hash must be a non-empty string');
    }

    try {
      const isMatch = await bcrypt.compare(password, hash);
      return isMatch;
    } catch (error) {
      throw new Error(`Failed to verify password: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }
}

// Export singleton instance
export const passwordHasher = new PasswordHasher();
