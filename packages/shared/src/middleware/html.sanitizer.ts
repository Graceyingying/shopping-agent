/**
 * HTML Sanitization Middleware
 *
 * Provides HTML content sanitization to prevent XSS attacks.
 * Uses sanitize-html to strip dangerous tags, attributes, and JavaScript.
 *
 * Requirements:
 * - 3.2: Sanitize or escape all HTML content when user input contains HTML tags
 * - 3.6: Reject inputs containing JavaScript code to prevent XSS
 */

import sanitizeHtml from 'sanitize-html';
import type { Request, Response, NextFunction } from 'express';

// ─── Configuration ────────────────────────────────────────────────────────────

/**
 * Allowed HTML tags — a safe subset for user-generated content.
 * Excludes all executable or potentially dangerous tags.
 */
const ALLOWED_TAGS: string[] = [
  'p',
  'br',
  'strong',
  'b',
  'em',
  'i',
  'u',
  'ul',
  'ol',
  'li',
  'a',
  'span',
  'blockquote',
  'code',
  'pre',
  'h1',
  'h2',
  'h3',
  'h4',
  'h5',
  'h6',
];

/**
 * Allowed attributes per tag.
 * Only `href` on `<a>` is permitted, and only with safe protocols.
 */
const ALLOWED_ATTRIBUTES: sanitizeHtml.IOptions['allowedAttributes'] = {
  a: ['href', 'title', 'target'],
  span: ['class'],
  code: ['class'],
  pre: ['class'],
};

/**
 * Allowed URL schemes for href attributes.
 * Explicitly excludes javascript:, data:, vbscript:, etc.
 */
const ALLOWED_SCHEMES: string[] = ['http', 'https', 'mailto'];

/**
 * sanitize-html options used for all sanitization calls.
 */
const SANITIZE_OPTIONS: sanitizeHtml.IOptions = {
  allowedTags: ALLOWED_TAGS,
  allowedAttributes: ALLOWED_ATTRIBUTES,
  allowedSchemes: ALLOWED_SCHEMES,
  allowedSchemesByTag: {
    a: ALLOWED_SCHEMES,
  },
  // Disallow all data URIs
  allowedSchemesAppliedToAttributes: ['href', 'src', 'action'],
  // Strip (do not escape) disallowed tags
  disallowedTagsMode: 'discard',
  // Enforce safe URL schemes on href
  enforceHtmlBoundary: false,
};

// ─── JavaScript Detection Patterns ───────────────────────────────────────────

/**
 * Patterns that indicate the presence of JavaScript code or XSS vectors.
 * Checked against the raw (un-sanitized) input.
 */
