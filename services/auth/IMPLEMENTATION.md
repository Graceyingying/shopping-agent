# Auth Service Implementation - Task 3.1.1

## Overview

This document describes the implementation of the registration API endpoint for the secure shopping agent platform.

## Implemented Features

### 1. Email Validation (Requirement 1.1)

**File**: `src/validators/email.validator.ts`

- RFC 5322 compliant email validation
- Validates email format, length, and structure
- Checks for:
  - Presence of @ symbol
  - Valid local and domain parts
  - Domain contains at least one dot
  - Maximum lengths (254 chars total, 64 for local, 255 for domain)
  - Invalid characters and formats

**Tests**:
- Unit tests: `src/validators/email.validator.test.ts`
- Property tests: `src/validators/email.validator.property.test.ts` (Property 10)

### 2. Password Complexity Validation (Requirement 1.2)

**File**: `src/validators/password.validator.ts`

- Validates password complexity requirements:
  - Minimum 12 characters
  - Contains uppercase letter
  - Contains lowercase letter
  - Contains number
  - Contains special character
  - Maximum 128 characters (DoS prevention)
- Provides password strength scoring (0-5)

**Tests**:
- Unit tests: `src/validators/password.validator.test.ts`
- Property tests: `src/validators/password.validator.property.test.ts` (Property 11)

### 3. Password Hashing (Requirement 6.4)

**File**: `src/utils/password-hasher.ts`

- Uses bcrypt with cost factor 12
- Implements IPasswordHasher interface
- Provides hash() and verify() methods
- Proper error handling

### 4. Verification Token Generation (Requirement 1.3)

**File**: `src/utils/token-generator.ts`

- Generates secure random tokens using crypto.randomBytes
- 32-byte tokens (64 hex characters)
- Supports expiration timestamps (default 24 hours)
- Provides token expiry checking

### 5. Registration API Endpoint

**File**: `src/routes/auth.routes.ts`

**Endpoint**: `POST /api/auth/register`

**Request Body**:
```json
{
  "email": "user@example.com",
  "password": "SecurePass123!",
  "name": "John Doe",
  "role": "buyer"
}
```

**Response** (201 Created):
```json
{
  "userId": "uuid",
  "message": "Registration successful. Please check your email to verify your account."
}
```

**Error Responses**:
- 400: Validation errors (invalid email, weak password, missing fields)
- 409: User already exists

### 6. Auth Service

**File**: `src/services/auth.service.ts`

Implements:
- `register()`: Complete registration flow with validation
- `verifyEmail()`: Email verification using token
- `resendVerificationEmail()`: Resend verification token

### 7. Additional Endpoints

**Email Verification**: `POST /api/auth/verify-email`
```json
{
  "token": "verification-token"
}
```

**Resend Verification**: `POST /api/auth/resend-verification`
```json
{
  "email": "user@example.com"
}
```

## Project Structure

```
services/auth/
├── src/
│   ├── validators/
│   │   ├── email.validator.ts
│   │   ├── email.validator.test.ts
│   │   ├── email.validator.property.test.ts
│   │   ├── password.validator.ts
│   │   ├── password.validator.test.ts
│   │   └── password.validator.property.test.ts
│   ├── utils/
│   │   ├── password-hasher.ts
│   │   └── token-generator.ts
│   ├── services/
│   │   └── auth.service.ts
│   ├── routes/
│   │   └── auth.routes.ts
│   └── index.ts
├── jest.config.js
├── package.json
├── tsconfig.json
└── IMPLEMENTATION.md
```

## Testing

### Unit Tests

Run unit tests:
```bash
npm test
```

Run with coverage:
```bash
npm run test:coverage
```

### Property-Based Tests

Property tests are included in the test suite and use fast-check library:

- **Property 10**: Email validation properties
  - Valid emails are accepted
  - Invalid formats are rejected
  - Case-insensitive handling
  - Whitespace trimming
  - Length limits

- **Property 11**: Password complexity properties
  - Valid passwords meeting all requirements are accepted
  - Missing requirements are rejected
  - Length constraints are enforced
  - Strength scoring is consistent
  - Validation is idempotent

## Error Handling

All errors follow a consistent format:

```json
{
  "error": {
    "code": "ERROR_CODE",
    "message": "Human-readable error message",
    "timestamp": "2024-01-01T00:00:00.000Z",
    "requestId": "request-id"
  }
}
```

Error codes:
- `MISSING_FIELDS`: Required fields not provided
- `VALIDATION_ERROR`: Input validation failed
- `USER_EXISTS`: Email already registered
- `INVALID_TOKEN`: Verification token invalid
- `TOKEN_EXPIRED`: Verification token expired
- `INTERNAL_SERVER_ERROR`: Unexpected server error

## Security Features

1. **Password Security**:
   - Bcrypt hashing with cost factor 12
   - Never store plain text passwords
   - Strong complexity requirements

2. **Email Verification**:
   - Secure random tokens (32 bytes)
   - 24-hour expiration
   - One-time use tokens

3. **Input Validation**:
   - Strict email format validation
   - Password complexity enforcement
   - Length limits to prevent DoS

4. **Error Messages**:
   - Don't leak sensitive information
   - Consistent error format
   - Request ID for tracking

## Dependencies

```json
{
  "dependencies": {
    "express": "^4.18.2",
    "bcrypt": "^5.1.1",
    "jsonwebtoken": "^9.0.2",
    "@prisma/client": "^5.7.1"
  },
  "devDependencies": {
    "@types/express": "^4.17.21",
    "@types/bcrypt": "^5.0.2",
    "@types/jest": "^29.5.11",
    "jest": "^29.7.0",
    "ts-jest": "^29.1.1",
    "fast-check": "^3.15.0",
    "typescript": "^5.3.3"
  }
}
```

## Running the Service

### Development Mode

```bash
npm run dev
```

### Production Mode

```bash
npm run build
npm start
```

### Environment Variables

Required environment variables (see `.env.example`):
- `DATABASE_URL`: PostgreSQL connection string
- `PORT`: Service port (default: 3001)
- `NODE_ENV`: Environment (development/staging/production)

## API Documentation

### Health Check

```
GET /health
```

Response:
```json
{
  "status": "healthy",
  "service": "auth-service",
  "timestamp": "2024-01-01T00:00:00.000Z"
}
```

### Register User

```
POST /api/auth/register
Content-Type: application/json

{
  "email": "user@example.com",
  "password": "SecurePass123!",
  "name": "John Doe",
  "role": "buyer"
}
```

### Verify Email

```
POST /api/auth/verify-email
Content-Type: application/json

{
  "token": "verification-token-here"
}
```

### Resend Verification

```
POST /api/auth/resend-verification
Content-Type: application/json

{
  "email": "user@example.com"
}
```

## Next Steps

The following features are planned for future tasks:

1. Login endpoint (Task 3.1.2)
2. JWT token generation and validation
3. Password reset functionality
4. Session management
5. Rate limiting
6. CSRF protection
7. Integration with notification service for email sending

## Notes

- Email sending is currently logged to console (TODO: integrate with notification service)
- The service requires a running PostgreSQL database with the User model from Prisma schema
- All timestamps use ISO 8601 format
- The service uses Express.js for HTTP handling
- Database operations use Prisma ORM

## Compliance

This implementation satisfies:
- ✅ Requirement 1.1: Email format validation
- ✅ Requirement 1.2: Password complexity validation
- ✅ Requirement 1.3: Verification token generation and email sending (email integration pending)
- ✅ Requirement 6.4: Bcrypt password hashing with cost factor 12
- ✅ Property 10: Email validation property tests
- ✅ Property 11: Password complexity property tests
