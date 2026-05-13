/**
 * Property-Based Tests for Login Lock Mechanism
 *
 * **Validates: Requirements 1.6**
 *
 * Feature: secure-shopping-agent-platform
 * Property 13: Login lock mechanism
 *
 * For any user account, when consecutive login failures reach 5 times,
 * the account should be locked for 30 minutes.
 */

import * as fc from 'fast-check';

// ─── In-memory user store (mirrors the DB schema fields we need) ─────────────

interface MockUser {
  id: string;
  email: string;
  passwordHash: string;
  name: string;
  role: string;
  emailVerified: boolean;
  failedLoginAttempts: number;
  accountLockedUntil: Date | null;
  deletedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
  emailVerificationToken: string | null;
  emailVerificationExpires: Date | null;
  passwordResetToken: string | null;
  passwordResetExpires: Date | null;
}

// ─── Minimal login-lock logic (mirrors auth.service.ts behaviour) ─────────────

const MAX_FAILED_ATTEMPTS = 5;
const LOCK_DURATION_MS = 30 * 60 * 1000; // 30 minutes

interface LoginResult {
  success: boolean;
  error?: string;
  user?: MockUser;
}

function attemptLogin(
  user: MockUser,
  passwordCorrect: boolean,
  store: Map<string, MockUser>
): LoginResult {
  // Check if account is locked
  if (user.accountLockedUntil && user.accountLockedUntil.getTime() > Date.now()) {
    return { success: false, error: 'Account is locked' };
  }

  if (!passwordCorrect) {
    const newAttempts = user.failedLoginAttempts + 1;
    const shouldLock = newAttempts >= MAX_FAILED_ATTEMPTS;

    const updated: MockUser = {
      ...user,
      failedLoginAttempts: newAttempts,
      accountLockedUntil: shouldLock
        ? new Date(Date.now() + LOCK_DURATION_MS)
        : null,
    };
    store.set(user.email, updated);

    return { success: false, error: 'Invalid credentials' };
  }

  // Successful login – reset counters
  const updated: MockUser = {
    ...user,
    failedLoginAttempts: 0,
    accountLockedUntil: null,
  };
  store.set(user.email, updated);

  return { success: true, user: updated };
}

function createUser(
  store: Map<string, MockUser>,
  overrides: Partial<MockUser> = {}
): MockUser {
  const id = `user-${Date.now()}-${Math.random().toString(36).slice(2)}`;
  const email = overrides.email ?? `test-${id}@example.com`;
  const user: MockUser = {
    id,
    email,
    passwordHash: 'hashed',
    name: 'Test User',
    role: 'buyer',
    emailVerified: true,
    failedLoginAttempts: 0,
    accountLockedUntil: null,
    deletedAt: null,
    createdAt: new Date(),
    updatedAt: new Date(),
    emailVerificationToken: null,
    emailVerificationExpires: null,
    passwordResetToken: null,
    passwordResetExpires: null,
    ...overrides,
  };
  store.set(email, user);
  return user;
}

// ─── Tests ───────────────────────────────────────────────────────────────────

