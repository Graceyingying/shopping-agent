/**
 * Role Definitions Unit Tests
 *
 * Tests for role enum, permission definitions, and role-checking utilities.
 * Requirement 2.1: Three roles — buyer, seller, admin
 * Requirement 2.2: Validate user role permissions when accessing resources
 */

import {
  Role,
  Permission,
  ROLE_PERMISSIONS,
  toRole,
  hasRole,
  hasAnyRole,
  hasPermission,
  hasAllPermissions,
  hasAnyPermission,
  isBuyer,
  isSeller,
  isAdmin,
  getPermissionsForRole,
  isValidRole,
} from './roles';

// ─── Role Enum ────────────────────────────────────────────────────────────────

describe('Role enum', () => {
  it('should define three roles', () => {
    expect(Object.values(Role)).toHaveLength(3);
  });

  it('should have buyer role with value "buyer"', () => {
    expect(Role.BUYER).toBe('buyer');
  });

  it('should have seller role with value "seller"', () => {
    expect(Role.SELLER).toBe('seller');
  });

  it('should have admin role with value "admin"', () => {
    expect(Role.ADMIN).toBe('admin');
  });
});

// ─── ROLE_PERMISSIONS mapping ─────────────────────────────────────────────────

describe('ROLE_PERMISSIONS', () => {
  it('should define permissions for all three roles', () => {
    expect(ROLE_PERMISSIONS[Role.BUYER]).toBeDefined();
    expect(ROLE_PERMISSIONS[Role.SELLER]).toBeDefined();
    expect(ROLE_PERMISSIONS[Role.ADMIN]).toBeDefined();
  });

  it('buyer should be able to read products', () => {
    expect(ROLE_PERMISSIONS[Role.BUYER].has(Permission.PRODUCT_READ)).toBe(true);
  });

  it('buyer should NOT be able to create products', () => {
    expect(ROLE_PERMISSIONS[Role.BUYER].has(Permission.PRODUCT_CREATE)).toBe(false);
  });

  it('buyer should be able to create orders', () => {
    expect(ROLE_PERMISSIONS[Role.BUYER].has(Permission.ORDER_CREATE)).toBe(true);
  });

  it('buyer should NOT be able to read other buyers orders (no ORDER_READ_ANY)', () => {
    expect(ROLE_PERMISSIONS[Role.BUYER].has(Permission.ORDER_READ_ANY)).toBe(false);
  });

  it('seller should be able to create products', () => {
    expect(ROLE_PERMISSIONS[Role.SELLER].has(Permission.PRODUCT_CREATE)).toBe(true);
  });

  it('seller should be able to update own products', () => {
    expect(ROLE_PERMISSIONS[Role.SELLER].has(Permission.PRODUCT_UPDATE_OWN)).toBe(true);
  });

  it('seller should NOT be able to update other sellers products (no PRODUCT_UPDATE_ANY)', () => {
    expect(ROLE_PERMISSIONS[Role.SELLER].has(Permission.PRODUCT_UPDATE_ANY)).toBe(false);
  });

  it('seller should NOT be able to create orders', () => {
    expect(ROLE_PERMISSIONS[Role.SELLER].has(Permission.ORDER_CREATE)).toBe(false);
  });

  it('admin should have all permissions', () => {
    const adminPermissions = ROLE_PERMISSIONS[Role.ADMIN];
    expect(adminPermissions.has(Permission.AUDIT_LOG_READ)).toBe(true);
    expect(adminPermissions.has(Permission.USER_MANAGE_ROLES)).toBe(true);
    expect(adminPermissions.has(Permission.SENSITIVE_OPERATION)).toBe(true);
    expect(adminPermissions.has(Permission.PRODUCT_UPDATE_ANY)).toBe(true);
    expect(adminPermissions.has(Permission.ORDER_READ_ANY)).toBe(true);
  });

  it('admin should have more permissions than buyer and seller', () => {
    const adminCount = ROLE_PERMISSIONS[Role.ADMIN].size;
    const buyerCount = ROLE_PERMISSIONS[Role.BUYER].size;
    const sellerCount = ROLE_PERMISSIONS[Role.SELLER].size;
    expect(adminCount).toBeGreaterThan(buyerCount);
    expect(adminCount).toBeGreaterThan(sellerCount);
  });
});

// ─── toRole ───────────────────────────────────────────────────────────────────

describe('toRole', () => {
  it('should return Role.BUYER for "buyer"', () => {
    expect(toRole('buyer')).toBe(Role.BUYER);
  });

  it('should return Role.SELLER for "seller"', () => {
    expect(toRole('seller')).toBe(Role.SELLER);
  });

  it('should return Role.ADMIN for "admin"', () => {
    expect(toRole('admin')).toBe(Role.ADMIN);
  });

  it('should be case-insensitive', () => {
    expect(toRole('BUYER')).toBe(Role.BUYER);
    expect(toRole('Seller')).toBe(Role.SELLER);
    expect(toRole('ADMIN')).toBe(Role.ADMIN);
  });

  it('should return undefined for unknown role', () => {
    expect(toRole('superuser')).toBeUndefined();
    expect(toRole('')).toBeUndefined();
    expect(toRole('moderator')).toBeUndefined();
  });
});

