/**
 * Cart Service
 *
 * Uses Redis to store temporary shopping cart data.
 * Cart TTL: 24 hours (Requirement 6.1.1)
 */

import { getRedisClient } from '@secure-shopping/shared/cache';

const CART_TTL = 60 * 60 * 24; // 24 hours
const CART_PREFIX = 'cart:';

export interface CartItem {
  productId: string;
  productName: string;
  price: number;
  quantity: number;
  sellerId: string;
  campaignId?: string;
}

function cartKey(userId: string): string {
  return `${CART_PREFIX}${userId}`;
}

/**
 * Get all items in a user's cart
 */
export async function getCart(userId: string): Promise<CartItem[]> {
  const redis = getRedisClient();
  const data = await redis.get(cartKey(userId));
  if (!data) return [];
  return JSON.parse(data);
}

/**
 * Add or update item in cart
 */
export async function addToCart(userId: string, item: CartItem): Promise<CartItem[]> {
  const items = await getCart(userId);
  const existingIdx = items.findIndex(i => i.productId === item.productId);

  if (existingIdx >= 0) {
    items[existingIdx].quantity += item.quantity;
  } else {
    items.push(item);
  }

  const redis = getRedisClient();
  await redis.set(cartKey(userId), JSON.stringify(items), { EX: CART_TTL });
  return items;
}

/**
 * Update item quantity
 */
export async function updateCartItem(userId: string, productId: string, quantity: number): Promise<CartItem[]> {
  const items = await getCart(userId);
  const idx = items.findIndex(i => i.productId === productId);
  if (idx < 0) throw new Error('Item not found in cart');

  if (quantity <= 0) {
    items.splice(idx, 1);
  } else {
    items[idx].quantity = quantity;
  }

  const redis = getRedisClient();
  await redis.set(cartKey(userId), JSON.stringify(items), { EX: CART_TTL });
  return items;
}

/**
 * Remove item from cart
 */
export async function removeFromCart(userId: string, productId: string): Promise<CartItem[]> {
  const items = await getCart(userId);
  const filtered = items.filter(i => i.productId !== productId);

  const redis = getRedisClient();
  await redis.set(cartKey(userId), JSON.stringify(filtered), { EX: CART_TTL });
  return filtered;
}

/**
 * Clear entire cart
 */
export async function clearCart(userId: string): Promise<void> {
  const redis = getRedisClient();
  await redis.del(cartKey(userId));
}