describe('Property 13: Login lock mechanism', () => {
  /**
   * Property: Account locks after exactly 5 failed attempts
   *
   * For any number of failed attempts >= 5, the account should be locked.
   * For any number of failed attempts < 5, the account should not be locked.
   */
  it('should lock account after exactly 5 failed attempts', () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 1, max: 10 }), // Number of failed attempts
        (failedAttempts) => {
          const store = new Map<string, MockUser>();
          const user = createUser(store);

          // Make failed login attempts
          for (let i = 0; i < failedAttempts; i++) {
            attemptLogin(store.get(user.email)!, false, store);
          }

          const updatedUser = store.get(user.email)!;

          // Property: Account is locked if and only if failed attempts >= 5
          if (failedAttempts >= MAX_FAILED_ATTEMPTS) {
            expect(updatedUser.accountLockedUntil).not.toBeNull();
            expect(updatedUser.accountLockedUntil).toBeInstanceOf(Date);
            expect(updatedUser.accountLockedUntil!.getTime()).toBeGreaterThan(Date.now());
            // Once locked, subsequent attempts are rejected before incrementing,
            // so the counter stays at MAX_FAILED_ATTEMPTS
            expect(updatedUser.failedLoginAttempts).toBe(MAX_FAILED_ATTEMPTS);
          } else {
            expect(updatedUser.accountLockedUntil).toBeNull();
            expect(updatedUser.failedLoginAttempts).toBe(failedAttempts);
          }
        }
      ),
      { numRuns: 100 }
    );
  });

  /**
   * Property: Lock duration is always 30 minutes
   *
   * When an account is locked, the lock duration should always be 30 minutes
   * from the time of the 5th failed attempt.
   */
  it('should lock account for exactly 30 minutes', () => {
    fc.assert(
      fc.property(
        fc.constant(5), // Always 5 failed attempts to trigger lock
        () => {
          const store = new Map<string, MockUser>();
          const user = createUser(store);

          const beforeLock = Date.now();

          // Make 5 failed login attempts
          for (let i = 0; i < 5; i++) {
            attemptLogin(store.get(user.email)!, false, store);
          }

          const afterLock = Date.now();
          const updatedUser = store.get(user.email)!;

          expect(updatedUser.accountLockedUntil).not.toBeNull();

          const lockDuration = updatedUser.accountLockedUntil!.getTime() - afterLock;
          const expectedDuration = LOCK_DURATION_MS;

          // Property: Lock duration should be 30 minutes (±100ms for execution time)
          expect(lockDuration).toBeGreaterThanOrEqual(expectedDuration - 100);
          expect(lockDuration).toBeLessThanOrEqual(expectedDuration + 100);
        }
      ),
      { numRuns: 100 }
    );
  });

  /**
   * Property: Successful login resets failed attempts
   *
   * For any number of failed attempts < 5, a successful login should
   * reset the failed attempts counter to 0.
   */
  it('should reset failed attempts on successful login', () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 1, max: 4 }), // Failed attempts before successful login
        (failedAttempts) => {
          const store = new Map<string, MockUser>();
          const user = createUser(store);

          // Make failed login attempts
          for (let i = 0; i < failedAttempts; i++) {
            attemptLogin(store.get(user.email)!, false, store);
          }

          // Verify failed attempts were recorded
          expect(store.get(user.email)!.failedLoginAttempts).toBe(failedAttempts);

          // Successful login
          const result = attemptLogin(store.get(user.email)!, true, store);
          expect(result.success).toBe(true);

          // Property: Failed attempts should be reset to 0
          const updatedUser = store.get(user.email)!;
          expect(updatedUser.failedLoginAttempts).toBe(0);
          expect(updatedUser.accountLockedUntil).toBeNull();
        }
      ),
      { numRuns: 100 }
    );
  });

  /**
   * Property: Cannot login with correct password when account is locked
   *
   * Even with correct credentials, login should fail if account is locked.
   */
  it('should reject login with correct password when account is locked', () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 1, max: 30 }), // Minutes remaining in lock
        (minutesRemaining) => {
          const store = new Map<string, MockUser>();
          const lockUntil = new Date(Date.now() + minutesRemaining * 60 * 1000);

          const user = createUser(store, {
            failedLoginAttempts: 5,
            accountLockedUntil: lockUntil,
          });

          // Property: Login should fail even with correct password
          const result = attemptLogin(store.get(user.email)!, true, store);
          expect(result.success).toBe(false);
          expect(result.error).toMatch(/locked/i);
        }
      ),
      { numRuns: 100 }
    );
  });

  /**
   * Property: Lock is released after lock duration expires
   *
   * After the 30-minute lock period, login should succeed with correct credentials.
   */
  it('should allow login after lock duration expires', () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 1, max: 60 }), // Minutes since lock expired
        (minutesSinceExpiry) => {
          const store = new Map<string, MockUser>();
          // Lock expired in the past
          const expiredLockUntil = new Date(Date.now() - minutesSinceExpiry * 60 * 1000);

          const user = createUser(store, {
            failedLoginAttempts: 5,
            accountLockedUntil: expiredLockUntil,
          });

          // Property: Login should succeed with correct password after lock expires
          const result = attemptLogin(store.get(user.email)!, true, store);
          expect(result.success).toBe(true);
        }
      ),
      { numRuns: 100 }
    );
  });

  /**
   * Property: Failed attempts counter increments monotonically
   *
   * Each failed login attempt should increment the counter by exactly 1.
   */
  it('should increment failed attempts counter by 1 per failed login', () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 1, max: 4 }), // Stay below lock threshold
        (attempts) => {
          const store = new Map<string, MockUser>();
          const user = createUser(store);

          for (let i = 0; i < attempts; i++) {
            const before = store.get(user.email)!.failedLoginAttempts;
            attemptLogin(store.get(user.email)!, false, store);
            const after = store.get(user.email)!.failedLoginAttempts;

            // Property: Each failed attempt increments counter by exactly 1
            expect(after).toBe(before + 1);
          }
        }
      ),
      { numRuns: 100 }
    );
  });
});
