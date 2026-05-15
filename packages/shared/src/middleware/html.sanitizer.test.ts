/**
 * Tests for HTML Sanitization
 *
 * // Feature: secure-shopping-agent-platform, Property 17: HTML 內容清理
 *
 * Requirements:
 * - 3.2: Sanitize or escape all HTML content when user input contains HTML tags
 * - 3.6: Reject inputs containing JavaScript code to prevent XSS
 *
 * **Validates: Requirements 3.2, 3.6**
 */

import * as fc from 'fast-check';
import type { Request, Response, NextFunction } from 'express';
import {
  sanitizeHtmlContent,
  containsJavaScript,
  sanitizeInput,
  htmlSanitizationMiddleware,
} from './html.sanitizer.js';

// ─── Unit Tests ───────────────────────────────────────────────────────────────

describe('sanitizeHtmlContent', () => {
  it('returns empty string for empty input', () => {
    expect(sanitizeHtmlContent('')).toBe('');
  });

  it('returns empty string for non-string input', () => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    expect(sanitizeHtmlContent(null as any)).toBe('');
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    expect(sanitizeHtmlContent(undefined as any)).toBe('');
  });

  it('passes through plain text unchanged', () => {
    expect(sanitizeHtmlContent('Hello, world!')).toBe('Hello, world!');
  });

  it('strips <script> tags and their content', () => {
    const result = sanitizeHtmlContent('<script>alert("xss")</script>Hello');
    expect(result).not.toContain('<script');
    expect(result).not.toContain('alert');
  });

  it('strips event handlers from tags', () => {
    const result = sanitizeHtmlContent('<p onclick="alert(1)">text</p>');
    expect(result).not.toContain('onclick');
    expect(result).toContain('text');
  });

  it('strips onload event handler', () => {
    const result = sanitizeHtmlContent('<img src="x" onload="alert(1)">');
    expect(result).not.toContain('onload');
  });

  it('strips onerror event handler', () => {
    const result = sanitizeHtmlContent('<img src="x" onerror="alert(1)">');
    expect(result).not.toContain('onerror');
  });

  it('strips javascript: protocol from href', () => {
    const result = sanitizeHtmlContent('<a href="javascript:alert(1)">click</a>');
    expect(result).not.toContain('javascript:');
  });

  it('strips <iframe> tags', () => {
    const result = sanitizeHtmlContent('<iframe src="evil.com"></iframe>');
    expect(result).not.toContain('<iframe');
  });

  it('strips <object> tags', () => {
    const result = sanitizeHtmlContent('<object data="evil.swf"></object>');
    expect(result).not.toContain('<object');
  });

  it('strips <embed> tags', () => {
    const result = sanitizeHtmlContent('<embed src="evil.swf">');
    expect(result).not.toContain('<embed');
  });

  it('preserves allowed tags: <p>, <strong>, <em>', () => {
    const result = sanitizeHtmlContent('<p>Hello <strong>world</strong> <em>!</em></p>');
    expect(result).toContain('<p>');
    expect(result).toContain('<strong>');
    expect(result).toContain('<em>');
  });

  it('preserves allowed tags: <ul>, <ol>, <li>', () => {
    const result = sanitizeHtmlContent('<ul><li>item 1</li><li>item 2</li></ul>');
    expect(result).toContain('<ul>');
    expect(result).toContain('<li>');
  });

  it('preserves <a> with safe http href', () => {
    const result = sanitizeHtmlContent('<a href="https://example.com">link</a>');
    expect(result).toContain('href="https://example.com"');
  });

  it('strips <style> tags', () => {
    const result = sanitizeHtmlContent('<style>body { display: none }</style>text');
    expect(result).not.toContain('<style');
  });

  it('handles nested dangerous tags', () => {
    const result = sanitizeHtmlContent(
      '<div><script>evil()</script><p>safe</p></div>',
    );
    expect(result).not.toContain('<script');
    expect(result).toContain('safe');
  });
});

// ─── containsJavaScript Unit Tests ───────────────────────────────────────────

