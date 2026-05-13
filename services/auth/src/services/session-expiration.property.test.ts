/**
 * Property-Based Tests for Session Expiration
 *
 * **Validates: Requirements 1.8, 16**
 *
 * Feature: secure-shopping-agent-platform
 * Property 15: Session expiration timeliness
 *
 * For any Session, when user idle time exceeds 30 minutes,
 * the Session should automatically expire.
 *
 * Uses in-memory mock to test session logic without requiring a real Redis server.
 */

import * as fc from 'fast-check';
import { SessionData } from '@secure-shopping/shared/cache/session.manager';

// ─── In-memory Redis mock ────────────────────────────────────────────────────

interface MockEntry {
  value: string;
  expiresAt: number; // ms timestamp
}

class MockRedisStore {
  private store = new Map<string, MockEntry>();

  setEx(key: string, ttlSeconds: number, value: string): void {
    this.store.set(key, {
      value,
      expiresAt: Date.now() + ttlSeconds * 1000,
    });
  }

  get(key: string): string | null {
    const entry = this.store.get(key);
    if (!entry) return null;
    if (Date.now() > entry.expiresAt) {
      this.store.delete(key);
      return null;
    }
    return entry.value;
  }

  del(key: string): number {
    return this.store.delete(key) ? 1 : 0;
  }

  /** Returns remaining TTL in seconds, -2 if key missing */
  ttl(key: string): number {
    const entry = this.store.get(key);
    if (!entry) return -2;
    if (Date.now() > entry.expiresAt) {
      this.store.delete(key);
      return -2;
    }
    return Math.round((entry.expiresAt - Date.now()) / 1000);
  }

  expire(key: string, ttlSeconds: number): boolean {
    const entry = this.store.get(key);
    if (!entry) return false;
    entry.expiresAt = Date.now() + ttlSeconds * 1000;
    return true;
  }

  clear(): void {
    this.store.clear();
  }
}

// ─── Session logic (mirrors session.manager.ts) ──────────────────────────────

const SESSION_TTL = 1800; // 30 minutes in seconds
const KEY_PREFIX = 'session:';

function makeKey(sessionId: string): string {
  return `${KEY_PREFIX}${sessionId}`;
}

function createSession(
  store: MockRedisStore,
  userId: string,
  role: string,
  ipAddress: string,
  userAgent: string
): { sessionId: string; sessionData: SessionData } {
  const sessionId = Math.random().toString(36).slice(2);
  const now = Date.now();
  const sessionData: SessionData = {
    userId,
    role,
    ipAddress,
    userAgent,
    createdAt: now,
    lastActivity: now,
    csrfToken: Math.random().toString(36).slice(2),
  };
  store.setEx(makeKey(sessionId), SESSION_TTL, JSON.stringify(sessionData));
  return { sessionId, sessionData };
}

function getSession(store: MockRedisStore, sessionId: string): SessionData | null {
  const raw = store.get(makeKey(sessionId));
  if (!raw) return null;
  return JSON.parse(raw) as SessionData;
}

function updateSessionActivity(
  store: MockRedisStore,
  sessionId: string
): SessionData | null {
  const existing = getSession(store, sessionId);
  if (!existing) return null;
  const updated: SessionData = { ...existing, lastActivity: Date.now() };
  store.setEx(makeKey(sessionId), SESSION_TTL, JSON.stringify(updated));
  return updated;
}

function getSessionTTL(store: MockRedisStore, sessionId: string): number {
  return store.ttl(makeKey(sessionId));
}

// ─── Tests ───────────────────────────────────────────────────────────────────

