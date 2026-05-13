/**
 * URL Validation Middleware
 *
 * Provides URL input validation including format checking and protocol restriction.
 * Only allows HTTP and HTTPS protocols; rejects dangerous protocols like
 * javascript:, data:, vbscript:, file:, etc.
 *
 * Requirements:
 * - 3.5: Validate URL format and restrict allowed protocols to HTTP and HTTPS
 */

import { z } from 'zod';
import type { Request, Response, NextFunction } from 'express';

// ─── Constants ────────────────────────────────────────────────────────────────

/**
 * Protocols that are explicitly allowed.
 * Only HTTP and HTTPS are permitted per requirement 3.5.
 */
const ALLOWED_PROTOCOLS: ReadonlySet<string> = new Set(['http:', 'https:']);

/**
 * Protocols that are explicitly dangerous and must be rejected.
 * This list is used for fast-path rejection before URL parsing.
 */
const DANGEROUS_PROTOCOL_PATTERNS: RegExp[] = [
  /^javascript\s*:/i,
  /^data\s*:/i,
  /^vbscript\s*:/i,
  /^file\s*:/i,
  /^blob\s*:/i,
  /^about\s*:/i,
  /^ftp\s*:/i,
  /^ftps\s*:/i,
];

// ─── Core Validation Functions ────────────────────────────────────────────────

/**
 * Validates whether a URL string has a valid format and uses an allowed protocol.
 *
 * Only HTTP and HTTPS protocols are accepted. All other protocols — including
 * javascript:, data:, vbscript:, file:, blob:, about:, ftp: — are rejected.
 *
 * @param url - The URL string to validate
 * @returns `true` if the URL is valid and uses an allowed protocol, `false` otherwise
 *
 * @example
 * ```typescript
 * validateUrl('https://example.com')  // true
 * validateUrl('http://example.com')   // true
 * validateUrl('javascript:alert(1)')  // false
 * validateUrl('data:text/html,...')   // false
 * validateUrl('not-a-url')            // false
 * ```
 */
export function validateUrl(url: string): boolean {
  if (typeof url !== 'string' || url.trim().length === 0) {
    return false;
  }

  const trimmed = url.trim();

  // Fast-path: reject known dangerous protocols before URL parsing
  // This handles obfuscated variants like "javascript :" or "JAVASCRIPT:"
  for (const pattern of DANGEROUS_PROTOCOL_PATTERNS) {
    if (pattern.test(trimmed)) {
      return false;
    }
  }

  // Parse the URL using the built-in URL constructor
  // This handles URL encoding, case normalization, and edge cases
  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    // URL constructor throws for invalid URLs
    return false;
  }

  // Only allow HTTP and HTTPS protocols
  // URL.protocol always includes the trailing colon (e.g., "https:")
  return ALLOWED_PROTOCOLS.has(parsed.protocol.toLowerCase());
}

/**
 * Sanitizes a URL by returning it normalized if valid, or null if invalid.
 *
 * For valid URLs, returns the normalized form (as produced by the URL constructor).
 * For invalid or dangerous URLs, returns null.
 *
 * @param url - The URL string to sanitize
 * @returns The normalized URL string if valid, or `null` if invalid/dangerous
 *
 * @example
 * ```typescript
 * sanitizeUrl('HTTPS://Example.COM/path')  // 'https://example.com/path'
 * sanitizeUrl('javascript:alert(1)')       // null
 * sanitizeUrl('not-a-url')                 // null
 * ```
 */
export function sanitizeUrl(url: string): string | null {
  if (!validateUrl(url)) {
    return null;
  }

  try {
    const parsed = new URL(url.trim());
    return parsed.href;
  } catch {
    return null;
  }
}

// ─── Zod Schema ───────────────────────────────────────────────────────────────

/**
 * Zod schema for URL validation.
 *
 * Validates that the input is a non-empty string with a valid URL format
 * and an allowed protocol (HTTP or HTTPS only).
 *
 * @example
 * ```typescript
 * urlSchema.parse('https://example.com')  // passes
 * urlSchema.parse('javascript:alert(1)')  // throws ZodError
 * ```
 */
export const urlSchema = z
  .string()
  .min(1, 'URL 不能為空')
  .refine(validateUrl, {
    message: 'URL 格式無效或使用了不允許的協定，僅允許 HTTP 和 HTTPS',
  });

