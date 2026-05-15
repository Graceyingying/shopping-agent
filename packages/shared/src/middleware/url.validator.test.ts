/**
 * Tests for URL Validation
 *
 * // Feature: secure-shopping-agent-platform, Property 19: URL 協定限制
 *
 * Requirements:
 * - 3.5: Validate URL format and restrict allowed protocols to HTTP and HTTPS
 *
 * **Validates: Requirements 3.5**
 */

import * as fc from 'fast-check';
import type { Request, Response, NextFunction } from 'express';
import {
  validateUrl,
  sanitizeUrl,
  urlSchema,
  createUrlValidationMiddleware,
} from './url.validator.js';

// ─── Unit Tests: validateUrl ──────────────────────────────────────────────────

describe('validateUrl', () => {
  // Valid HTTP/HTTPS URLs
  it('accepts a valid https URL', () => {
    expect(validateUrl('https://example.com')).toBe(true);
  });

  it('accepts a valid http URL', () => {
    expect(validateUrl('http://example.com')).toBe(true);
  });

  it('accepts https URL with path', () => {
    expect(validateUrl('https://example.com/path/to/page')).toBe(true);
  });

  it('accepts https URL with query string', () => {
    expect(validateUrl('https://example.com/search?q=test&page=1')).toBe(true);
  });

  it('accepts https URL with port', () => {
    expect(validateUrl('https://example.com:8443/api')).toBe(true);
  });

  it('accepts http URL with port', () => {
    expect(validateUrl('http://localhost:3000')).toBe(true);
  });

  it('accepts https URL with fragment', () => {
    expect(validateUrl('https://example.com/page#section')).toBe(true);
  });

  it('accepts https URL with subdomain', () => {
    expect(validateUrl('https://api.example.com/v1/users')).toBe(true);
  });

  it('accepts https URL with authentication info', () => {
    expect(validateUrl('https://user:pass@example.com')).toBe(true);
  });

  it('accepts uppercase HTTPS protocol', () => {
    expect(validateUrl('HTTPS://example.com')).toBe(true);
  });

  it('accepts mixed-case HTTP protocol', () => {
    expect(validateUrl('Http://example.com')).toBe(true);
  });

  // Dangerous protocols — must be rejected
  it('rejects javascript: protocol', () => {
    expect(validateUrl('javascript:alert(1)')).toBe(false);
  });

  it('rejects javascript: with spaces', () => {
    expect(validateUrl('javascript :alert(1)')).toBe(false);
  });

  it('rejects JAVASCRIPT: (uppercase)', () => {
    expect(validateUrl('JAVASCRIPT:alert(1)')).toBe(false);
  });

  it('rejects data: protocol', () => {
    expect(validateUrl('data:text/html,<script>alert(1)</script>')).toBe(false);
  });

  it('rejects data:text/html URI', () => {
    expect(validateUrl('data:text/html;base64,PHNjcmlwdD5hbGVydCgxKTwvc2NyaXB0Pg==')).toBe(false);
  });

  it('rejects vbscript: protocol', () => {
    expect(validateUrl('vbscript:MsgBox("XSS")')).toBe(false);
  });

  it('rejects file: protocol', () => {
    expect(validateUrl('file:///etc/passwd')).toBe(false);
  });

  it('rejects blob: protocol', () => {
    expect(validateUrl('blob:https://example.com/uuid')).toBe(false);
  });

  it('rejects about: protocol', () => {
    expect(validateUrl('about:blank')).toBe(false);
  });

  it('rejects ftp: protocol', () => {
    expect(validateUrl('ftp://files.example.com')).toBe(false);
  });

  // Invalid URL formats
  it('rejects a plain string without protocol', () => {
    expect(validateUrl('not-a-url')).toBe(false);
  });

  it('rejects an empty string', () => {
    expect(validateUrl('')).toBe(false);
  });

  it('rejects a whitespace-only string', () => {
    expect(validateUrl('   ')).toBe(false);
  });

  it('rejects null (non-string input)', () => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    expect(validateUrl(null as any)).toBe(false);
  });

  it('rejects undefined (non-string input)', () => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    expect(validateUrl(undefined as any)).toBe(false);
  });

  it('rejects a URL with no host', () => {
    expect(validateUrl('https://')).toBe(false);
  });

  it('rejects a relative URL', () => {
    expect(validateUrl('/relative/path')).toBe(false);
  });

  it('rejects a protocol-relative URL', () => {
    expect(validateUrl('//example.com')).toBe(false);
  });
});

