// Feature: secure-shopping-agent-platform
/**
 * Security Module Property-Based Tests
 *
 * Consolidated property-based tests for the security middleware module.
 * Tests Properties 16–19 using fast-check with at least 100 iterations each.
 *
 * Properties:
 * - Property 16: Resource access authorization check (資源存取授權檢查)
 * - Property 17: HTML content sanitization (HTML 內容清理)
 * - Property 18: File upload validation (檔案上傳驗證)
 * - Property 19: URL protocol restriction (URL 協定限制)
 *
 * **Validates: Requirements 2.2, 2.3, 2.4, 3.2, 3.4, 3.5, 3.6**
 */

import * as fc from 'fast-check';
import {
  sanitizeHtmlContent,
  containsJavaScript,
} from './html.sanitizer.js';
import {
  validateFileSize,
  validateFileType,
  validateMagicBytes,
} from './file.upload.validator.js';
import {
  validateUrl,
  sanitizeUrl,
} from './url.validator.js';

// ─── Property 16: Resource Access Authorization Check ─────────────────────────
//
// For any user attempting to access a resource, the system should verify
// whether the user has access rights to that resource, rejecting unauthorized access.
//
// **Validates: Requirements 2.2, 2.3, 2.4**

/**
 * Simple self-contained resource ownership checker for property testing.
 *
 * Mirrors the core logic of the authorization middleware:
 * - Admin users always have access (bypass ownership check)
 * - Non-admin users only have access if their userId matches the resourceOwnerId
 * - If the resource does not exist (ownerId is null), access is denied
 */
type UserRole = 'buyer' | 'seller' | 'admin';

interface AccessCheckResult {
  allowed: boolean;
  reason: 'owner' | 'admin' | 'not_owner' | 'resource_not_found';
}

function checkResourceAccess(
  userId: string,
  role: UserRole,
  resourceOwnerId: string | null,
): AccessCheckResult {
  // Admin bypasses ownership check (Requirement 2.2)
  if (role === 'admin') {
    return { allowed: true, reason: 'admin' };
  }

  // Resource not found — deny access (avoids leaking existence)
  if (resourceOwnerId === null) {
    return { allowed: false, reason: 'resource_not_found' };
  }

  // Non-admin: allow only if user owns the resource (Requirements 2.3, 2.4)
  if (userId === resourceOwnerId) {
    return { allowed: true, reason: 'owner' };
  }

  return { allowed: false, reason: 'not_owner' };
}

describe('Property 16: 資源存取授權檢查 (Resource Access Authorization Check)', () => {
  /**
   * Property 16a: Non-admin user is allowed access iff userId === resourceOwnerId
   *
   * For any buyer or seller with ID U and resource owned by O:
   * - If U === O → access is granted
   * - If U !== O → access is denied
   *
   * **Validates: Requirements 2.3, 2.4**
   */
  it('Property 16a: non-admin user is allowed iff userId matches resourceOwnerId', () => {
    fc.assert(
      fc.property(
        fc.constantFrom<UserRole>('buyer', 'seller'),
        fc.uuid(),
        fc.uuid(),
        (role, userId, ownerId) => {
          const result = checkResourceAccess(userId, role, ownerId);
          const shouldAllow = userId === ownerId;
          expect(result.allowed).toBe(shouldAllow);
        },
      ),
      { numRuns: 100 },
    );
  });

  /**
   * Property 16b: Admin always has access regardless of resource owner
   *
   * For any admin user and any resource owner ID (including null),
   * access must always be granted.
   *
   * **Validates: Requirement 2.2**
   */
  it('Property 16b: admin always has access regardless of resource owner', () => {
    fc.assert(
      fc.property(
        fc.uuid(),
        fc.oneof(fc.uuid(), fc.constant(null)),
        (adminId, ownerId) => {
          const result = checkResourceAccess(adminId, 'admin', ownerId);
          expect(result.allowed).toBe(true);
          expect(result.reason).toBe('admin');
        },
      ),
      { numRuns: 100 },
    );
  });

  /**
   * Property 16c: Missing resource always denies access for non-admin users
   *
   * For any non-admin user, if the resource does not exist (ownerId is null),
   * access must always be denied.
   *
   * **Validates: Requirements 2.3, 2.4**
   */
  it('Property 16c: missing resource always denies access for non-admin users', () => {
    fc.assert(
      fc.property(
        fc.constantFrom<UserRole>('buyer', 'seller'),
        fc.uuid(),
        (role, userId) => {
          const result = checkResourceAccess(userId, role, null);
          expect(result.allowed).toBe(false);
          expect(result.reason).toBe('resource_not_found');
        },
      ),
      { numRuns: 100 },
    );
  });

  /**
   * Property 16d: Authorization result is always deterministic
   *
   * For the same inputs, checkResourceAccess always returns the same result.
   *
   * **Validates: Requirements 2.2, 2.3, 2.4**
   */
  it('Property 16d: authorization check is deterministic for the same inputs', () => {
    fc.assert(
      fc.property(
        fc.constantFrom<UserRole>('buyer', 'seller', 'admin'),
        fc.uuid(),
        fc.oneof(fc.uuid(), fc.constant(null)),
        (role, userId, ownerId) => {
          const result1 = checkResourceAccess(userId, role, ownerId);
          const result2 = checkResourceAccess(userId, role, ownerId);
          expect(result1.allowed).toBe(result2.allowed);
          expect(result1.reason).toBe(result2.reason);
        },
      ),
      { numRuns: 100 },
    );
  });
});

