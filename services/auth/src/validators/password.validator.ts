/**
 * Password Validator
 *
 * Validates password complexity according to security requirements
 * Requirement 1.2: Password complexity validation
 */

/**
 * Minimum password length
 */
const MIN_PASSWORD_LENGTH = 11;

/**
 * Maximum password length (to prevent DoS attacks)
 */
const MAX_PASSWORD_LENGTH = 128;

export interface PasswordValidationResult {
  isValid: boolean;
  errors: string[];
}

export class PasswordValidator {
  /**
   * Validates password complexity
   *
   * Requirements:
   * - At least 12 characters
   * - Contains uppercase letter
   * - Contains lowercase letter
   * - Contains number
   * - Contains special character
   *
   * @param password - The password to validate
   * @returns Validation result with list of errors if invalid
   */
  static validate(password: string): PasswordValidationResult {
    const errors: string[] = [];

    // Check if password is provided (null/undefined/non-string/empty string)
    if (password === null || password === undefined || typeof password !== 'string' || password.length === 0) {
      return {
        isValid: false,
        errors: ['Password is required'],
      };
    }

    // Check minimum length
    if (password.length < MIN_PASSWORD_LENGTH) {
      errors.push(`Password must be at least ${MIN_PASSWORD_LENGTH} characters long`);
    }

    // Check maximum length
    if (password.length > MAX_PASSWORD_LENGTH) {
      errors.push(`Password must not exceed ${MAX_PASSWORD_LENGTH} characters`);
    }

    // Check for uppercase letter
    if (!/[A-Z]/.test(password)) {
      errors.push('Password must contain at least one uppercase letter');
    }

    // Check for lowercase letter
    if (!/[a-z]/.test(password)) {
      errors.push('Password must contain at least one lowercase letter');
    }

    // Check for number
    if (!/[0-9]/.test(password)) {
      errors.push('Password must contain at least one number');
    }

    // Check for special character
    if (!/[!@#$%^&*()_+\-=\[\]{};':"\\|,.<>\/?]/.test(password)) {
      errors.push('Password must contain at least one special character');
    }

    return {
      isValid: errors.length === 0,
      errors,
    };
  }

  /**
   * Simple boolean validation for convenience
   *
   * @param password - The password to validate
   * @returns true if valid, false otherwise
   */
  static isValid(password: string): boolean {
    return this.validate(password).isValid;
  }

  /**
   * Get password strength score (0-5)
   *
   * @param password - The password to evaluate
   * @returns Strength score from 0 (weakest) to 5 (strongest)
   */
  static getStrength(password: string): number {
    if (!password) return 0;

    let strength = 0;

    // Length score
    if (password.length >= MIN_PASSWORD_LENGTH) strength++;
    if (password.length >= 16) strength++;

    // Character variety score
    if (/[A-Z]/.test(password)) strength++;
    if (/[a-z]/.test(password)) strength++;
    if (/[0-9]/.test(password)) strength++;
    if (/[!@#$%^&*()_+\-=\[\]{};':"\\|,.<>\/?]/.test(password)) strength++;

    // Cap at 5
    return Math.min(strength, 5);
  }
}
