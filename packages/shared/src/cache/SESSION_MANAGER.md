# Session Manager

Redis-based session storage implementation for the Secure Shopping Agent Platform.

## Overview

The Session Manager provides secure, Redis-backed session storage with automatic TTL management, CSRF token generation, and comprehensive session lifecycle management.

## Features

- ✅ **Session CRUD Operations**: Create, read, update, and delete sessions
- ✅ **Automatic TTL Management**: 30-minute session expiration with automatic refresh
- ✅ **CSRF Token Generation**: Secure CSRF tokens for each session
- ✅ **Session Validation**: Validate session existence and integrity
- ✅ **User Session Management**: Manage all sessions for a specific user
- ✅ **IP Change Detection**: Detect potential session hijacking
- ✅ **Activity Tracking**: Track last activity timestamp

## Session Data Structure

```typescript
interface SessionData {
  userId: string;        // User identifier
  role: string;          // User role (buyer, seller, admin)
  ipAddress: string;     // Client IP address
  userAgent: string;     // Client user agent
  createdAt: number;     // Session creation timestamp
  lastActivity: number;  // Last activity timestamp
  csrfToken: string;     // CSRF token for this session
}
```

## Configuration

- **TTL**: 30 minutes (1800 seconds)
- **Key Prefix**: `session:`
- **CSRF Token Length**: 32 bytes (64 hex characters)

## API Reference

### Session Creation

#### `createSession(userId, role, ipAddress, userAgent)`

Creates a new session with automatic CSRF token generation.

```typescript
const { sessionId, sessionData } = await createSession(
  'user-123',
  'buyer',
  '192.168.1.1',
  'Mozilla/5.0'
);
```

**Returns**: `{ sessionId: string, sessionData: SessionData }`

### Session Retrieval

#### `getSession(sessionId)`

Retrieves session data by session ID.

```typescript
const sessionData = await getSession('session-123');
if (sessionData) {
  console.log('User ID:', sessionData.userId);
}
```

**Returns**: `SessionData | null`

### Session Updates

#### `updateSession(sessionId, updates)`

Updates session data and refreshes TTL.

```typescript
const updatedSession = await updateSession('session-123', {
  lastActivity: Date.now(),
  ipAddress: '192.168.1.2'
});
```

**Returns**: `SessionData | null`

#### `updateSessionActivity(sessionId)`

Updates the lastActivity timestamp and refreshes TTL.

```typescript
await updateSessionActivity('session-123');
```

**Returns**: `SessionData | null`

### Session Deletion

#### `deleteSession(sessionId)`

Deletes a specific session.

```typescript
const deleted = await deleteSession('session-123');
console.log('Session deleted:', deleted);
```

**Returns**: `boolean`

#### `deleteUserSessions(userId)`

Deletes all sessions for a specific user (useful for logout from all devices).

```typescript
const count = await deleteUserSessions('user-123');
console.log(`Deleted ${count} sessions`);
```

**Returns**: `number` (count of deleted sessions)

### Session Validation

#### `validateSession(sessionId)`

Checks if a session exists and is valid.

```typescript
const isValid = await validateSession('session-123');
if (!isValid) {
  // Redirect to login
}
```

**Returns**: `boolean`

### TTL Management

#### `getSessionTTL(sessionId)`

Gets the remaining time-to-live for a session.

```typescript
const ttl = await getSessionTTL('session-123');
console.log(`Session expires in ${ttl} seconds`);
```

**Returns**: `number` (seconds, -1 if not found, -2 if no TTL)

#### `refreshSessionTTL(sessionId)`

Extends the session expiration time to 30 minutes from now.

```typescript
await refreshSessionTTL('session-123');
```

**Returns**: `boolean`

### User Session Management

#### `getUserSessions(userId)`

Gets all active sessions for a user.

```typescript
const sessions = await getUserSessions('user-123');
sessions.forEach(({ sessionId, sessionData }) => {
  console.log(`Session ${sessionId} from ${sessionData.ipAddress}`);
});
```

**Returns**: `Array<{ sessionId: string, sessionData: SessionData }>`

### Security Features

#### `hasSessionIpChanged(sessionId, currentIpAddress)`

Detects if the session IP address has changed (potential session hijacking).

```typescript
const ipChanged = await hasSessionIpChanged('session-123', '192.168.1.2');
if (ipChanged) {
  // Require re-authentication
}
```

**Returns**: `boolean`

### Utility Functions

#### `generateSessionId()`

Generates a cryptographically secure random session ID.