// ─── Express Middleware Factory ───────────────────────────────────────────────

/**
 * Options for configuring URL validation middleware.
 */
export interface UrlValidationOptions {
  /**
   * The request body fields to validate as URLs.
   * If not specified, validates all string fields that look like URLs.
   */
  fields?: string[];
}

/**
 * Creates an Express middleware that validates URL fields in `req.body`.
 *
 * Returns HTTP 400 with a structured error response when a URL field
 * contains an invalid or dangerous URL.
 *
 * @param options - Optional configuration specifying which fields to validate
 *
 * @example
 * ```typescript
 * import { createUrlValidationMiddleware } from '@secure-shopping/shared';
 *
 * router.post('/product',
 *   createUrlValidationMiddleware({ fields: ['imageUrl', 'productUrl'] }),
 *   handler
 * );
 * ```
 */
export function createUrlValidationMiddleware(options?: UrlValidationOptions) {
  return function urlValidationMiddleware(
    req: Request,
    res: Response,
    next: NextFunction,
  ): void {
    if (!req.body || typeof req.body !== 'object') {
      next();
      return;
    }

    const errors: Array<{ field: string; message: string; code: string }> = [];

    if (options?.fields && options.fields.length > 0) {
      // Validate only the specified fields
      for (const field of options.fields) {
        const value = (req.body as Record<string, unknown>)[field];
        if (typeof value === 'string' && value.trim().length > 0) {
          if (!validateUrl(value)) {
            errors.push({
              field,
              message: `欄位 "${field}" 包含無效的 URL 或不允許的協定`,
              code: 'INVALID_URL',
            });
          }
        }
      }
    } else {
      // Auto-detect and validate all string fields that look like URLs
      const urlFields = findUrlFields(req.body as Record<string, unknown>);
      for (const { field, value } of urlFields) {
        if (!validateUrl(value)) {
          errors.push({
            field,
            message: `欄位 "${field}" 包含無效的 URL 或不允許的協定`,
            code: 'INVALID_URL',
          });
        }
      }
    }

    if (errors.length > 0) {
      res.status(400).json({
        error: {
          code: 'URL_VALIDATION_ERROR',
          message: 'URL 驗證失敗，請檢查並修正以下問題',
          details: errors,
          timestamp: new Date().toISOString(),
          requestId: (req.headers['x-request-id'] as string) || 'unknown',
        },
      });
      return;
    }

    next();
  };
}

// ─── Internal Helpers ─────────────────────────────────────────────────────────

/**
 * Recursively finds all string fields in an object that appear to be URLs
 * (i.e., contain "://" or start with a known protocol prefix).
 */
function findUrlFields(
  obj: Record<string, unknown>,
  prefix = '',
): Array<{ field: string; value: string }> {
  const results: Array<{ field: string; value: string }> = [];

  for (const [key, value] of Object.entries(obj)) {
    const fieldPath = prefix ? `${prefix}.${key}` : key;

    if (typeof value === 'string' && looksLikeUrl(value)) {
      results.push({ field: fieldPath, value });
    } else if (value !== null && typeof value === 'object' && !Array.isArray(value)) {
      results.push(...findUrlFields(value as Record<string, unknown>, fieldPath));
    } else if (Array.isArray(value)) {
      value.forEach((item, index) => {
        if (typeof item === 'string' && looksLikeUrl(item)) {
          results.push({ field: `${fieldPath}[${index}]`, value: item });
        } else if (item !== null && typeof item === 'object') {
          results.push(
            ...findUrlFields(item as Record<string, unknown>, `${fieldPath}[${index}]`),
          );
        }
      });
    }
  }

  return results;
}

/**
 * Heuristic check: does this string look like it could be a URL?
 * Used to auto-detect URL fields when no explicit field list is provided.
 */
function looksLikeUrl(value: string): boolean {
  const trimmed = value.trim().toLowerCase();
  return (
    trimmed.includes('://') ||
    trimmed.startsWith('javascript:') ||
    trimmed.startsWith('data:') ||
    trimmed.startsWith('vbscript:') ||
    trimmed.startsWith('file:') ||
    trimmed.startsWith('blob:') ||
    trimmed.startsWith('about:')
  );
}