// ─── hasRole ──────────────────────────────────────────────────────────────────

describe('hasRole', () => {
  it('should return true when role matches (string input)', () => {
    expect(hasRole('buyer', Role.BUYER)).toBe(true);
    expect(hasRole('seller', Role.SELLER)).toBe(true);
    expect(hasRole('admin', Role.ADMIN)).toBe(true);
  });

  it('should return true when role matches (enum input)', () => {
    expect(hasRole(Role.BUYER, Role.BUYER)).toBe(true);
    expect(hasRole(Role.SELLER, Role.SELLER)).toBe(true);
    expect(hasRole(Role.ADMIN, Role.ADMIN)).toBe(true);
  });

  it('should return false when role does not match', () => {
    expect(hasRole('buyer', Role.SELLER)).toBe(false);
    expect(hasRole('seller', Role.ADMIN)).toBe(false);
    expect(hasRole('admin', Role.BUYER)).toBe(false);
  });

  it('should return false for unknown role string', () => {
    expect(hasRole('unknown', Role.BUYER)).toBe(false);
  });
});

// ─── hasAnyRole ───────────────────────────────────────────────────────────────

describe('hasAnyRole', () => {
  it('should return true when user has one of the listed roles', () => {
    expect(hasAnyRole('buyer', [Role.BUYER, Role.SELLER])).toBe(true);
    expect(hasAnyRole('admin', [Role.BUYER, Role.ADMIN])).toBe(true);
  });

  it('should return false when user has none of the listed roles', () => {
    expect(hasAnyRole('buyer', [Role.SELLER, Role.ADMIN])).toBe(false);
  });

  it('should return false for empty roles array', () => {
    expect(hasAnyRole('admin', [])).toBe(false);
  });
});

// ─── hasPermission ────────────────────────────────────────────────────────────

describe('hasPermission', () => {
  it('buyer can read products', () => {
    expect(hasPermission(Role.BUYER, Permission.PRODUCT_READ)).toBe(true);
  });

  it('buyer cannot create products', () => {
    expect(hasPermission(Role.BUYER, Permission.PRODUCT_CREATE)).toBe(false);
  });

  it('seller can create products', () => {
    expect(hasPermission(Role.SELLER, Permission.PRODUCT_CREATE)).toBe(true);
  });

  it('seller cannot update other sellers products', () => {
    expect(hasPermission(Role.SELLER, Permission.PRODUCT_UPDATE_ANY)).toBe(false);
  });

  it('admin can update any product', () => {
    expect(hasPermission(Role.ADMIN, Permission.PRODUCT_UPDATE_ANY)).toBe(true);
  });

  it('admin can access audit logs', () => {
    expect(hasPermission(Role.ADMIN, Permission.AUDIT_LOG_READ)).toBe(true);
  });

  it('buyer cannot access audit logs', () => {
    expect(hasPermission(Role.BUYER, Permission.AUDIT_LOG_READ)).toBe(false);
  });

  it('seller cannot access audit logs', () => {
    expect(hasPermission(Role.SELLER, Permission.AUDIT_LOG_READ)).toBe(false);
  });

  it('should return false for unknown role string', () => {
    expect(hasPermission('unknown', Permission.PRODUCT_READ)).toBe(false);
  });

  it('should work with string role input', () => {
    expect(hasPermission('buyer', Permission.PRODUCT_READ)).toBe(true);
    expect(hasPermission('seller', Permission.PRODUCT_CREATE)).toBe(true);
    expect(hasPermission('admin', Permission.AUDIT_LOG_READ)).toBe(true);
  });

  // Requirement 2.3: Buyer cannot access other buyers' orders
  it('buyer cannot read any order (only own)', () => {
    expect(hasPermission(Role.BUYER, Permission.ORDER_READ_ANY)).toBe(false);
    expect(hasPermission(Role.BUYER, Permission.ORDER_READ_OWN)).toBe(true);
  });

  // Requirement 2.4: Seller cannot modify other sellers' products
  it('seller cannot update any product (only own)', () => {
    expect(hasPermission(Role.SELLER, Permission.PRODUCT_UPDATE_ANY)).toBe(false);
    expect(hasPermission(Role.SELLER, Permission.PRODUCT_UPDATE_OWN)).toBe(true);
  });

  // Requirement 2.5: Admin can perform sensitive operations
  it('admin can perform sensitive operations', () => {
    expect(hasPermission(Role.ADMIN, Permission.SENSITIVE_OPERATION)).toBe(true);
  });

  it('buyer cannot perform sensitive operations', () => {
    expect(hasPermission(Role.BUYER, Permission.SENSITIVE_OPERATION)).toBe(false);
  });

  it('seller cannot perform sensitive operations', () => {
    expect(hasPermission(Role.SELLER, Permission.SENSITIVE_OPERATION)).toBe(false);
  });
});