// ─── Unit Tests: sanitizeUrl ──────────────────────────────────────────────────

describe('sanitizeUrl', () => {
  it('returns normalized URL for a valid https URL', () => {
    const result = sanitizeUrl('https://example.com');
    expect(result).not.toBeNull();
    expect(result).toContain('https://example.com');
  });

  it('returns normalized URL for a valid http URL', () => {
    const result = sanitizeUrl('http://example.com');
    expect(result).not.toBeNull();
    expect(result).toContain('http://example.com');
  });

  it('normalizes the URL (lowercases host)', () => {
    const result = sanitizeUrl('HTTPS://EXAMPLE.COM/Path');
    expect(result).not.toBeNull();
    // URL constructor normalizes the host to lowercase
    expect(result).toContain('https://example.com');
  });

  it('returns null for javascript: protocol', () => {
    expect(sanitizeUrl('javascript:alert(1)')).toBeNull();
  });

  it('returns null for data: protocol', () => {
    expect(sanitizeUrl('data:text/html,<h1>test</h1>')).toBeNull();
  });

  it('returns null for vbscript: protocol', () => {
    expect(sanitizeUrl('vbscript:MsgBox("XSS")')).toBeNull();
  });

  it('returns null for file: protocol', () => {
    expect(sanitizeUrl('file:///etc/passwd')).toBeNull();
  });

  it('returns null for an invalid URL', () => {
    expect(sanitizeUrl('not-a-url')).toBeNull();
  });

  it('returns null for an empty string', () => {
    expect(sanitizeUrl('')).toBeNull();
  });

  it('returns a string (not null) for valid URLs', () => {
    const result = sanitizeUrl('https://example.com/path?q=1#hash');
    expect(typeof result).toBe('string');
  });
});

// ─── Unit Tests: urlSchema (Zod) ──────────────────────────────────────────────

describe('urlSchema', () => {
  it('passes for a valid https URL', () => {
    expect(() => urlSchema.parse('https://example.com')).not.toThrow();
  });

  it('passes for a valid http URL', () => {
    expect(() => urlSchema.parse('http://example.com')).not.toThrow();
  });

  it('throws for javascript: protocol', () => {
    expect(() => urlSchema.parse('javascript:alert(1)')).toThrow();
  });

  it('throws for data: protocol', () => {
    expect(() => urlSchema.parse('data:text/html,test')).toThrow();
  });

  it('throws for an empty string', () => {
    expect(() => urlSchema.parse('')).toThrow();
  });

  it('throws for a non-URL string', () => {
    expect(() => urlSchema.parse('not-a-url')).toThrow();
  });

  it('returns the URL string on success', () => {
    const result = urlSchema.parse('https://example.com');
    expect(result).toBe('https://example.com');
  });
});

// ─── Unit Tests: createUrlValidationMiddleware ────────────────────────────────

function makeReq(body: unknown = {}): Request {
  return {
    headers: { 'x-request-id': 'test-req-id' },
    body,
  } as unknown as Request;
}

interface ResMock {
  res: Response;
  statusCode: () => number;
  body: () => unknown;
}

function makeRes(): ResMock {
  let _statusCode = 200;
  let _body: unknown = undefined;

  const res = {
    status(code: number) {
      _statusCode = code;
      return res;
    },
    json(data: unknown) {
      _body = data;
      return res;
    },
  } as unknown as Response;

  return { res, statusCode: () => _statusCode, body: () => _body };
}

