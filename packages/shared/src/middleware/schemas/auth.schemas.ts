/**
 * Common Auth Schemas
 *
 * Reusable Zod schemas for authentication-related request validation.
 *
 * Requirements:
 * - 1.1: Validate email format
 * - 1.2: Require password length ≥ 12 with uppercase, lowercase, digit, and special char
 * - 3.1: Validate data types and formats
 */

import { z } from 'zod';

// ─── Primitive Schemas ────────────────────────────────────────────────────────

/**
 * Email schema — validates RFC 5322 format.
 * Requirement 1.1
 */
export const emailSchema = z
  .string({ required_error: '電子郵件為必填欄位' })
  .trim()
  .min(1, '電子郵件不能為空')
  .max(254, '電子郵件長度不能超過 254 個字元')
  .email('電子郵件格式無效');

/**
 * Password schema — enforces complexity requirements.
 * Requirement 1.2: ≥ 12 chars, uppercase, lowercase, digit, special char
 */
export const passwordSchema = z
  .string({ required_error: '密碼為必填欄位' })
  .min(12, '密碼長度至少需要 12 個字元')
  .max(128, '密碼長度不能超過 128 個字元')
  .refine((val) => /[A-Z]/.test(val), {
    message: '密碼必須包含至少一個大寫字母',
  })
  .refine((val) => /[a-z]/.test(val), {
    message: '密碼必須包含至少一個小寫字母',
  })
  .refine((val) => /[0-9]/.test(val), {
    message: '密碼必須包含至少一個數字',
  })
  .refine((val) => /[^A-Za-z0-9]/.test(val), {
    message: '密碼必須包含至少一個特殊符號',
  });

/**
 * User name schema.
 */
export const nameSchema = z
  .string({ required_error: '姓名為必填欄位' })
  .trim()
  .min(1, '姓名不能為空')
  .max(255, '姓名長度不能超過 255 個字元');

/**
 * User role schema.
 */
export const userRoleSchema = z.enum(['buyer', 'seller'], {
  required_error: '角色為必填欄位',
  invalid_type_error: '角色必須為 buyer 或 seller',
});

// ─── Request Body Schemas ─────────────────────────────────────────────────────

/**
 * Schema for POST /api/auth/register request body.
 */
export const registerBodySchema = z.object({
  email: emailSchema,
  password: passwordSchema,
  name: nameSchema,
  role: userRoleSchema,
});

export type RegisterBody = z.infer<typeof registerBodySchema>;

/**
 * Schema for POST /api/auth/login request body.
 */
export const loginBodySchema = z.object({
  email: emailSchema,
  password: z
    .string({ required_error: '密碼為必填欄位' })
    .min(1, '密碼不能為空'),
});

export type LoginBody = z.infer<typeof loginBodySchema>;

/**
 * Schema for POST /api/auth/verify-email request body.
 */
export const verifyEmailBodySchema = z.object({
  token: z
    .string({ required_error: '驗證 Token 為必填欄位' })
    .min(1, '驗證 Token 不能為空'),
});

export type VerifyEmailBody = z.infer<typeof verifyEmailBodySchema>;

/**
 * Schema for POST /api/auth/refresh request body.
 */
export const refreshTokenBodySchema = z.object({
  refreshToken: z
    .string({ required_error: 'Refresh Token 為必填欄位' })
    .min(1, 'Refresh Token 不能為空'),
});

export type RefreshTokenBody = z.infer<typeof refreshTokenBodySchema>;

/**
 * Schema for POST /api/auth/forgot-password request body.
 */
export const forgotPasswordBodySchema = z.object({
  email: emailSchema,
});

export type ForgotPasswordBody = z.infer<typeof forgotPasswordBodySchema>;

/**
 * Schema for POST /api/auth/reset-password request body.
 */
export const resetPasswordBodySchema = z.object({
  token: z
    .string({ required_error: '重設 Token 為必填欄位' })
    .min(1, '重設 Token 不能為空'),
  password: passwordSchema,
});

export type ResetPasswordBody = z.infer<typeof resetPasswordBodySchema>;