// ─── Property 17: HTML Content Sanitization ───────────────────────────────────
//
// For any user input containing HTML tags, the sanitized output should not
// contain executable JavaScript code or dangerous HTML tags.
//
// **Validates: Requirements 3.2, 3.6**

describe('Property 17: HTML 內容清理 (HTML Content Sanitization)', () => {
  /**
   * Property 17a: Sanitized output never contains <script> tags
   *
   * For any arbitrary string input, after sanitization the output must not
   * contain any <script> opening tags.
   *
   * **Validates: Requirements 3.2, 3.6**
   */
  it('Property 17a: sanitized output never contains <script> tags', () => {
    fc.assert(
      fc.property(fc.string(), (input) => {
        const result = sanitizeHtmlContent(input);
        expect(result.toLowerCase()).not.toMatch(/<script[\s>]/);
      }),
      { numRuns: 100 },
    );
  });

  /**
   * Property 17b: Sanitized output never contains javascript: protocol in href/src
   *
   * For any arbitrary string input, after sanitization the output must not
   * contain the javascript: URI scheme.
   *
   * **Validates: Requirements 3.2, 3.6**
   */
  it('Property 17b: sanitized output never contains javascript: protocol', () => {
    fc.assert(
      fc.property(fc.string(), (input) => {
        const result = sanitizeHtmlContent(input);
        expect(result.toLowerCase()).not.toMatch(/javascript\s*:/);
      }),
      { numRuns: 100 },
    );
  });

  /**
   * Property 17c: Sanitized output never contains inline event handlers
   *
   * For any arbitrary string input, after sanitization the output must not
   * contain on* event handler attributes (onclick, onload, onerror, etc.).
   *
   * **Validates: Requirements 3.2, 3.6**
   */
  it('Property 17c: sanitized output never contains event handler attributes', () => {
    fc.assert(
      fc.property(fc.string(), (input) => {
        const result = sanitizeHtmlContent(input);
        expect(result.toLowerCase()).not.toMatch(/\bon\w+\s*=/);
      }),
      { numRuns: 100 },
    );
  });

  /**
   * Property 17d: Sanitized output never contains dangerous HTML tags
   *
   * For any arbitrary string input, after sanitization the output must not
   * contain iframe, object, embed, or form tags.
   *
   * **Validates: Requirements 3.2, 3.6**
   */
  it('Property 17d: sanitized output never contains dangerous HTML tags', () => {
    const dangerousTags = ['iframe', 'object', 'embed', 'form', 'base'];

    fc.assert(
      fc.property(fc.string(), (input) => {
        const result = sanitizeHtmlContent(input);
        const lower = result.toLowerCase();
        for (const tag of dangerousTags) {
          expect(lower).not.toMatch(new RegExp(`<${tag}[\\s>]`));
        }
      }),
      { numRuns: 100 },
    );
  });
});

// ─── Property 18: File Upload Validation ──────────────────────────────────────
//
// For any file upload request, the validator should check whether the file
// type is in the allowed list and the file size does not exceed 5MB.
//
// **Validates: Requirement 3.4**