describe('createUrlValidationMiddleware', () => {
  const next: NextFunction = jest.fn();

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('calls next() when body is null', () => {
    const middleware = createUrlValidationMiddleware({ fields: ['url'] });
    const req = makeReq(null);
    const mock = makeRes();

    middleware(req, mock.res, next);

    expect(next).toHaveBeenCalledTimes(1);
  });

  it('calls next() when body is not an object', () => {
    const middleware = createUrlValidationMiddleware({ fields: ['url'] });
    const req = makeReq('plain string');
    const mock = makeRes();

    middleware(req, mock.res, next);

    expect(next).toHaveBeenCalledTimes(1);
  });

  it('calls next() for a valid https URL in specified field', () => {
    const middleware = createUrlValidationMiddleware({ fields: ['imageUrl'] });
    const req = makeReq({ imageUrl: 'https://example.com/image.jpg' });
    const mock = makeRes();

    middleware(req, mock.res, next);

    expect(next).toHaveBeenCalledTimes(1);
  });

  it('calls next() for a valid http URL in specified field', () => {
    const middleware = createUrlValidationMiddleware({ fields: ['link'] });
    const req = makeReq({ link: 'http://example.com' });
    const mock = makeRes();

    middleware(req, mock.res, next);

    expect(next).toHaveBeenCalledTimes(1);
  });

  it('returns 400 for javascript: protocol in specified field', () => {
    const middleware = createUrlValidationMiddleware({ fields: ['url'] });
    const req = makeReq({ url: 'javascript:alert(1)' });
    const mock = makeRes();

    middleware(req, mock.res, next);

    expect(next).not.toHaveBeenCalled();
    expect(mock.statusCode()).toBe(400);
  });

  it('returns 400 for data: protocol in specified field', () => {
    const middleware = createUrlValidationMiddleware({ fields: ['url'] });
    const req = makeReq({ url: 'data:text/html,<h1>test</h1>' });
    const mock = makeRes();

    middleware(req, mock.res, next);

    expect(next).not.toHaveBeenCalled();
    expect(mock.statusCode()).toBe(400);
  });

  it('returns URL_VALIDATION_ERROR code on failure', () => {
    const middleware = createUrlValidationMiddleware({ fields: ['url'] });
    const req = makeReq({ url: 'javascript:alert(1)' });
    const mock = makeRes();

    middleware(req, mock.res, next);

    const body = mock.body() as { error: { code: string } };
    expect(body.error.code).toBe('URL_VALIDATION_ERROR');
  });

  it('returns correct error shape on validation failure', () => {
    const middleware = createUrlValidationMiddleware({ fields: ['url'] });
    const req = makeReq({ url: 'javascript:alert(1)' });
    const mock = makeRes();

    middleware(req, mock.res, next);

    const body = mock.body() as {
      error: {
        code: string;
        message: string;
        details: Array<{ field: string; message: string; code: string }>;
        timestamp: string;
        requestId: string;
      };
    };

    expect(body.error.code).toBe('URL_VALIDATION_ERROR');
    expect(body.error.message).toBe('URL 驗證失敗，請檢查並修正以下問題');
    expect(Array.isArray(body.error.details)).toBe(true);
    expect(body.error.details.length).toBeGreaterThan(0);
    expect(body.error.details[0].code).toBe('INVALID_URL');
    expect(typeof body.error.timestamp).toBe('string');
    expect(body.error.requestId).toBe('test-req-id');
  });

  it('calls next() when specified field is absent from body', () => {
    const middleware = createUrlValidationMiddleware({ fields: ['url'] });
    const req = makeReq({ name: 'Alice' });
    const mock = makeRes();

    middleware(req, mock.res, next);

    expect(next).toHaveBeenCalledTimes(1);
  });

  it('auto-detects URL fields when no fields option is provided', () => {
    const middleware = createUrlValidationMiddleware();
    const req = makeReq({ link: 'javascript:alert(1)' });
    const mock = makeRes();

    middleware(req, mock.res, next);

    expect(next).not.toHaveBeenCalled();
    expect(mock.statusCode()).toBe(400);
  });

  it('calls next() for auto-detected valid https URL', () => {
    const middleware = createUrlValidationMiddleware();
    const req = makeReq({ link: 'https://example.com' });
    const mock = makeRes();

    middleware(req, mock.res, next);

    expect(next).toHaveBeenCalledTimes(1);
  });

  it('auto-detects dangerous URL in nested object field', () => {
    const middleware = createUrlValidationMiddleware();
    const req = makeReq({ meta: { source: 'javascript:evil()' } });
    const mock = makeRes();

    middleware(req, mock.res, next);

    expect(next).not.toHaveBeenCalled();
    expect(mock.statusCode()).toBe(400);
    const body = mock.body() as { error: { details: Array<{ field: string }> } };
    expect(body.error.details[0].field).toBe('meta.source');
  });

  it('auto-detects dangerous URL in array field', () => {
    const middleware = createUrlValidationMiddleware();
    const req = makeReq({ links: ['https://safe.com', 'javascript:evil()'] });
    const mock = makeRes();

    middleware(req, mock.res, next);

    expect(next).not.toHaveBeenCalled();
    expect(mock.statusCode()).toBe(400);
    const body = mock.body() as { error: { details: Array<{ field: string }> } };
    expect(body.error.details[0].field).toBe('links[1]');
  });

  it('auto-detects dangerous URL in nested object inside array', () => {
    const middleware = createUrlValidationMiddleware();
    const req = makeReq({ items: [{ url: 'data:text/html,evil' }] });
    const mock = makeRes();

    middleware(req, mock.res, next);

    expect(next).not.toHaveBeenCalled();
    expect(mock.statusCode()).toBe(400);
    const body = mock.body() as { error: { details: Array<{ field: string }> } };
    expect(body.error.details[0].field).toBe('items[0].url');
  });

  it('calls next() when specified field value is empty string', () => {
    const middleware = createUrlValidationMiddleware({ fields: ['url'] });
    const req = makeReq({ url: '' });
    const mock = makeRes();

    middleware(req, mock.res, next);

    expect(next).toHaveBeenCalledTimes(1);
  });
});