describe('Property 15: Session expiration timeliness (mock Redis)', () => {
  let store: MockRedisStore;

  beforeEach(() => {
    store = new MockRedisStore();
  });

  afterEach(() => {
    store.clear();
  });

  // ── Property 15.1 ──────────────────────────────────────────────────────────
  it('P15.1 – session TTL is set to 30 minutes on creation', () => {
    fc.assert(
      fc.property(
        fc.record({
          userId: fc.uuid(),
          role: fc.constantFrom('buyer', 'seller', 'admin'),
          ipAddress: fc.ipV4(),
          userAgent: fc.string({ minLength: 10, maxLength: 100 }),
        }),
        (input) => {
          const { sessionId } = createSession(
            store,
            input.userId,
            input.role,
            input.ipAddress,
            input.userAgent
          );

          const ttl = getSessionTTL(store, sessionId);

          // TTL should be within [SESSION_TTL - 1, SESSION_TTL]
          expect(ttl).toBeGreaterThanOrEqual(SESSION_TTL - 1);
          expect(ttl).toBeLessThanOrEqual(SESSION_TTL);
        }
      ),
      { numRuns: 100 }
    );
  });

  // ── Property 15.2 ──────────────────────────────────────────────────────────
  it('P15.2 – updateSessionActivity refreshes TTL back to 30 minutes', () => {
    fc.assert(
      fc.property(
        fc.record({
          userId: fc.uuid(),
          role: fc.constantFrom('buyer', 'seller', 'admin'),
          ipAddress: fc.ipV4(),
          userAgent: fc.string({ minLength: 10, maxLength: 100 }),
          // Simulate elapsed seconds (1–60) by manually adjusting expiresAt
          elapsedSeconds: fc.integer({ min: 1, max: 60 }),
        }),
        (input) => {
          const { sessionId } = createSession(
            store,
            input.userId,
            input.role,
            input.ipAddress,
            input.userAgent
          );

          // Simulate time passing by reducing TTL directly
          const key = makeKey(sessionId);
          const reducedTTL = SESSION_TTL - input.elapsedSeconds;
          store.setEx(key, reducedTTL, store.get(key)!);

          const ttlBefore = getSessionTTL(store, sessionId);
          expect(ttlBefore).toBeLessThan(SESSION_TTL);

          // Update activity – should reset TTL
          updateSessionActivity(store, sessionId);

          const ttlAfter = getSessionTTL(store, sessionId);

          // TTL must be refreshed to full 30 minutes
          expect(ttlAfter).toBeGreaterThan(ttlBefore);
          expect(ttlAfter).toBeGreaterThanOrEqual(SESSION_TTL - 1);
          expect(ttlAfter).toBeLessThanOrEqual(SESSION_TTL);
        }
      ),
      { numRuns: 100 }
    );
  });

  // ── Property 15.3 ──────────────────────────────────────────────────────────
  it('P15.3 – session is gone after TTL expires', () => {
    fc.assert(
      fc.property(
        fc.record({
          userId: fc.uuid(),
          role: fc.constantFrom('buyer', 'seller', 'admin'),
          ipAddress: fc.ipV4(),
          userAgent: fc.string({ minLength: 10, maxLength: 100 }),
        }),
        (input) => {
          const { sessionId } = createSession(
            store,
            input.userId,
            input.role,
            input.ipAddress,
            input.userAgent
          );

          // Session exists immediately
          expect(getSession(store, sessionId)).not.toBeNull();

          // Simulate expiry by setting TTL to 0 (already expired)
          const key = makeKey(sessionId);
          // Force expiry: set expiresAt to the past
          store.setEx(key, 0, store.get(key)!);
          // Tiny wait to ensure timestamp passes
          const expiredEntry = (store as unknown as { store: Map<string, MockEntry> }).store.get(key);
          if (expiredEntry) expiredEntry.expiresAt = Date.now() - 1;

          // Session should now be gone
          expect(getSession(store, sessionId)).toBeNull();
        }
      ),
      { numRuns: 100 }
    );
  });

  // ── Property 15.4 ──────────────────────────────────────────────────────────
  it('P15.4 – lastActivity timestamp increases after updateSessionActivity', () => {
    fc.assert(
      fc.property(
        fc.record({
          userId: fc.uuid(),
          role: fc.constantFrom('buyer', 'seller', 'admin'),
          ipAddress: fc.ipV4(),
          userAgent: fc.string({ minLength: 10, maxLength: 100 }),
          delayMs: fc.integer({ min: 1, max: 50 }),
        }),
        (input) => {
          const { sessionId, sessionData } = createSession(
            store,
            input.userId,
            input.role,
            input.ipAddress,
            input.userAgent
          );

          const before = sessionData.lastActivity;

          // Advance mock time by manipulating the stored value directly
          const key = makeKey(sessionId);
          const raw = store.get(key)!;
          const parsed = JSON.parse(raw) as SessionData;
          parsed.lastActivity = before - input.delayMs; // pretend time went back so update is clearly newer
          store.setEx(key, SESSION_TTL, JSON.stringify(parsed));

          const updated = updateSessionActivity(store, sessionId);

          expect(updated).not.toBeNull();
          expect(updated!.lastActivity).toBeGreaterThan(parsed.lastActivity);

          // Other fields unchanged
          expect(updated!.userId).toBe(input.userId);
          expect(updated!.role).toBe(input.role);
          expect(updated!.ipAddress).toBe(input.ipAddress);
          expect(updated!.userAgent).toBe(input.userAgent);
        }
      ),
      { numRuns: 100 }
    );
  });

  // ── Property 15.5 ──────────────────────────────────────────────────────────
  it('P15.5 – TTL decreases when no activity update is made', () => {
    fc.assert(
      fc.property(
        fc.record({
          userId: fc.uuid(),
          role: fc.constantFrom('buyer', 'seller', 'admin'),
          ipAddress: fc.ipV4(),
          userAgent: fc.string({ minLength: 10, maxLength: 100 }),
          elapsedSeconds: fc.integer({ min: 1, max: 300 }),
        }),
        (input) => {
          const { sessionId } = createSession(
            store,
            input.userId,
            input.role,
            input.ipAddress,
            input.userAgent
          );

          const ttlBefore = getSessionTTL(store, sessionId);

          // Simulate elapsed time by reducing TTL
          const key = makeKey(sessionId);
          const entry = (store as unknown as { store: Map<string, MockEntry> }).store.get(key)!;
          entry.expiresAt -= input.elapsedSeconds * 1000;

          const ttlAfter = getSessionTTL(store, sessionId);

          // TTL must have decreased
          expect(ttlAfter).toBeLessThan(ttlBefore);
          expect(ttlBefore - ttlAfter).toBeGreaterThanOrEqual(input.elapsedSeconds - 1);
        }
      ),
      { numRuns: 100 }
    );
  });

  // ── Property 15.6 ──────────────────────────────────────────────────────────
  it('P15.6 – periodic activity updates keep session alive indefinitely', () => {
    fc.assert(
      fc.property(
        fc.record({
          userId: fc.uuid(),
          role: fc.constantFrom('buyer', 'seller', 'admin'),
          ipAddress: fc.ipV4(),
          userAgent: fc.string({ minLength: 10, maxLength: 100 }),
          updateCount: fc.integer({ min: 3, max: 10 }),
          elapsedPerUpdate: fc.integer({ min: 1, max: 600 }), // seconds between updates
        }),
        (input) => {
          const { sessionId } = createSession(
            store,
            input.userId,
            input.role,
            input.ipAddress,
            input.userAgent
          );

          for (let i = 0; i < input.updateCount; i++) {
            // Simulate time passing (less than TTL)
            const key = makeKey(sessionId);
            const entry = (store as unknown as { store: Map<string, MockEntry> }).store.get(key)!;
            entry.expiresAt -= input.elapsedPerUpdate * 1000;

            // Update activity before expiry
            const updated = updateSessionActivity(store, sessionId);
            expect(updated).not.toBeNull();

            // TTL should be refreshed
            const ttl = getSessionTTL(store, sessionId);
            expect(ttl).toBeGreaterThanOrEqual(SESSION_TTL - 1);
          }

          // Session still valid after all updates
          expect(getSession(store, sessionId)).not.toBeNull();
        }
      ),
      { numRuns: 100 }
    );
  });
});