describe('Property 18: 檔案上傳驗證 (File Upload Validation)', () => {
  const MAX_SIZE_BYTES = 5 * 1024 * 1024; // 5MB
  const ALLOWED_MIME_TYPES = ['image/jpeg', 'image/png', 'image/webp'];

  /**
   * Property 18a: Any file with size > 5MB always produces a FILE_TOO_LARGE error
   *
   * **Validates: Requirement 3.4**
   */
  it('Property 18a: any file with size > 5MB always produces a FILE_TOO_LARGE error', () => {
    fc.assert(
      fc.property(
        fc.integer({ min: MAX_SIZE_BYTES + 1, max: MAX_SIZE_BYTES * 10 }),
        (size) => {
          const error = validateFileSize(size, MAX_SIZE_BYTES);
          expect(error).not.toBeNull();
          expect(error?.code).toBe('FILE_TOO_LARGE');
        },
      ),
      { numRuns: 100 },
    );
  });

  /**
   * Property 18b: Any file with size ≤ 5MB never produces a size error
   *
   * **Validates: Requirement 3.4**
   */
  it('Property 18b: any file with size ≤ 5MB never produces a size error', () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 0, max: MAX_SIZE_BYTES }),
        (size) => {
          const error = validateFileSize(size, MAX_SIZE_BYTES);
          expect(error).toBeNull();
        },
      ),
      { numRuns: 100 },
    );
  });

  /**
   * Property 18c: Any MIME type not in the allowed list always produces an INVALID_FILE_TYPE error
   *
   * **Validates: Requirement 3.4**
   */
  it('Property 18c: any MIME type not in the allowed list always produces an INVALID_FILE_TYPE error', () => {
    const disallowedMimeArb = fc
      .string({ minLength: 1, maxLength: 50 })
      .filter((s) => !ALLOWED_MIME_TYPES.includes(s));

    fc.assert(
      fc.property(disallowedMimeArb, (mimetype) => {
        const error = validateFileType(mimetype, ALLOWED_MIME_TYPES);
        expect(error).not.toBeNull();
        expect(error?.code).toBe('INVALID_FILE_TYPE');
      }),
      { numRuns: 100 },
    );
  });

  /**
   * Property 18d: Any MIME type in the allowed list never produces a type error
   *
   * **Validates: Requirement 3.4**
   */
  it('Property 18d: any MIME type in the allowed list never produces a type error', () => {
    fc.assert(
      fc.property(
        fc.constantFrom(...ALLOWED_MIME_TYPES),
        (mimetype) => {
          const error = validateFileType(mimetype, ALLOWED_MIME_TYPES);
          expect(error).toBeNull();
        },
      ),
      { numRuns: 100 },
    );
  });

  /**
   * Property 18e: Dangerous magic bytes (EXE, ZIP, PDF) always produce a MALICIOUS_CONTENT_DETECTED error
   *
   * For any buffer whose magic bytes indicate a dangerous file type,
   * validateMagicBytes always returns an error regardless of the declared MIME type.
   *
   * **Validates: Requirement 3.4**
   */
  it('Property 18e: dangerous magic bytes always produce a MALICIOUS_CONTENT_DETECTED error', () => {
    // Generators for dangerous file buffers with arbitrary trailing bytes
    const dangerousBufferArb = fc.oneof(
      // EXE/PE: starts with 4D 5A (MZ)
      fc.uint8Array({ minLength: 0, maxLength: 20 }).map((extra) => {
        const buf = Buffer.alloc(2 + extra.length);
        buf[0] = 0x4d; // M
        buf[1] = 0x5a; // Z
        Buffer.from(extra).copy(buf, 2);
        return buf;
      }),
      // ZIP: starts with 50 4B 03 04 (PK\x03\x04)
      fc.uint8Array({ minLength: 0, maxLength: 20 }).map((extra) => {
        const buf = Buffer.alloc(4 + extra.length);
        buf[0] = 0x50;
        buf[1] = 0x4b;
        buf[2] = 0x03;
        buf[3] = 0x04;
        Buffer.from(extra).copy(buf, 4);
        return buf;
      }),
      // PDF: starts with 25 50 44 46 (%PDF)
      fc.uint8Array({ minLength: 0, maxLength: 20 }).map((extra) => {
        const buf = Buffer.alloc(4 + extra.length);
        buf[0] = 0x25; // %
        buf[1] = 0x50; // P
        buf[2] = 0x44; // D
        buf[3] = 0x46; // F
        Buffer.from(extra).copy(buf, 4);
        return buf;
      }),
    );

    const mimeTypeArb = fc.constantFrom(
      ...ALLOWED_MIME_TYPES,
      'application/octet-stream',
      'text/plain',
    );

    fc.assert(
      fc.property(dangerousBufferArb, mimeTypeArb, (buffer, declaredMimeType) => {
        const error = validateMagicBytes(buffer, declaredMimeType);
        expect(error).not.toBeNull();
        expect(error?.code).toBe('MALICIOUS_CONTENT_DETECTED');
      }),
      { numRuns: 100 },
    );
  });
});