// ─── hasAllPermissions ────────────────────────────────────────────────────────

describe('hasAllPermissions', () => {
  it('should return true when user has all listed permissions', () => {
    expect(
      hasAllPermissions(Role.BUYER, [Permission.PRODUCT_READ, Permission.ORDER_CREATE]),
    ).toBe(true);
  });

  it('should return false when user is missing at least one permission', () => {
    expect(
      hasAllPermissions(Role.BUYER, [Permission.PRODUCT_READ, Permission.PRODUCT_CREATE]),
    ).toBe(false);
  });

  it('should return true for empty permissions array', () => {
    expect(hasAllPermissions(Role.BUYER, [])).toBe(true);
  });
});

// ─── hasAnyPermission ─────────────────────────────────────────────────────────

describe('hasAnyPermission', () => {
  it('should return true when user has at least one listed permission', () => {
    expect(
      hasAnyPermission(Role.BUYER, [Permission.PRODUCT_CREATE, Permission.PRODUCT_READ]),
    ).toBe(true);
  });

  it('should return false when user has none of the listed permissions', () => {
    expect(
      hasAnyPermission(Role.BUYER, [Permission.PRODUCT_CREATE, Permission.AUDIT_LOG_READ]),
    ).toBe(false);
  });

  it('should return false for empty permissions array', () => {
    expect(hasAnyPermission(Role.BUYER, [])).toBe(false);
  });
});

// ─── Convenience helpers ──────────────────────────────────────────────────────

describe('isBuyer', () => {
  it('should return true for buyer role', () => {
    expect(isBuyer(Role.BUYER)).toBe(true);
    expect(isBuyer('buyer')).toBe(true);
  });

  it('should return false for non-buyer roles', () => {
    expect(isBuyer(Role.SELLER)).toBe(false);
    expect(isBuyer(Role.ADMIN)).toBe(false);
    expect(isBuyer('unknown')).toBe(false);
  });
});

describe('isSeller', () => {
  it('should return true for seller role', () => {
    expect(isSeller(Role.SELLER)).toBe(true);
    expect(isSeller('seller')).toBe(true);
  });

  it('should return false for non-seller roles', () => {
    expect(isSeller(Role.BUYER)).toBe(false);
    expect(isSeller(Role.ADMIN)).toBe(false);
    expect(isSeller('unknown')).toBe(false);
  });
});

describe('isAdmin', () => {
  it('should return true for admin role', () => {
    expect(isAdmin(Role.ADMIN)).toBe(true);
    expect(isAdmin('admin')).toBe(true);
  });

  it('should return false for non-admin roles', () => {
    expect(isAdmin(Role.BUYER)).toBe(false);
    expect(isAdmin(Role.SELLER)).toBe(false);
    expect(isAdmin('unknown')).toBe(false);
  });
});

// ─── getPermissionsForRole ────────────────────────────────────────────────────

describe('getPermissionsForRole', () => {
  it('should return an array of permissions for a valid role', () => {
    const buyerPerms = getPermissionsForRole(Role.BUYER);
    expect(Array.isArray(buyerPerms)).toBe(true);
    expect(buyerPerms.length).toBeGreaterThan(0);
    expect(buyerPerms).toContain(Permission.PRODUCT_READ);
  });

  it('should return empty array for unknown role', () => {
    expect(getPermissionsForRole('unknown')).toEqual([]);
  });

  it('should work with string role input', () => {
    const sellerPerms = getPermissionsForRole('seller');
    expect(sellerPerms).toContain(Permission.PRODUCT_CREATE);
  });

  it('admin should have the most permissions', () => {
    const adminPerms = getPermissionsForRole(Role.ADMIN);
    const buyerPerms = getPermissionsForRole(Role.BUYER);
    const sellerPerms = getPermissionsForRole(Role.SELLER);
    expect(adminPerms.length).toBeGreaterThan(buyerPerms.length);
    expect(adminPerms.length).toBeGreaterThan(sellerPerms.length);
  });
});

// ─── isValidRole ──────────────────────────────────────────────────────────────

describe('isValidRole', () => {
  it('should return true for valid role strings', () => {
    expect(isValidRole('buyer')).toBe(true);
    expect(isValidRole('seller')).toBe(true);
    expect(isValidRole('admin')).toBe(true);
  });

  it('should return false for invalid role strings', () => {
    expect(isValidRole('superuser')).toBe(false);
    expect(isValidRole('')).toBe(false);
    expect(isValidRole('moderator')).toBe(false);
    expect(isValidRole('BUYER')).toBe(false); // case-sensitive check
  });
});