describe('containsJavaScript', () => {
  it('returns false for empty string', () => {
    expect(containsJavaScript('')).toBe(false);
  });

  it('returns false for plain text', () => {
    expect(containsJavaScript('Hello, world!')).toBe(false);
  });

  it('returns false for safe HTML', () => {
    expect(containsJavaScript('<p>Hello <strong>world</strong></p>')).toBe(false);
  });

  it('detects <script> tags', () => {
    expect(containsJavaScript('<script>alert(1)</script>')).toBe(true);
  });

  it('detects javascript: protocol', () => {
    expect(containsJavaScript('javascript:alert(1)')).toBe(true);
  });

  it('detects onclick event handler', () => {
    expect(containsJavaScript('<div onclick="evil()">text</div>')).toBe(true);
  });

  it('detects onload event handler', () => {
    expect(containsJavaScript('<body onload="evil()">')).toBe(true);
  });

  it('detects onerror event handler', () => {
    expect(containsJavaScript('<img onerror="evil()">')).toBe(true);
  });

  it('detects eval() calls', () => {
    expect(containsJavaScript('eval("malicious code")')).toBe(true);
  });

  it('detects document.cookie access', () => {
    expect(containsJavaScript('document.cookie')).toBe(true);
  });

  it('detects <iframe> tags', () => {
    expect(containsJavaScript('<iframe src="evil.com">')).toBe(true);
  });

  it('returns false for non-string input', () => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    expect(containsJavaScript(null as any)).toBe(false);
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    expect(containsJavaScript(undefined as any)).toBe(false);
  });
});

// ─── sanitizeInput Unit Tests ─────────────────────────────────────────────────

describe('sanitizeInput', () => {
  it('returns sanitized content and containsScript=false for plain text', () => {
    const result = sanitizeInput('Hello, world!');
    expect(result.sanitized).toBe('Hello, world!');
    expect(result.containsScript).toBe(false);
  });

  it('returns containsScript=true for input with <script>', () => {
    const result = sanitizeInput('<script>alert(1)</script>');
    expect(result.containsScript).toBe(true);
    expect(result.sanitized).not.toContain('<script');
  });

  it('handles non-string input gracefully', () => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const result = sanitizeInput(null as any);
    expect(result.sanitized).toBe('');
    expect(result.containsScript).toBe(false);
  });
});

// ─── Middleware Unit Tests ────────────────────────────────────────────────────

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

