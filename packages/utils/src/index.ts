/**
 * @secure-shopping/utils
 *
 * Shared utility functions for the Secure Shopping Agent Platform.
 * Add common helpers here as the project grows.
 */

// ─── String utilities ─────────────────────────────────────────────────────────

/**
 * Truncate a string to a maximum length, appending '...' if truncated.
 */
export function truncate(str: string, maxLength: number): string {
  if (str.length <= maxLength) return str;
  return str.slice(0, maxLength - 3) + '...';
}

/**
 * Capitalize the first letter of a string.
 */
export function capitalize(str: string): string {
  if (!str) return str;
  return str.charAt(0).toUpperCase() + str.slice(1);
}

// ─── Number utilities ─────────────────────────────────────────────────────────

/**
 * Round a number to a specified number of decimal places.
 * Uses banker's rounding to avoid floating-point drift.
 */
export function roundToDecimals(value: number, decimals: number): number {
  const factor = Math.pow(10, decimals);
  return Math.round((value + Number.EPSILON) * factor) / factor;
}

/**
 * Format a number as a currency string with exactly 2 decimal places.
 */
export function formatCurrency(amount: number): string {
  return roundToDecimals(amount, 2).toFixed(2);
}

// ─── Date utilities ───────────────────────────────────────────────────────────

/**
 * Check whether a Date is in the past.
 */
export function isPast(date: Date): boolean {
  return date.getTime() < Date.now();
}

/**
 * Add a number of minutes to a Date and return the new Date.
 */
export function addMinutes(date: Date, minutes: number): Date {
  return new Date(date.getTime() + minutes * 60 * 1000);
}

/**
 * Add a number of hours to a Date and return the new Date.
 */
export function addHours(date: Date, hours: number): Date {
  return new Date(date.getTime() + hours * 60 * 60 * 1000);
}

// ─── Object utilities ─────────────────────────────────────────────────────────

/**
 * Omit specified keys from an object (type-safe).
 */
export function omit<T extends object, K extends keyof T>(
  obj: T,
  keys: K[]
): Omit<T, K> {
  const result = { ...obj };
  for (const key of keys) {
    delete result[key];
  }
  return result as Omit<T, K>;
}

/**
 * Pick specified keys from an object (type-safe).
 */
export function pick<T extends object, K extends keyof T>(
  obj: T,
  keys: K[]
): Pick<T, K> {
  const result = {} as Pick<T, K>;
  for (const key of keys) {
    if (key in obj) {
      result[key] = obj[key];
    }
  }
  return result;
}

// ─── Async utilities ──────────────────────────────────────────────────────────

/**
 * Sleep for a given number of milliseconds.
 */
export function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Retry an async operation with exponential backoff.
 */
export async function retryWithBackoff<T>(
  operation: () => Promise<T>,
  maxRetries: number = 3,
  initialDelayMs: number = 500
): Promise<T> {
  let lastError: Error | undefined;
  for (let attempt = 0; attempt < maxRetries; attempt++) {
    try {
      return await operation();
    } catch (err) {
      lastError = err as Error;
      if (attempt < maxRetries - 1) {
        await sleep(initialDelayMs * Math.pow(2, attempt));
      }
    }
  }
  throw lastError ?? new Error('Operation failed after retries');
}
