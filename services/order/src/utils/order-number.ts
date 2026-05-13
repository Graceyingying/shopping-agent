/**
 * Order Number Generator
 *
 * Generates unique, human-readable order numbers.
 * Format: ORD-YYYYMMDD-XXXXX (e.g. ORD-20260512-A3F7K)
 * Requirement 9.3
 */

import crypto from 'crypto';

export function generateOrderNumber(): string {
  const now = new Date();
  const date = now.toISOString().slice(0, 10).replace(/-/g, '');
  const random = crypto.randomBytes(4).toString('hex').toUpperCase().slice(0, 5);
  return `ORD-${date}-${random}`;
}