describe('htmlSanitizationMiddleware', () => {
  const next: NextFunction = jest.fn();

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('calls next() for safe body', () => {
    const req = makeReq({ name: 'Alice', description: '<p>Hello</p>' });
    const mock = makeRes();

    htmlSanitizationMiddleware(req, mock.res, next);

    expect(next).toHaveBeenCalledTimes(1);
  });

  it('sanitizes nested object fields', () => {
    const req = makeReq({ user: { bio: '<p>Hello</p>', name: 'Alice' } });
    const mock = makeRes();

    htmlSanitizationMiddleware(req, mock.res, next);

    expect(next).toHaveBeenCalledTimes(1);
    const body = req.body as Record<string, Record<string, string>>;
    expect(body.user.bio).toContain('Hello');
  });

  it('detects JavaScript in nested object fields and returns 400', () => {
    const req = makeReq({ user: { bio: '<script>evil()</script>' } });
    const mock = makeRes();

    htmlSanitizationMiddleware(req, mock.res, next);

    expect(next).not.toHaveBeenCalled();
    expect(mock.statusCode()).toBe(400);
    const body = mock.body() as { error: { code: string; details: Array<{ field: string }> } };
    expect(body.error.code).toBe('XSS_DETECTED');
    expect(body.error.details[0].field).toBe('user.bio');
  });

  it('sanitizes string items in array fields', () => {
    const req = makeReq({ tags: ['<p>safe</p>', 'plain text'] });
    const mock = makeRes();

    htmlSanitizationMiddleware(req, mock.res, next);

    expect(next).toHaveBeenCalledTimes(1);
    const body = req.body as Record<string, string[]>;
    expect(body.tags[0]).toContain('safe');
  });

  it('detects JavaScript in array string items and returns 400', () => {
    const req = makeReq({ tags: ['safe', 'javascript:alert(1)'] });
    const mock = makeRes();

    htmlSanitizationMiddleware(req, mock.res, next);

    expect(next).not.toHaveBeenCalled();
    expect(mock.statusCode()).toBe(400);
    const body = mock.body() as { error: { code: string; details: Array<{ field: string }> } };
    expect(body.error.code).toBe('XSS_DETECTED');
    expect(body.error.details[0].field).toBe('tags[1]');
  });

  it('detects JavaScript in nested object inside array and returns 400', () => {
    const req = makeReq({ items: [{ name: '<script>evil()</script>' }] });
    const mock = makeRes();

    htmlSanitizationMiddleware(req, mock.res, next);

    expect(next).not.toHaveBeenCalled();
    expect(mock.statusCode()).toBe(400);
    const body = mock.body() as { error: { code: string; details: Array<{ field: string }> } };
    expect(body.error.code).toBe('XSS_DETECTED');
    expect(body.error.details[0].field).toBe('items[0].name');
  });

  it('sanitizes nested objects inside array fields', () => {
    const req = makeReq({ items: [{ name: '<b>bold</b>' }] });
    const mock = makeRes();

    htmlSanitizationMiddleware(req, mock.res, next);

    expect(next).toHaveBeenCalledTimes(1);
    const body = req.body as Record<string, Array<Record<string, string>>>;
    expect(body.items[0].name).toContain('bold');
  });

  it('passes through non-string, non-object array items unchanged', () => {
    const req = makeReq({ counts: [1, 2, 3] });
    const mock = makeRes();

    htmlSanitizationMiddleware(req, mock.res, next);

    expect(next).toHaveBeenCalledTimes(1);
    const body = req.body as Record<string, number[]>;
    expect(body.counts).toEqual([1, 2, 3]);
  });

  it('passes through non-string primitive fields unchanged', () => {
    const req = makeReq({ count: 42, active: true });
    const mock = makeRes();

    htmlSanitizationMiddleware(req, mock.res, next);

    expect(next).toHaveBeenCalledTimes(1);
    const body = req.body as Record<string, unknown>;
    expect(body.count).toBe(42);
    expect(body.active).toBe(true);
  });

  it('sanitizes HTML in body fields before calling next()', () => {
    // Use HTML with disallowed tags (but no JavaScript patterns) — middleware should sanitize and pass through
    // <div> is not in the allowed tags list but is not a JavaScript pattern, so it gets stripped
    const req = makeReq({ description: '<div><span>text</span></div>' });
    const mock = makeRes();

    htmlSanitizationMiddleware(req, mock.res, next);

    expect(next).toHaveBeenCalledTimes(1);
    // <div> is stripped (not in allowed list), <span> is allowed
    expect((req.body as Record<string, string>).description).not.toContain('<div');
    expect((req.body as Record<string, string>).description).toContain('text');
  });

  it('returns 400 when body contains JavaScript', () => {
    const req = makeReq({ comment: '<script>alert(1)</script>' });
    const mock = makeRes();

    htmlSanitizationMiddleware(req, mock.res, next);

    expect(next).not.toHaveBeenCalled();
    expect(mock.statusCode()).toBe(400);
  });

  it('returns XSS_DETECTED error code when JavaScript is found', () => {
    const req = makeReq({ field: 'javascript:alert(1)' });
    const mock = makeRes();

    htmlSanitizationMiddleware(req, mock.res, next);

    const body = mock.body() as { error: { code: string } };
    expect(body.error.code).toBe('XSS_DETECTED');
  });

  it('calls next() when body is null or missing', () => {
    const req = makeReq(null);
    const mock = makeRes();

    htmlSanitizationMiddleware(req, mock.res, next);

    expect(next).toHaveBeenCalledTimes(1);
  });

  it('calls next() when body is not an object', () => {
    const req = makeReq('plain string');
    const mock = makeRes();

    htmlSanitizationMiddleware(req, mock.res, next);

    expect(next).toHaveBeenCalledTimes(1);
  });
});

// ─── Property-Based Tests ─────────────────────────────────────────────────────

/**
 * Property 17: HTML 內容清理
 *
 * For any user input containing HTML tags, the sanitized output should NOT
 * contain executable JavaScript code or dangerous HTML tags.
 *
 * **Validates: Requirements 3.2, 3.6**
 */