// ─── Property-Based Tests (Property 19) ──────────────────────────────────────

/**
 * Property 19: URL 協定限制
 *
 * For any URL input, the validator should only accept HTTP and HTTPS protocols,
 * rejecting all other protocols (e.g., javascript:, data:, vbscript:, file:).
 *
 * **Validates: Requirements 3.5**
 */
// Feature: secure-shopping-agent-platform, Property 19: URL 協定限制
describe('Property 19: URL 協定限制 (URL Protocol Restriction)', () => {
  /**
   * Property 19a: Any URL with http or https protocol is accepted
   *
   * For any valid HTTP or HTTPS URL, validateUrl must return true.
   */
  it('Property 19a: any valid http or https URL is accepted', () => {
    // Generate valid HTTP/HTTPS URLs by combining protocol with a valid host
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
   * Property 19b: Any URL with javascript: protocol is rejected
   *
   * For any string prefixed with "javascript:", validateUrl must return false.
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
   * Property 19c: Any URL with data: protocol is rejected
   *
   * For any string prefixed with "data:", validateUrl must return false.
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
   * Property 19d: Any URL with vbscript: protocol is rejected
   *
   * For any string prefixed with "vbscript:", validateUrl must return false.
   */
  it('Property 19d: any URL with vbscript: protocol is always rejected', () => {
    const vbsUrlArb = fc
      .string({ minLength: 0, maxLength: 100 })
      .map((payload) => `vbscript:${payload}`);

    fc.assert(
      fc.property(vbsUrlArb, (url) => {
        expect(validateUrl(url)).toBe(false);
      }),
      { numRuns: 100 },
    );
  });

  /**
   * Property 19e: Any URL with file: protocol is rejected
   *
   * For any string prefixed with "file://", validateUrl must return false.
   */
  it('Property 19e: any URL with file: protocol is always rejected', () => {
    const fileUrlArb = fc
      .string({ minLength: 0, maxLength: 100 })
      .map((payload) => `file://${payload}`);

    fc.assert(
      fc.property(fileUrlArb, (url) => {
        expect(validateUrl(url)).toBe(false);
      }),
      { numRuns: 100 },
    );
  });

  /**
   * Property 19f: Dangerous protocols are rejected regardless of case
   *
   * Protocol matching must be case-insensitive. JAVASCRIPT:, Javascript:,
   * DATA:, etc. must all be rejected.
   */
  it('Property 19f: dangerous protocols are rejected regardless of case', () => {
    const dangerousProtocols = [
      'javascript',
      'data',
      'vbscript',
      'file',
      'blob',
      'about',
    ];

    // Generate case-varied versions of dangerous protocols
    const caseVariantArb = fc
      .tuple(
        fc.constantFrom(...dangerousProtocols),
        fc.string({ minLength: 0, maxLength: 50 }),
      )
      .map(([protocol, payload]) => {
        // Randomly uppercase some characters in the protocol
        const variedProtocol = protocol
          .split('')
          .map((c, i) => (i % 2 === 0 ? c.toUpperCase() : c))
          .join('');
        return `${variedProtocol}:${payload}`;
      });

    fc.assert(
      fc.property(caseVariantArb, (url) => {
        expect(validateUrl(url)).toBe(false);
      }),
      { numRuns: 100 },
    );
  });

  /**
   * Property 19g: sanitizeUrl returns null for all dangerous protocol URLs
   *
   * For any URL with a dangerous protocol, sanitizeUrl must return null.
   */
  it('Property 19g: sanitizeUrl returns null for all dangerous protocol URLs', () => {
    const dangerousUrlArb = fc
      .tuple(
        fc.constantFrom(
          'javascript:',
          'data:',
          'vbscript:',
          'file://',
          'blob:',
          'about:',
          'ftp://',
        ),
        fc.string({ minLength: 0, maxLength: 50 }),
      )
      .map(([protocol, payload]) => `${protocol}${payload}`);

    fc.assert(
      fc.property(dangerousUrlArb, (url) => {
        expect(sanitizeUrl(url)).toBeNull();
      }),
      { numRuns: 100 },
    );
  });

  /**
   * Property 19h: sanitizeUrl returns a non-null string for all valid http/https URLs
   *
   * For any valid HTTP or HTTPS URL, sanitizeUrl must return a non-null string.
   */
  it('Property 19h: sanitizeUrl returns a non-null string for valid http/https URLs', () => {
    const httpUrlArb = fc
      .tuple(
        fc.constantFrom('http://', 'https://'),
        fc.domain(),
      )
      .map(([protocol, host]) => `${protocol}${host}`);

    fc.assert(
      fc.property(httpUrlArb, (url) => {
        const result = sanitizeUrl(url);
        expect(result).not.toBeNull();
        expect(typeof result).toBe('string');
      }),
      { numRuns: 100 },
    );
  });

  /**
   * Property 19i: validateUrl result is consistent with sanitizeUrl
   *
   * If validateUrl returns true, sanitizeUrl must return a non-null string.
   * If validateUrl returns false, sanitizeUrl must return null.
   */
  it('Property 19i: validateUrl and sanitizeUrl are always consistent', () => {
    // Mix of valid and invalid URLs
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
          // Valid URL → sanitizeUrl must return a non-null string
          expect(sanitized).not.toBeNull();
          expect(typeof sanitized).toBe('string');
        } else {
          // Invalid URL → sanitizeUrl must return null
          expect(sanitized).toBeNull();
        }
      }),
      { numRuns: 100 },
    );
  });
});
