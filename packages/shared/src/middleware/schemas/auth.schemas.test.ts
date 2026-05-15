/**
 * Unit tests for common auth Zod schemas
 *
 * Requirements:
 * - 1.1: Email format validation
 * - 1.2: Password complexity requirements
 * - 3.1: Validate data types and formats
 */

import {
  emailSchema,
  passwordSchema,
  registerBodySchema,
  loginBodySchema,
  verifyEmailBodySchema,
  refreshTokenBodySchema,
  forgotPasswordBodySchema,
  resetPasswordBodySchema,
} from './auth.schemas.js';

// ─── emailSchema ──────────────────────────────────────────────────────────────

describe('emailSchema', () => {
  it('accepts a valid email address', () => {
    expect(emailSchema.safeParse('user@example.com').success).toBe(true);
  });

  it('accepts email with subdomain', () => {
    expect(emailSchema.safeParse('user@mail.example.com').success).toBe(true);
  });

  it('trims surrounding whitespace', () => {
    const result = emailSchema.safeParse('  user@example.com  ');
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data).toBe('user@example.com');
    }
  });

  it('rejects an email without @', () => {
    expect(emailSchema.safeParse('userexample.com').success).toBe(false);
  });

  it('rejects an email without domain', () => {
    expect(emailSchema.safeParse('user@').success).toBe(false);
  });

  it('rejects an empty string', () => {
    expect(emailSchema.safeParse('').success).toBe(false);
  });

  it('rejects a non-string value', () => {
    expect(emailSchema.safeParse(123).success).toBe(false);
  });

  it('rejects an email exceeding 254 characters', () => {
    const longEmail = 'a'.repeat(245) + '@example.com'; // > 254 chars
    expect(emailSchema.safeParse(longEmail).success).toBe(false);
  });
});

// ─── passwordSchema ───────────────────────────────────────────────────────────

describe('passwordSchema', () => {
  const validPassword = 'Secure@Pass1!';

  it('accepts a valid complex password', () => {
    expect(passwordSchema.safeParse(validPassword).success).toBe(true);
  });

  it('rejects a password shorter than 12 characters', () => {
    expect(passwordSchema.safeParse('Short1!').success).toBe(false);
  });

  it('rejects a password without uppercase letters', () => {
    expect(passwordSchema.safeParse('secure@pass1!').success).toBe(false);
  });

  it('rejects a password without lowercase letters', () => {
    expect(passwordSchema.safeParse('SECURE@PASS1!').success).toBe(false);
  });

  it('rejects a password without digits', () => {
    expect(passwordSchema.safeParse('Secure@Password!').success).toBe(false);
  });

  it('rejects a password without special characters', () => {
    expect(passwordSchema.safeParse('SecurePassword1').success).toBe(false);
  });

  it('rejects an empty string', () => {
    expect(passwordSchema.safeParse('').success).toBe(false);
  });

  it('rejects a password exceeding 128 characters', () => {
    const longPassword = 'Aa1!' + 'x'.repeat(125); // 129 chars
    expect(passwordSchema.safeParse(longPassword).success).toBe(false);
  });

  it('accepts a password exactly 12 characters with all requirements', () => {
    expect(passwordSchema.safeParse('Abcdef1!ghij').success).toBe(true);
  });
});

// ─── registerBodySchema ───────────────────────────────────────────────────────

describe('registerBodySchema', () => {
  const validBody = {
    email: 'buyer@example.com',
    password: 'Secure@Pass1!',
    name: 'Alice',
    role: 'buyer' as const,
  };

  it('accepts a valid registration body', () => {
    expect(registerBodySchema.safeParse(validBody).success).toBe(true);
  });

  it('accepts role "seller"', () => {
    expect(registerBodySchema.safeParse({ ...validBody, role: 'seller' }).success).toBe(true);
  });

  it('rejects role "admin"', () => {
    expect(registerBodySchema.safeParse({ ...validBody, role: 'admin' }).success).toBe(false);
  });

  it('rejects missing email', () => {
    const { email: _email, ...rest } = validBody;
    expect(registerBodySchema.safeParse(rest).success).toBe(false);
  });

  it('rejects missing password', () => {
    const { password: _password, ...rest } = validBody;
    expect(registerBodySchema.safeParse(rest).success).toBe(false);
  });

  it('rejects missing name', () => {
    const { name: _name, ...rest } = validBody;
    expect(registerBodySchema.safeParse(rest).success).toBe(false);
  });

  it('rejects missing role', () => {
    const { role: _role, ...rest } = validBody;
    expect(registerBodySchema.safeParse(rest).success).toBe(false);
  });
});

// ─── loginBodySchema ──────────────────────────────────────────────────────────

describe('loginBodySchema', () => {
  it('accepts valid login credentials', () => {
    expect(
      loginBodySchema.safeParse({ email: 'user@example.com', password: 'anypassword' }).success,
    ).toBe(true);
  });

  it('rejects invalid email', () => {
    expect(loginBodySchema.safeParse({ email: 'bad', password: 'anypassword' }).success).toBe(
      false,
    );
  });

  it('rejects empty password', () => {
    expect(loginBodySchema.safeParse({ email: 'user@example.com', password: '' }).success).toBe(
      false,
    );
  });
});

// ─── verifyEmailBodySchema ────────────────────────────────────────────────────

describe('verifyEmailBodySchema', () => {
  it('accepts a non-empty token', () => {
    expect(verifyEmailBodySchema.safeParse({ token: 'abc123' }).success).toBe(true);
  });

  it('rejects an empty token', () => {
    expect(verifyEmailBodySchema.safeParse({ token: '' }).success).toBe(false);
  });

  it('rejects missing token', () => {
    expect(verifyEmailBodySchema.safeParse({}).success).toBe(false);
  });
});

// ─── refreshTokenBodySchema ───────────────────────────────────────────────────

describe('refreshTokenBodySchema', () => {
  it('accepts a non-empty refreshToken', () => {
    expect(refreshTokenBodySchema.safeParse({ refreshToken: 'token123' }).success).toBe(true);
  });

  it('rejects an empty refreshToken', () => {
    expect(refreshTokenBodySchema.safeParse({ refreshToken: '' }).success).toBe(false);
  });
});

// ─── forgotPasswordBodySchema ─────────────────────────────────────────────────

describe('forgotPasswordBodySchema', () => {
  it('accepts a valid email', () => {
    expect(forgotPasswordBodySchema.safeParse({ email: 'user@example.com' }).success).toBe(true);
  });

  it('rejects an invalid email', () => {
    expect(forgotPasswordBodySchema.safeParse({ email: 'bad' }).success).toBe(false);
  });
});

// ─── resetPasswordBodySchema ──────────────────────────────────────────────────

describe('resetPasswordBodySchema', () => {
  it('accepts valid token and password', () => {
    expect(
      resetPasswordBodySchema.safeParse({
        token: 'reset-token-123',
        password: 'NewSecure@Pass1!',
      }).success,
    ).toBe(true);
  });

  it('rejects empty token', () => {
    expect(
      resetPasswordBodySchema.safeParse({ token: '', password: 'NewSecure@Pass1!' }).success,
    ).toBe(false);
  });

  it('rejects weak password', () => {
    expect(
      resetPasswordBodySchema.safeParse({ token: 'abc', password: 'weak' }).success,
    ).toBe(false);
  });
});
