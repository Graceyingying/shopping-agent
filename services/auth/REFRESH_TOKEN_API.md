# Refresh Token API

## Overview

The refresh token endpoint allows clients to obtain a new access token using a valid refresh token without requiring the user to log in again.

**Task**: 3.3.2 實作 Token 刷新 API
**Requirements**: 需求 1.7 (JWT Token management)

## Endpoint

```
POST /api/auth/refresh
```

## Request

### Headers

- `Content-Type: application/json`
- `x-request-id` (optional): Request tracking ID

### Body

```json
{
  "refreshToken": "string (required)"
}
```

### Example

```bash
curl -X POST http://localhost:3001/api/auth/refresh \
  -H "Content-Type: application/json" \
  -d '{
    "refreshToken": "eyJhbGciOiJSUzI1NiIsInR5cCI6IkpXVCJ9..."
  }'
```

## Response

### Success (200 OK)

```json
{
  "accessToken": "eyJhbGciOiJSUzI1NiIsInR5cCI6IkpXVCJ9..."
}
```

The new access token:
- Expires in 15 minutes
- Contains user ID, role, and email
- Signed with RS256 algorithm

### Error Responses

#### 400 Bad Request - Missing Refresh Token

```json
{
  "error": {
    "code": "MISSING_REFRESH_TOKEN",
    "message": "Refresh token is required",
    "timestamp": "2025-01-15T10:30:00.000Z",
    "requestId": "abc123"
  }
}
```

#### 401 Unauthorized - Invalid or Expired Token

```json
{
  "error": {
    "code": "INVALID_REFRESH_TOKEN",
    "message": "Refresh token has expired",
    "timestamp": "2025-01-15T10:30:00.000Z",
    "requestId": "abc123"
  }
}
```

Possible messages:
- "Refresh token has expired"
- "Invalid refresh token"
- "Invalid token type"

#### 403 Forbidden - Email Not Verified

```json
{
  "error": {
    "code": "EMAIL_NOT_VERIFIED",
    "message": "Email not verified",
    "timestamp": "2025-01-15T10:30:00.000Z",
    "requestId": "abc123"
  }
}
```

#### 403 Forbidden - Account Locked

```json
{
  "error": {
    "code": "ACCOUNT_LOCKED",
    "message": "Account is locked",
    "timestamp": "2025-01-15T10:30:00.000Z",
    "requestId": "abc123"
  }
}
```

## Security Features

### Token Verification

1. **Signature Verification**: Validates token signature using RS256 public key
2. **Expiry Check**: Ensures token has not expired (7 day lifetime)
3. **Type Check**: Verifies token type is "refresh"
4. **Issuer/Audience**: Validates token issuer and audience claims

### User Validation

1. **User Existence**: Verifies user exists in database
2. **Account Status**: Checks if account is deleted
3. **Email Verification**: Ensures email is verified
4. **Account Lock**: Checks if account is locked due to failed login attempts

### Audit Logging

All refresh token attempts are logged to the audit log with:
- User ID (if token is valid)
- IP address
- User agent
- Request ID
- Timestamp
- Result (success/failure)
- Failure reason (if applicable)

## Usage Flow

```mermaid
sequenceDiagram
    participant Client
    participant API
    participant TokenGenerator
    participant Database
    participant AuditLog

    Client->>API: POST /api/auth/refresh
    API->>TokenGenerator: Verify refresh token

    alt Token Invalid
        TokenGenerator-->>API: Error
        API->>AuditLog: Log failure
        API-->>Client: 401 Unauthorized
    else Token Valid
        TokenGenerator-->>API: Decoded payload
        API->>Database: Get user by ID

        alt User Invalid
            Database-->>API: null or invalid user
            API->>AuditLog: Log failure
            API-->>Client: 401/403 Error
        else User Valid
            Database-->>API: User data
            API->>TokenGenerator: Generate new access token
            TokenGenerator-->>API: New access token
            API->>AuditLog: Log success
            API-->>Client: 200 OK with access token
        end
    end
```

## Implementation Details

### Token Expiry

- **Access Token**: 15 minutes
- **Refresh Token**: 7 days

### Token Payload

**Access Token**:
```json
{
  "userId": "uuid",
  "role": "buyer|seller|admin",
  "email": "user@example.com",
  "iat": 1234567890,
  "exp": 1234568790,
  "iss": "secure-shopping-auth",
  "aud": "secure-shopping-api"
}
```

**Refresh Token**:
```json
{
  "userId": "uuid",
  "type": "refresh",
  "iat": 1234567890,
  "exp": 1234972690,
  "iss": "secure-shopping-auth",
  "aud": "secure-shopping-api"
}
```

### Error Handling

The endpoint handles the following error scenarios:

1. **Missing refresh token**: Returns 400 with clear message
2. **Invalid token format**: Returns 401 with "Invalid refresh token"
3. **Expired token**: Returns 401 with "Refresh token has expired"
4. **User not found**: Returns 401 with "Invalid refresh token" (security: don't reveal user existence)
5. **Deleted account**: Returns 401 with "Invalid refresh token"
6. **Unverified email**: Returns 403 with "Email not verified"
7. **Locked account**: Returns 403 with "Account is locked"

## Testing

### Unit Tests

Located in `services/auth/src/services/auth.service.refresh.test.ts`

Tests cover:
- ✅ Successful token refresh
- ✅ Invalid token rejection
- ✅ Expired token rejection
- ✅ User validation (existence, deletion, verification, lock status)
- ✅ Audit logging
- ✅ Token properties (expiry, payload)

### Integration Tests

Located in `services/auth/src/routes/refresh.routes.test.ts`

Tests cover:
- ✅ HTTP endpoint behavior
- ✅ Request validation
- ✅ Response format
- ✅ Error handling
- ✅ Status codes

## Best Practices

### Client Implementation

1. **Store refresh token securely**: Use secure storage (e.g., HttpOnly cookies, secure storage APIs)
2. **Refresh proactively**: Refresh access token before it expires (e.g., when 5 minutes remaining)
3. **Handle errors gracefully**: If refresh fails, redirect to login
4. **Don't retry indefinitely**: Limit retry attempts to prevent infinite loops

### Example Client Code

```typescript
async function refreshAccessToken(refreshToken: string): Promise<string> {
  try {
    const response = await fetch('http://localhost:3001/api/auth/refresh', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ refreshToken }),
    });

    if (!response.ok) {
      if (response.status === 401 || response.status === 403) {
        // Refresh token invalid or expired - redirect to login
        window.location.href = '/login';
        throw new Error('Session expired');
      }
      throw new Error('Failed to refresh token');
    }

    const data = await response.json();
    return data.accessToken;
  } catch (error) {
    console.error('Token refresh failed:', error);
    throw error;
  }
}

// Use with axios interceptor
axios.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error.config;

    if (error.response?.status === 401 && !originalRequest._retry) {
      originalRequest._retry = true;

      try {
        const refreshToken = getStoredRefreshToken();
        const newAccessToken = await refreshAccessToken(refreshToken);

        // Update stored access token
        setStoredAccessToken(newAccessToken);

        // Retry original request with new token
        originalRequest.headers.Authorization = `Bearer ${newAccessToken}`;
        return axios(originalRequest);
      } catch (refreshError) {
        // Refresh failed - redirect to login
        return Promise.reject(refreshError);
      }
    }

    return Promise.reject(error);
  }
);
```

## Related Documentation

- [JWT Key Management](./JWT_KEY_MANAGEMENT.md)
- [Authentication Implementation](./IMPLEMENTATION.md)
- [API Routes](./src/routes/auth.routes.ts)