```typescript
const sessionId = generateSessionId();
```

**Returns**: `string` (64 hex characters)

#### `generateCsrfToken()`

Generates a cryptographically secure CSRF token.

```typescript
const csrfToken = generateCsrfToken();
```

**Returns**: `string` (64 hex characters)

#### `getSessionConfig()`

Gets the current session configuration.

```typescript
const config = getSessionConfig();
console.log('Session TTL:', config.ttl);
```

**Returns**: `{ ttl: number, keyPrefix: string, csrfTokenLength: number }`

## Usage Examples

### Basic Session Flow

```typescript
import {
  createSession,
  getSession,
  updateSessionActivity,
  deleteSession
} from '@secure-shopping/shared';

// 1. User logs in - create session
const { sessionId, sessionData } = await createSession(
  'user-123',
  'buyer',
  req.ip,
  req.headers['user-agent']
);

// Store sessionId in cookie
res.cookie('sessionId', sessionId, {
  httpOnly: true,
  secure: true,
  sameSite: 'strict',
  maxAge: 30 * 60 * 1000 // 30 minutes
});

// 2. On each request - validate and update activity
const session = await getSession(sessionId);
if (!session) {
  return res.status(401).json({ error: 'Session expired' });
}

await updateSessionActivity(sessionId);

// 3. User logs out - delete session
await deleteSession(sessionId);
res.clearCookie('sessionId');
```

### Password Change - Invalidate All Sessions

```typescript
import { deleteUserSessions } from '@secure-shopping/shared';

// After password change, logout from all devices
const deletedCount = await deleteUserSessions(userId);
console.log(`Invalidated ${deletedCount} sessions`);
```

### Session Hijacking Detection

```typescript
import { getSession, hasSessionIpChanged } from '@secure-shopping/shared';

const session = await getSession(sessionId);
if (!session) {
  return res.status(401).json({ error: 'Invalid session' });
}

// Check if IP address has changed
const ipChanged = await hasSessionIpChanged(sessionId, req.ip);
if (ipChanged) {
  // Require re-authentication
  return res.status(403).json({
    error: 'Session security check failed',
    requireReauth: true
  });
}
```

### CSRF Protection

```typescript
import { getSession } from '@secure-shopping/shared';

// Validate CSRF token from request
const session = await getSession(sessionId);
const csrfToken = req.headers['x-csrf-token'];

if (!session || session.csrfToken !== csrfToken) {
  return res.status(403).json({ error: 'Invalid CSRF token' });
}
```

## Requirements Mapping

This implementation satisfies the following requirements:

- **需求 1**: 使用者身份驗證 - Session management for authenticated users
- **需求 1.7**: JWT Token 和 Session 管理 - Redis-based session storage
- **需求 1.8**: 閒置 30 分鐘自動登出 - Automatic TTL expiration
- **需求 16**: 會話管理安全 - Secure session implementation
- **需求 16.2**: 至少 128 位元的隨機 Session ID - 256-bit (32 bytes) session IDs
- **需求 16.3**: 登出時使 Session 失效 - Session deletion
- **需求 16.4**: 密碼變更時使所有 Session 失效 - Delete all user sessions
- **需求 16.6**: IP 位址變更偵測 - Session hijacking detection

## Testing

The session manager includes comprehensive unit tests covering:

- Session creation and data validation
- Session retrieval and updates
- Session deletion (single and bulk)
- TTL management and refresh
- User session management
- IP change detection
- CSRF token generation
- Error handling

Run tests:

```bash
npm test -- session.manager.test.ts
```

## Security Considerations

1. **Cryptographically Secure Random Generation**: Uses Node.js `crypto.randomBytes()` for session IDs and CSRF tokens
2. **Automatic Expiration**: 30-minute TTL prevents long-lived sessions
3. **IP Change Detection**: Helps detect session hijacking attempts
4. **CSRF Protection**: Unique CSRF token per session
5. **Activity Tracking**: Monitors last activity for idle timeout enforcement

## Performance

- **Redis Storage**: Fast in-memory storage with sub-millisecond latency
- **Automatic TTL**: Redis handles expiration automatically, no manual cleanup needed
- **Efficient Scanning**: Uses Redis SCAN for safe iteration over large key sets

## Future Enhancements

- [ ] Session limit per user (e.g., max 5 concurrent sessions)
- [ ] Session fingerprinting (browser, device info)
- [ ] Suspicious activity detection (rapid IP changes, unusual access patterns)
- [ ] Session analytics and monitoring
- [ ] Distributed session management across multiple Redis instances
