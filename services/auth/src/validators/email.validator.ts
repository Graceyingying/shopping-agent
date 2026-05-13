/**
 * Email Validator
 *
 * Validates email addresses according to RFC 5322 standard
 * Requirement 1.1: Email format validation
 */

/**
 * RFC 5322 compliant email validation regex
 * This regex covers most common email formats while being strict enough for security
 */
const EMAIL_REGEX = /^[a-zA-Z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?(?:\.[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?)*$/;

/**
 * Maximum email length according to RFC 5321
 */
const MAX_EMAIL_LENGTH = 254;

/**
 * Maximum local part length (before @)
 */
const MAX_LOCAL_PART_LENGTH = 64;

/**
 * Maximum domain part length (after @)
 */
const MAX_DOMAIN_PART_LENGTH = 255;

export interface EmailValidationResult {
  isValid: boolean;
  error?: string;
}

export class EmailValidator {
  /**
   * Validates an email address
   *
   * @param email - The email address to validate
   * @returns Validation result with error message if invalid
   */
  static validate(email: string): EmailValidationResult {
    // Check if email is provided (null/undefined/non-string)
    if (email === null || email === undefined || typeof email !== 'string') {
      return {
        isValid: false,
        error: 'Email is required',
      };
    }

    // Trim whitespace
    const trimmedEmail = email.trim();

    // Check for empty string (after trimming)
    if (trimmedEmail.length === 0) {
      return {
        isValid: false,
        error: 'Email cannot be empty',
      };
    }

    if (trimmedEmail.length > MAX_EMAIL_LENGTH) {
      return {
        isValid: false,
        error: `Email must not exceed ${MAX_EMAIL_LENGTH} characters`,
      };
    }

    // Check for @ symbol
    const atIndex = trimmedEmail.indexOf('@');
    if (atIndex === -1) {
      return {
        isValid: false,
        error: 'Email must contain @ symbol',
      };
    }

    // Split into local and domain parts
    const localPart = trimmedEmail.substring(0, atIndex);
    const domainPart = trimmedEmail.substring(atIndex + 1);

    // Validate local part length
    if (localPart.length === 0) {
      return {
        isValid: false,
        error: 'Email local part cannot be empty',
      };
    }

    if (localPart.length > MAX_LOCAL_PART_LENGTH) {
      return {
        isValid: false,
        error: `Email local part must not exceed ${MAX_LOCAL_PART_LENGTH} characters`,
      };
    }

    // Validate domain part length
    if (domainPart.length === 0) {
      return {
        isValid: false,
        error: 'Email domain cannot be empty',
      };
    }

    if (domainPart.length > MAX_DOMAIN_PART_LENGTH) {
      return {
        isValid: false,
        error: `Email domain must not exceed ${MAX_DOMAIN_PART_LENGTH} characters`,
      };
    }

    // Check for multiple @ symbols
    if (trimmedEmail.split('@').length > 2) {
      return {
        isValid: false,
        error: 'Email must contain only one @ symbol',
      };
    }

    // Check domain doesn't start or end with dot or hyphen
    if (domainPart.startsWith('.') || domainPart.endsWith('.') ||
        domainPart.startsWith('-') || domainPart.endsWith('-')) {
      return {
        isValid: false,
        error: 'Email domain format is invalid',
      };
    }

    // Validate against RFC 5322 regex
    if (!EMAIL_REGEX.test(trimmedEmail)) {
      return {
        isValid: false,
        error: 'Email format is invalid',
      };
    }

    // Check for valid domain (must have at least one dot)
    if (!domainPart.includes('.')) {
      return {
        isValid: false,
        error: 'Email domain must contain at least one dot',
      };
    }

    return {
      isValid: true,
    };
  }

  /**
   * Simple boolean validation for convenience
   *
   * @param email - The email address to validate
   * @returns true if valid, false otherwise
   */
  static isValid(email: string): boolean {
    return this.validate(email).isValid;
  }
}