describe('Property 17: HTML 內容清理 (HTML Content Sanitization)', () => {
  /**
   * Property 17a: Sanitized output never contains <script> tags
   *
   * For any arbitrary string input, after sanitization the output must not
   * contain any <script> opening tags.
   */
  it('Property 17a: sanitized output never contains <script> tags', () => {
    fc.assert(
      fc.property(fc.string(), (input) => {
        const result = sanitizeHtmlContent(input);
        // The sanitized output must not contain script tags
        expect(result.toLowerCase()).not.toMatch(/<script[\s>]/);
      }),
      { numRuns: 100 },
    );
  });

  /**
   * Property 17b: Sanitized output never contains event handlers
   *
   * For any arbitrary string input, after sanitization the output must not
   * contain inline event handler attributes (onclick, onload, onerror, etc.).
   */
  it('Property 17b: sanitized output never contains event handler attributes', () => {
    fc.assert(
      fc.property(fc.string(), (input) => {
        const result = sanitizeHtmlContent(input);
        // Must not contain any on* event handler attributes
        expect(result.toLowerCase()).not.toMatch(/\bon\w+\s*=/);
      }),
      { numRuns: 100 },
    );
  });

  /**
   * Property 17c: Sanitized output never contains javascript: protocol
   *
   * For any arbitrary string input, after sanitization the output must not
   * contain the javascript: URI scheme which can execute code.
   */
  it('Property 17c: sanitized output never contains javascript: protocol', () => {
    fc.assert(
      fc.property(fc.string(), (input) => {
        const result = sanitizeHtmlContent(input);
        // Must not contain javascript: protocol
        expect(result.toLowerCase()).not.toMatch(/javascript\s*:/);
      }),
      { numRuns: 100 },
    );
  });

  /**
   * Property 17d: Sanitized output never contains dangerous tags
   *
   * For any arbitrary string input, after sanitization the output must not
   * contain iframe, object, or embed tags.
   */
  it('Property 17d: sanitized output never contains dangerous HTML tags', () => {
    const dangerousTags = ['iframe', 'object', 'embed', 'form', 'base'];

    fc.assert(
      fc.property(fc.string(), (input) => {
        const result = sanitizeHtmlContent(input);
        const lower = result.toLowerCase();
        dangerousTags.forEach((tag) => {
          expect(lower).not.toMatch(new RegExp(`<${tag}[\\s>]`));
        });
      }),
      { numRuns: 100 },
    );
  });

  /**
   * Property 17e: Plain text passes through sanitization unchanged
   *
   * For any string containing only printable ASCII characters without
   * HTML special characters, sanitization should not alter the content.
   */
  it('Property 17e: plain text without HTML passes through unchanged', () => {
    // Generate strings with only safe characters (no <, >, &, ", ')
    const safeStringArb = fc
      .string({ minLength: 0, maxLength: 200 })
      .filter(
        (s) =>
          !s.includes('<') &&
          !s.includes('>') &&
          !s.includes('&') &&
          !s.includes('"') &&
          !s.includes("'"),
      );

    fc.assert(
      fc.property(safeStringArb, (input) => {
        const result = sanitizeHtmlContent(input);
        expect(result).toBe(input);
      }),
      { numRuns: 100 },
    );
  });

  /**
   * Property 17f: containsJavaScript detects script injection patterns
   *
   * For inputs that contain known XSS patterns, containsJavaScript must
   * return true.
   */
  it('Property 17f: containsJavaScript detects known XSS patterns', () => {
    // Generate XSS payloads by combining a dangerous pattern with arbitrary text
    const xssPatterns = [
      '<script>',
      'javascript:',
      'onclick=',
      'onload=',
      'onerror=',
      'eval(',
      'document.cookie',
    ];

    const xssArb = fc
      .tuple(fc.constantFrom(...xssPatterns), fc.string({ maxLength: 50 }))
      .map(([pattern, suffix]) => pattern + suffix);

    fc.assert(
      fc.property(xssArb, (input) => {
        expect(containsJavaScript(input)).toBe(true);
      }),
      { numRuns: 100 },
    );
  });

  /**
   * Property 17g: Sanitization is idempotent
   *
   * Sanitizing an already-sanitized string should produce the same result.
   * This ensures the sanitizer reaches a stable fixed point.
   */
  it('Property 17g: sanitization is idempotent (sanitize twice = sanitize once)', () => {
    fc.assert(
      fc.property(fc.string(), (input) => {
        const once = sanitizeHtmlContent(input);
        const twice = sanitizeHtmlContent(once);
        expect(twice).toBe(once);
      }),
      { numRuns: 100 },
    );
  });

  /**
   * Property 17h: Sanitized output is always a string
   *
   * For any input, sanitizeHtmlContent always returns a string (never null/undefined).
   */
  it('Property 17h: sanitizeHtmlContent always returns a string', () => {
    fc.assert(
      fc.property(fc.string(), (input) => {
        const result = sanitizeHtmlContent(input);
        expect(typeof result).toBe('string');
      }),
      { numRuns: 100 },
    );
  });
});