const JS_PATTERNS: RegExp[] = [
  /<script[\s\S]*?>/i,                    // <script> tags
  /<\/script>/i,                          // </script> closing tags
  /javascript\s*:/i,                      // javascript: protocol
  /vbscript\s*:/i,                        // vbscript: protocol
  /on\w+\s*=/i,                           // event handlers: onclick=, onload=, etc.
  /data\s*:\s*text\/html/i,               // data:text/html URIs
  /data\s*:\s*application\/javascript/i,  // data:application/javascript URIs
  /<iframe[\s\S]*?>/i,                    // <iframe> tags
  /<object[\s\S]*?>/i,                    // <object> tags
  /<embed[\s\S]*?>/i,                     // <embed> tags
  /<form[\s\S]*?>/i,                      // <form> tags (can be used for CSRF)
  /expression\s*\(/i,                     // CSS expression() (IE-specific XSS)
  /eval\s*\(/i,                           // eval() calls
  /document\s*\.\s*cookie/i,             // document.cookie access
  /document\s*\.\s*write/i,              // document.write calls
  /window\s*\.\s*location/i,             // window.location manipulation
  /\.innerHTML\s*=/i,                     // innerHTML assignment
  /\.outerHTML\s*=/i,                     // outerHTML assignment
];

// ─── Core Functions ───────────────────────────────────────────────────────────

/**
 * Sanitizes HTML content by stripping dangerous tags and attributes.
 *
 * Removes all tags not in the allowed list, strips event handlers,
 * and enforces safe URL schemes on href attributes.
 *
 * @param input - Raw user input that may contain HTML
 * @returns Sanitized string safe for rendering
 */
export function sanitizeHtmlContent(input: string): string {
  if (typeof input !== 'string') {
    return '';
  }

  if (input.length === 0) {
    return '';
  }

  return sanitizeHtml(input, SANITIZE_OPTIONS);
}

/**
 * Detects whether the input contains JavaScript code or XSS vectors.
 *
 * Checks against a set of known dangerous patterns including script tags,
 * event handlers, javascript: protocol, and other XSS vectors.
 *
 * @param input - Raw user input to inspect
 * @returns `true` if JavaScript or XSS patterns are detected
 */
export function containsJavaScript(input: string): boolean {
  if (typeof input !== 'string' || input.length === 0) {
    return false;
  }

  return JS_PATTERNS.some((pattern) => pattern.test(input));
}

/**
 * Combined sanitization function that both detects JavaScript and sanitizes HTML.
 *
 * @param input - Raw user input
 * @returns Object with the sanitized string and a flag indicating if script was found
 */
export function sanitizeInput(input: string): {
  sanitized: string;
  containsScript: boolean;
} {
  if (typeof input !== 'string') {
    return { sanitized: '', containsScript: false };
  }

  const containsScript = containsJavaScript(input);
  const sanitized = sanitizeHtmlContent(input);

  return { sanitized, containsScript };
}

// ─── Express Middleware ───────────────────────────────────────────────────────

/**
 * Express middleware that sanitizes all string fields in `req.body`.
 *
 * - If any field contains JavaScript code, the request is rejected with 400.
 * - Otherwise, all string fields are sanitized in-place before passing to
 *   the next handler.
 *
 * Only processes `req.body` (JSON/form bodies). Does not modify query params
 * or path params — those should be validated separately.
 *
 * @example
 * ```typescript
 * import { htmlSanitizationMiddleware } from '@secure-shopping/shared';
 *
 * app.use(express.json());
 * app.use(htmlSanitizationMiddleware);
 * ```
 */
export function htmlSanitizationMiddleware(
  req: Request,
  res: Response,
  next: NextFunction,
): void {
  if (!req.body || typeof req.body !== 'object') {
    next();
    return;
  }

  // Check for JavaScript in any string field before sanitizing
  const jsFields = findJavaScriptFields(req.body);
  if (jsFields.length > 0) {
    res.status(400).json({
      error: {
        code: 'XSS_DETECTED',
        message: '輸入包含不允許的 JavaScript 程式碼',
        details: jsFields.map((field) => ({
          field,
          message: '此欄位包含 JavaScript 程式碼，已被拒絕',
          code: 'contains_javascript',
        })),
        timestamp: new Date().toISOString(),
        requestId: (req.headers['x-request-id'] as string) || 'unknown',
      },
    });
    return;
  }

  // Sanitize all string fields in-place
  req.body = sanitizeObjectFields(req.body);
  next();
}

// ─── Internal Helpers ─────────────────────────────────────────────────────────

/**
 * Recursively finds all object keys whose string values contain JavaScript.
 */
function findJavaScriptFields(
  obj: Record<string, unknown>,
  prefix = '',
): string[] {
  const fields: string[] = [];

  for (const [key, value] of Object.entries(obj)) {
    const fieldPath = prefix ? `${prefix}.${key}` : key;

    if (typeof value === 'string' && containsJavaScript(value)) {
      fields.push(fieldPath);
    } else if (value !== null && typeof value === 'object' && !Array.isArray(value)) {
      fields.push(...findJavaScriptFields(value as Record<string, unknown>, fieldPath));
    } else if (Array.isArray(value)) {
      value.forEach((item, index) => {
        if (typeof item === 'string' && containsJavaScript(item)) {
          fields.push(`${fieldPath}[${index}]`);
        } else if (item !== null && typeof item === 'object') {
          fields.push(
            ...findJavaScriptFields(item as Record<string, unknown>, `${fieldPath}[${index}]`),
          );
        }
      });
    }
  }

  return fields;
}

/**
 * Recursively sanitizes all string fields in an object.
 */
function sanitizeObjectFields(obj: Record<string, unknown>): Record<string, unknown> {
  const result: Record<string, unknown> = {};

  for (const [key, value] of Object.entries(obj)) {
    if (typeof value === 'string') {
      result[key] = sanitizeHtmlContent(value);
    } else if (Array.isArray(value)) {
      result[key] = value.map((item) => {
        if (typeof item === 'string') {
          return sanitizeHtmlContent(item);
        } else if (item !== null && typeof item === 'object') {
          return sanitizeObjectFields(item as Record<string, unknown>);
        }
        return item;
      });
    } else if (value !== null && typeof value === 'object') {
      result[key] = sanitizeObjectFields(value as Record<string, unknown>);
    } else {
      result[key] = value;
    }
  }

  return result;
}