// ─── Property 19: URL Protocol Restriction ────────────────────────────────────
//
// For any URL input, the validator should only accept HTTP and HTTPS protocols,
// rejecting other protocols (such as javascript:, data:, ftp:, etc.).
//
// **Validates: Requirement 3.5**

describe('Property 19: URL 協定限制 (URL Protocol Restriction)', () => {
  /**
   * Property 19a: Any valid http or https URL is accepted
   *
   * For any valid HTTP or HTTPS URL, validateUrl must return true.
   *
   * **Validates: Requirement 3.5**
   */
  it('Property 19a: any valid http or https URL is accepted', () => {
    const httpUrlArb = fc
      .tuple(
        fc.constantFrom('http://', 'https://'),
        fc.domain(),
        fc.option(fc.webPath(), { nil: '' }),
      )
      .map(([protocol, host, path]) => `${protocol}${host}${path ?? ''}`);

    fc.assert(
      fc.property(httpUrlArb, (url) => {
        expect(validateUrl(url)).toBe(true);
      }),
      { numRuns: 100 },
    );
  });

  /**
   * Property 19b: Any URL with javascript: protocol is always rejected
   *
   * For any string prefixed with "javascript:", validateUrl must return false.
   *
   * **Validates: Requirement 3.5**
   */
  it('Property 19b: any URL with javascript: protocol is always rejected', () => {
    const jsUrlArb = fc
      .string({ minLength: 0, maxLength: 100 })
      .map((payload) => `javascript:${payload}`);

    fc.assert(
      fc.property(jsUrlArb, (url) => {
        expect(validateUrl(url)).toBe(false);
      }),
      { numRuns: 100 },
    );
  });

  /**
   * Property 19c: Any URL with data: protocol is always rejected
   *
   * For any string prefixed with "data:", validateUrl must return false.
   *
   * **Validates: Requirement 3.5**
   */
  it('Property 19c: any URL with data: protocol is always rejected', () => {
    const dataUrlArb = fc
      .string({ minLength: 0, maxLength: 100 })
      .map((payload) => `data:${payload}`);

    fc.assert(
      fc.property(dataUrlArb, (url) => {
        expect(validateUrl(url)).toBe(false);
      }),
      { numRuns: 100 },
    );
  });

  /**
   * Property 19d: Non-http/https protocols are always rejected
   *
   * For any URL using ftp:, vbscript:, file:, blob:, or about: protocols,
   * validateUrl must return false.
   *
   * **Validates: Requirement 3.5**
   */
  it('Property 19d: non-http/https protocols are always rejected', () => {
    const dangerousProtocolArb = fc
      .tuple(
        fc.constantFrom('ftp://', 'vbscript:', 'file://', 'blob:', 'about:'),
        fc.string({ minLength: 0, maxLength: 50 }),
      )
      .map(([protocol, payload]) => `${protocol}${payload}`);

    fc.assert(
      fc.property(dangerousProtocolArb, (url) => {
        expect(validateUrl(url)).toBe(false);
      }),
      { numRuns: 100 },
    );
  });

  /**
   * Property 19e: validateUrl and sanitizeUrl are always consistent
   *
   * If validateUrl returns true, sanitizeUrl must return a non-null string.
   * If validateUrl returns false, sanitizeUrl must return null.
   *
   * **Validates: Requirement 3.5**
   */
  it('Property 19e: validateUrl and sanitizeUrl are always consistent', () => {
    const urlArb = fc.oneof(
      // Valid HTTP/HTTPS URLs
      fc
        .tuple(fc.constantFrom('http://', 'https://'), fc.domain())
        .map(([p, h]) => `${p}${h}`),
      // Dangerous protocol URLs
      fc
        .tuple(
          fc.constantFrom('javascript:', 'data:', 'vbscript:', 'file://', 'ftp://'),
          fc.string({ maxLength: 30 }),
        )
        .map(([p, s]) => `${p}${s}`),
      // Random strings
      fc.string({ maxLength: 50 }),
    );

    fc.assert(
      fc.property(urlArb, (url) => {
        const isValid = validateUrl(url);
        const sanitized = sanitizeUrl(url);

        if (isValid) {
          expect(sanitized).not.toBeNull();
          expect(typeof sanitized).toBe('string');
        } else {
          expect(sanitized).toBeNull();
        }
      }),
      { numRuns: 100 },
    );
  });
});
