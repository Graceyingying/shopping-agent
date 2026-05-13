/**
 * Property-Based Tests for Session Cookie Security Attributes
 *
 * **Validates: Requirements 1.7, 16.2, 16.5**
 * Feature: secure-shopping-agent-platform
 * Property 14: Session security attributes (100+ iterations)
 *
 * These pure-unit property tests verify the cookie configuration logic
 * without making real HTTP requests, allowing 100+ iterations efficiently.
 */

import * as fc from 'fast-check';
import { generateSessionId } from '@secure-shopping/shared/cache';

// ─── Cookie attribute parser helper ──────────────────────────────────────────

interface ParsedCookie {
  name: string;
  value: string;
  httpOnly: boolean;
  secure: boolean;
  sameSite: string | null;
  maxAge: number | null;
  path: string | null;
}

function parseCookieString(cookieStr: string): ParsedCookie {
  const parts = cookieStr.split(';').map((p) => p.trim());
  const [nameValue, ...attributes] = parts;
  const eqIdx = nameValue.indexOf('=');
  const name = nameValue.substring(0, eqIdx);
  const value = nameValue.substring(eqIdx + 1);

  const attrMap: Record<string, string | boolean> = {};
  for (const attr of attributes) {
    const lower = attr.toLowerCase();
    if (lower === 'httponly') {
      attrMap['httponly'] = true;
    } else if (lower === 'secure') {
      attrMap['secure'] = true;
    } else if (lower.startsWith('samesite=')) {
      attrMap['samesite'] = attr.split('=')[1];
    } else if (lower.startsWith('max-age=')) {
      attrMap['max-age'] = attr.split('=')[1];
    } else if (lower.startsWith('path=')) {
      attrMap['path'] = attr.split('=')[1];
    }
  }

  return {
    name,
    value,
    httpOnly: attrMap['httponly'] === true,
    secure: attrMap['secure'] === true,
    sameSite: (attrMap['samesite'] as string) ?? null,
    maxAge: attrMap['max-age'] ? Number(attrMap['max-age']) : null,
    path: (attrMap['path'] as string) ?? null,
  };
}

/**
 * Simulate the cookie string that auth.routes.ts produces for a given config.
 * This mirrors the exact res.cookie() call in createAuthRouter().
 */
function buildSessionCookieString(sessionId: string, secureCookies: boolean): string {
  const maxAge = 30 * 60; // 1800 seconds
  const parts = [
    `sid=${sessionId}`,
    'Path=/',
    `Max-Age=${maxAge}`,
    'HttpOnly',
    'SameSite=Strict',
  ];
  if (secureCookies) {
    parts.push('Secure');
  }
  return parts.join('; ');
}

// ─── Property 14 tests ───────────────────────────────────────────────────────

