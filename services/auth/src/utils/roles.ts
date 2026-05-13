/**
 * Role Definitions and Permission System
 *
 * Defines the three user roles (buyer, seller, admin) and their associated permissions.
 * Implements role-checking utility functions for authorization.
 *
 * Requirement 2.1: Support three roles: buyer, seller, and admin
 * Requirement 2.2: Validate user role permissions when accessing resources
 */

// ─── Role Enum ────────────────────────────────────────────────────────────────

/**
 * User roles supported by the platform.
 * Requirement 2.1: Three roles — buyer, seller, admin
 */
export enum Role {
  BUYER = 'buyer',
  SELLER = 'seller',
  ADMIN = 'admin',
}

// ─── Permission Definitions ───────────────────────────────────────────────────

/**
 * All permissions available in the system.
 * Each permission maps to a specific action on a resource.
 */
export enum Permission {
  // Product permissions
  PRODUCT_READ = 'product:read',
  PRODUCT_CREATE = 'product:create',
  PRODUCT_UPDATE_OWN = 'product:update:own',
  PRODUCT_UPDATE_ANY = 'product:update:any',
  PRODUCT_DELETE_OWN = 'product:delete:own',
  PRODUCT_DELETE_ANY = 'product:delete:any',

  // Order permissions
  ORDER_READ_OWN = 'order:read:own',
  ORDER_READ_ANY = 'order:read:any',
  ORDER_CREATE = 'order:create',
  ORDER_UPDATE_OWN = 'order:update:own',
  ORDER_UPDATE_ANY = 'order:update:any',
  ORDER_CANCEL_OWN = 'order:cancel:own',
  ORDER_CANCEL_ANY = 'order:cancel:any',

  // Payment permissions
  PAYMENT_INITIATE = 'payment:initiate',
  PAYMENT_READ_OWN = 'payment:read:own',
  PAYMENT_READ_ANY = 'payment:read:any',
  REFUND_REQUEST = 'refund:request',
  REFUND_APPROVE = 'refund:approve',
  REFUND_MANAGE_ANY = 'refund:manage:any',

  // User management permissions
  USER_READ_OWN = 'user:read:own',
  USER_UPDATE_OWN = 'user:update:own',
  USER_DELETE_OWN = 'user:delete:own',
  USER_READ_ANY = 'user:read:any',
  USER_UPDATE_ANY = 'user:update:any',
  USER_DELETE_ANY = 'user:delete:any',
  USER_MANAGE_ROLES = 'user:manage:roles',

  // Admin-only permissions
  AUDIT_LOG_READ = 'audit:log:read',
  AUDIT_LOG_EXPORT = 'audit:log:export',
  SYSTEM_SETTINGS_MANAGE = 'system:settings:manage',
  SENSITIVE_OPERATION = 'system:sensitive:operation',
}

// ─── Role → Permission Mapping ────────────────────────────────────────────────

/**
 * Permissions granted to each role.
 * Requirement 2.1: Define what each role can do.
 */
export const ROLE_PERMISSIONS: Record<Role, ReadonlySet<Permission>> = {
  [Role.BUYER]: new Set<Permission>([
    Permission.PRODUCT_READ,
    Permission.ORDER_READ_OWN,
    Permission.ORDER_CREATE,
    Permission.ORDER_CANCEL_OWN,
    Permission.PAYMENT_INITIATE,
    Permission.PAYMENT_READ_OWN,
    Permission.REFUND_REQUEST,
    Permission.USER_READ_OWN,
    Permission.USER_UPDATE_OWN,
    Permission.USER_DELETE_OWN,
  ]),

  [Role.SELLER]: new Set<Permission>([
    Permission.PRODUCT_READ,
    Permission.PRODUCT_CREATE,
    Permission.PRODUCT_UPDATE_OWN,
    Permission.PRODUCT_DELETE_OWN,
    Permission.ORDER_READ_OWN,
    Permission.ORDER_UPDATE_OWN,
    Permission.REFUND_APPROVE,
    Permission.PAYMENT_READ_OWN,
    Permission.USER_READ_OWN,
    Permission.USER_UPDATE_OWN,
    Permission.USER_DELETE_OWN,
  ]),

  [Role.ADMIN]: new Set<Permission>([
    // Admins inherit all permissions
    Permission.PRODUCT_READ,
    Permission.PRODUCT_CREATE,
    Permission.PRODUCT_UPDATE_OWN,
    Permission.PRODUCT_UPDATE_ANY,
    Permission.PRODUCT_DELETE_OWN,
    Permission.PRODUCT_DELETE_ANY,
    Permission.ORDER_READ_OWN,
    Permission.ORDER_READ_ANY,
    Permission.ORDER_CREATE,
    Permission.ORDER_UPDATE_OWN,
    Permission.ORDER_UPDATE_ANY,
    Permission.ORDER_CANCEL_OWN,
    Permission.ORDER_CANCEL_ANY,
    Permission.PAYMENT_INITIATE,
    Permission.PAYMENT_READ_OWN,
    Permission.PAYMENT_READ_ANY,
    Permission.REFUND_REQUEST,
    Permission.REFUND_APPROVE,
    Permission.REFUND_MANAGE_ANY,
    Permission.USER_READ_OWN,
    Permission.USER_UPDATE_OWN,
    Permission.USER_DELETE_OWN,
    Permission.USER_READ_ANY,
    Permission.USER_UPDATE_ANY,
    Permission.USER_DELETE_ANY,
    Permission.USER_MANAGE_ROLES,
    Permission.AUDIT_LOG_READ,
    Permission.AUDIT_LOG_EXPORT,
    Permission.SYSTEM_SETTINGS_MANAGE,
    Permission.SENSITIVE_OPERATION,
  ]),
};

