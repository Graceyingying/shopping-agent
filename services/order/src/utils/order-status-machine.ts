/**
 * Order Status State Machine
 *
 * Defines valid state transitions for orders.
 * Requirement 9.4: pending_payment → paid → purchasing → returning → shipped_locally → completed
 *                   Any payable state → cancelled / out_of_stock
 */

import type { OrderStatus } from '@prisma/client';

/**
 * Valid transitions map.
 * Key = current status, Value = set of statuses it can move to.
 */
const VALID_TRANSITIONS: Record<string, Set<string>> = {
  pending_payment: new Set(['paid', 'cancelled']),
  paid:            new Set(['purchasing', 'cancelled', 'refunded', 'out_of_stock']),
  purchasing:      new Set(['returning', 'out_of_stock']),
  returning:       new Set(['shipped_locally']),
  shipped_locally: new Set(['completed']),
  completed:       new Set([]),         // terminal
  cancelled:       new Set([]),         // terminal
  refunded:        new Set([]),         // terminal
  out_of_stock:    new Set([]),         // terminal
};

/**
 * Check if a status transition is valid
 */
export function isValidTransition(from: string, to: string): boolean {
  const allowed = VALID_TRANSITIONS[from];
  if (!allowed) return false;
  return allowed.has(to);
}

/**
 * Get allowed next statuses from current status
 */
export function getAllowedTransitions(from: string): string[] {
  return Array.from(VALID_TRANSITIONS[from] || []);
}

/**
 * Check if a status is terminal (no further transitions)
 */
export function isTerminalStatus(status: string): boolean {
  const allowed = VALID_TRANSITIONS[status];
  return !allowed || allowed.size === 0;
}

/**
 * Human-readable status labels (for notifications)
 */
export const STATUS_LABELS: Record<string, string> = {
  pending_payment: '待付款',
  paid:            '已付款',
  purchasing:      '國外採購中',
  returning:       '搭機帶回中',
  shipped_locally: '已國內出貨',
  completed:       '已完成',
  cancelled:       '已取消',
  refunded:        '已退款',
  out_of_stock:    '缺貨取消',
};