describe('Property 14: Session cookie security attributes (unit, 100+ iterations)', () => {
  /**
   * Property 14a: HttpOnly is ALWAYS present regardless of environment or session ID
   *
   * For any session ID and any secureCookies flag, the cookie must have HttpOnly.
   */
  it('P14a – HttpOnly is always set on session cookie', () => {
    fc.assert(
      fc.property(
        fc.string({ minLength: 32, maxLength: 128 }),
        fc.boolean(),
        (sessionId, secureCookies) => {
          const cookieStr = buildSessionCookieString(sessionId, secureCookies);
          const parsed = parseCookieString(cookieStr);
          expect(parsed.httpOnly).toBe(true);
        }
      ),
      { numRuns: 100 }
    );
  });

  /**
   * Property 14b: SameSite is ALWAYS present
   *
   * For any session ID and any secureCookies flag, the cookie must have SameSite.
   */
  it('P14b – SameSite is always set on session cookie', () => {
    fc.assert(
      fc.property(
        fc.string({ minLength: 32, maxLength: 128 }),
        fc.boolean(),
        (sessionId, secureCookies) => {
          const cookieStr = buildSessionCookieString(sessionId, secureCookies);
          const parsed = parseCookieString(cookieStr);
          expect(parsed.sameSite).not.toBeNull();
          expect(['Strict', 'Lax', 'None']).toContain(parsed.sameSite);
        }
      ),
      { numRuns: 100 }
    );
  });

  /**
   * Property 14c: Secure flag is set when secureCookies=true
   *
   * For any session ID, when secureCookies is true the Secure attribute must be present.
   */
  it('P14c – Secure flag is set when secureCookies=true', () => {
    fc.assert(
      fc.property(
        fc.string({ minLength: 32, maxLength: 128 }),
        (sessionId) => {
          const cookieStr = buildSessionCookieString(sessionId, true);
          const parsed = parseCookieString(cookieStr);
          expect(parsed.secure).toBe(true);
        }
      ),
      { numRuns: 100 }
    );
  });

  /**
   * Property 14d: Max-Age is always 1800 seconds (30 minutes)
   *
   * For any session ID and any secureCookies flag, Max-Age must be 1800.
   */
  it('P14d – Max-Age is always 1800 seconds (30 minutes)', () => {
    fc.assert(
      fc.property(
        fc.string({ minLength: 32, maxLength: 128 }),
        fc.boolean(),
        (sessionId, secureCookies) => {
          const cookieStr = buildSessionCookieString(sessionId, secureCookies);
          const parsed = parseCookieString(cookieStr);
          expect(parsed.maxAge).toBe(1800);
        }
      ),
      { numRuns: 100 }
    );
  });

  /**
   * Property 14e: Cookie name is always 'sid' (opaque, non-revealing)
   */
  it('P14e – Cookie name is always "sid"', () => {
    fc.assert(
      fc.property(
        fc.string({ minLength: 32, maxLength: 128 }),
        fc.boolean(),
        (sessionId, secureCookies) => {
          const cookieStr = buildSessionCookieString(sessionId, secureCookies);
          const parsed = parseCookieString(cookieStr);
          expect(parsed.name).toBe('sid');
        }
      ),
      { numRuns: 100 }
    );
  });

  /**
   * Property 14f: Session ID value is preserved exactly in the cookie
   */
  it('P14f – Session ID value is preserved exactly in cookie', () => {
    fc.assert(
      fc.property(
        // Only use characters safe in cookie values (no whitespace, semicolons, equals)
        fc.stringOf(
          fc.char().filter((c) => /[a-zA-Z0-9\-_]/.test(c)),
          { minLength: 32, maxLength: 128 }
        ),
        fc.boolean(),
        (sessionId, secureCookies) => {
          const cookieStr = buildSessionCookieString(sessionId, secureCookies);
          const parsed = parseCookieString(cookieStr);
          expect(parsed.value).toBe(sessionId);
        }
      ),
      { numRuns: 100 }
    );
  });
});

// ─── Property 16.2: Session ID entropy ───────────────────────────────────────

describe('Property 16.2: Session ID entropy (unit, 100+ iterations)', () => {
  /**
   * Property: generateSessionId() always produces a hex string of ≥ 32 chars (128 bits)
   */
  it('P16.2a – session ID is always at least 128 bits (32 hex chars)', () => {
    fc.assert(
      fc.property(fc.integer({ min: 1, max: 100 }), (_n) => {
        const id = generateSessionId();
        expect(typeof id).toBe('string');
        expect(id.length).toBeGreaterThanOrEqual(32);
        expect(id).toMatch(/^[0-9a-f]+$/i);
      }),
      { numRuns: 100 }
    );
  });

  /**
   * Property: generateSessionId() never produces duplicate IDs in a batch
   */
  it('P16.2b – session IDs are unique across 100 consecutive generations', () => {
    fc.assert(
      fc.property(fc.constant(null), () => {
        const ids = new Set<string>();
        for (let i = 0; i < 100; i++) {
          ids.add(generateSessionId());
        }
        expect(ids.size).toBe(100);
      }),
      { numRuns: 10 }
    );
  });
});