// ─── Role Checking Utilities ──────────────────────────────────────────────────

/**
 * Normalise a raw role string to a Role enum value.
 * Returns undefined if the value is not a valid role.
 */
export function toRole(value: string): Role | undefined {
  const normalised = value.toLowerCase();
  if (Object.values(Role).includes(normalised as Role)) {
    return normalised as Role;
  }
  return undefined;
}

/**
 * Check whether a user has a specific role.
 *
 * @param userRole - The role of the user (string or Role enum)
 * @param requiredRole - The role to check against
 * @returns true if the user has the required role
 */
export function hasRole(userRole: string | Role, requiredRole: Role): boolean {
  const normalised = typeof userRole === 'string' ? toRole(userRole) : userRole;
  return normalised === requiredRole;
}

/**
 * Check whether a user has at least one of the given roles.
 *
 * @param userRole - The role of the user
 * @param roles - Array of acceptable roles
 * @returns true if the user has any of the specified roles
 */
export function hasAnyRole(userRole: string | Role, roles: Role[]): boolean {
  return roles.some((role) => hasRole(userRole, role));
}

/**
 * Check whether a user has a specific permission based on their role.
 *
 * Requirement 2.2: Validate user role permissions when accessing resources.
 *
 * @param userRole - The role of the user
 * @param permission - The permission to check
 * @returns true if the user's role grants the permission
 */
export function hasPermission(userRole: string | Role, permission: Permission): boolean {
  const role = typeof userRole === 'string' ? toRole(userRole) : userRole;
  if (!role) return false;
  return ROLE_PERMISSIONS[role].has(permission);
}

/**
 * Check whether a user has all of the given permissions.
 *
 * @param userRole - The role of the user
 * @param permissions - Array of permissions that must all be present
 * @returns true if the user's role grants every listed permission
 */
export function hasAllPermissions(userRole: string | Role, permissions: Permission[]): boolean {
  return permissions.every((permission) => hasPermission(userRole, permission));
}

/**
 * Check whether a user has at least one of the given permissions.
 *
 * @param userRole - The role of the user
 * @param permissions - Array of permissions where at least one must be present
 * @returns true if the user's role grants any of the listed permissions
 */
export function hasAnyPermission(userRole: string | Role, permissions: Permission[]): boolean {
  return permissions.some((permission) => hasPermission(userRole, permission));
}

/**
 * Convenience check: is the user a buyer?
 *
 * @param userRole - The role of the user
 */
export function isBuyer(userRole: string | Role): boolean {
  return hasRole(userRole, Role.BUYER);
}

/**
 * Convenience check: is the user a seller?
 *
 * @param userRole - The role of the user
 */
export function isSeller(userRole: string | Role): boolean {
  return hasRole(userRole, Role.SELLER);
}

/**
 * Convenience check: is the user an admin?
 *
 * @param userRole - The role of the user
 */
export function isAdmin(userRole: string | Role): boolean {
  return hasRole(userRole, Role.ADMIN);
}

/**
 * Get all permissions for a given role.
 *
 * @param userRole - The role of the user
 * @returns Array of permissions granted to the role, or empty array for unknown roles
 */
export function getPermissionsForRole(userRole: string | Role): Permission[] {
  const role = typeof userRole === 'string' ? toRole(userRole) : userRole;
  if (!role) return [];
  return Array.from(ROLE_PERMISSIONS[role]);
}

/**
 * Check whether a string is a valid Role value (case-sensitive).
 * The valid values are exactly: "buyer", "seller", "admin".
 *
 * @param value - The string to validate
 * @returns true if the value is a valid role
 */
export function isValidRole(value: string): value is Role {
  return Object.values(Role).includes(value as Role);
}
