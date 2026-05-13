# JWT Key Management Guide

## Overview

This service uses **RS256 (RSA Signature with SHA-256)** algorithm for JWT token signing and verification. RS256 is an asymmetric algorithm that uses a private key for signing tokens and a public key for verification.

## Task 3.3.1 Implementation

This implementation fulfills the requirements of task 3.3.1:
- ✅ Generate Access Token (15 minutes expiry)
- ✅ Generate Refresh Token (7 days expiry)
- ✅ Implement Token verification logic
- ✅ Use RS256 signing algorithm

## Why RS256?

RS256 offers several security advantages over symmetric algorithms (like HS256):

1. **Key Separation**: Private key stays on auth service, public key can be distributed
2. **Microservices**: Other services can verify tokens without sharing secrets
3. **Key Rotation**: Easier to rotate keys without updating all services
4. **Security**: Private key compromise doesn't expose verification capability

## Development Environment

### Automatic Key Generation

In development, RSA key pairs are automatically generated on first run if they don't exist:

```
services/auth/keys/
├── jwt-private.pem  (Private key for signing)
└── jwt-public.pem   (Public key for verification)
```

**⚠️ Warning**: Auto-generated keys are for development only. Never use them in production!

### Manual Key Generation

You can manually generate RSA keys using OpenSSL:

```bash
# Create keys directory
mkdir -p services/auth/keys

# Generate private key (2048 bits)
openssl genrsa -out services/auth/keys/jwt-private.pem 2048

# Extract public key
openssl rsa -in services/auth/keys/jwt-private.pem -pubout -out services/auth/keys/jwt-public.pem

# Set appropriate permissions (Unix/Linux/Mac)
chmod 600 services/auth/keys/jwt-private.pem
chmod 644 services/auth/keys/jwt-public.pem
```

## Production Environment

### ⚠️ CRITICAL: Do NOT use file-based keys in production!

In production, use a proper **Key Management Service (KMS)**:

### Option 1: AWS KMS (Recommended for AWS)

```typescript
import { KMSClient, SignCommand, VerifyCommand } from '@aws-sdk/client-kms';

const kmsClient = new KMSClient({ region: 'us-east-1' });

// Sign token
const signCommand = new SignCommand({
  KeyId: process.env.KMS_KEY_ID,
  Message: Buffer.from(tokenPayload),
  SigningAlgorithm: 'RSASSA_PKCS1_V1_5_SHA_256',
});

const { Signature } = await kmsClient.send(signCommand);
```

### Option 2: HashiCorp Vault

```typescript
import vault from 'node-vault';

const vaultClient = vault({
  endpoint: process.env.VAULT_ADDR,
  token: process.env.VAULT_TOKEN,
});

// Retrieve keys from Vault
const { data } = await vaultClient.read('secret/jwt-keys');
const privateKey = data.private_key;
const publicKey = data.public_key;
```

### Option 3: Azure Key Vault

```typescript
import { KeyClient } from '@azure/keyvault-keys';
import { CryptographyClient } from '@azure/keyvault-keys';

const keyClient = new KeyClient(vaultUrl, credential);
const key = await keyClient.getKey('jwt-signing-key');

const cryptoClient = new CryptographyClient(key, credential);
const signResult = await cryptoClient.sign('RS256', digest);
```

## Key Rotation Strategy

### Recommended Rotation Schedule

- **Development**: No rotation needed (keys are ephemeral)
- **Staging**: Rotate every 90 days
- **Production**: Rotate every 90 days (as per design document requirement 6.7)

### Rotation Process

1. **Generate new key pair** in KMS
2. **Keep old public key** available for verification (grace period)
3. **Start signing with new private key**
4. **After grace period** (e.g., 7 days = max refresh token lifetime), remove old public key
5. **Update all services** with new public key endpoint

### Zero-Downtime Rotation

```typescript
// Support multiple public keys during rotation
const PUBLIC_KEYS = [
  process.env.JWT_PUBLIC_KEY_CURRENT,
  process.env.JWT_PUBLIC_KEY_PREVIOUS, // Grace period
];

function verifyToken(token: string): JWTPayload {
  for (const publicKey of PUBLIC_KEYS) {
    try {
      return jwt.verify(token, publicKey, { algorithms: ['RS256'] });
    } catch (error) {
      continue; // Try next key
    }
  }
  throw new Error('Invalid token');
}
```

## Public Key Distribution

### API Endpoint for Public Key

Other microservices can fetch the public key via API:

```typescript
// GET /api/auth/.well-known/jwks.json
app.get('/.well-known/jwks.json', (req, res) => {
  const publicKey = TokenGenerator.getPublicKey();

  // Convert to JWK format
  const jwk = {
    keys: [
      {
        kty: 'RSA',
        use: 'sig',
        kid: 'auth-service-key-1',
        alg: 'RS256',
        n: '...', // Modulus
        e: '...', // Exponent
      },
    ],
  };

  res.json(jwk);
});
```

### Caching Strategy

Services should cache the public key with TTL:

```typescript
let cachedPublicKey: string | null = null;
let cacheExpiry: number = 0;

async function getPublicKey(): Promise<string> {
  if (cachedPublicKey && Date.now() < cacheExpiry) {
    return cachedPublicKey;
  }

  const response = await fetch('http://auth-service/.well-known/jwks.json');
  const jwks = await response.json();

  cachedPublicKey = jwks.keys[0];
  cacheExpiry = Date.now() + 3600000; // 1 hour

  return cachedPublicKey;
}
```

## Security Best Practices

### 1. Private Key Protection

- ✅ Never commit private keys to version control
- ✅ Use environment variables or KMS in production
- ✅ Set restrictive file permissions (600) in development
- ✅ Rotate keys regularly (every 90 days)
- ✅ Use hardware security modules (HSM) for critical systems

### 2. Token Security

- ✅ Short expiry for access tokens (15 minutes)
- ✅ Longer expiry for refresh tokens (7 days)
- ✅ Include issuer (`iss`) and audience (`aud`) claims
- ✅ Validate all claims during verification
- ✅ Use HTTPS only for token transmission

### 3. Key Size

- ✅ Minimum 2048 bits for RSA keys
- ✅ Consider 4096 bits for high-security applications
- ❌ Never use keys smaller than 2048 bits

### 4. Algorithm Whitelist

```typescript
// Always specify allowed algorithms
jwt.verify(token, publicKey, {
  algorithms: ['RS256'], // Whitelist only RS256
});
```

This prevents algorithm confusion attacks (e.g., using HS256 with public key as secret).

## Monitoring and Alerts

### Key Metrics to Monitor

1. **Token Generation Rate**: Unusual spikes may indicate attack
2. **Verification Failures**: High rate may indicate key issues
3. **Key Age**: Alert when approaching rotation deadline
4. **KMS API Errors**: Monitor KMS service availability

### Example Alert Rules

```yaml
# Prometheus alert rules
groups:
  - name: jwt_security
    rules:
      - alert: HighTokenVerificationFailureRate
        expr: rate(jwt_verification_failures[5m]) > 0.1
        annotations:
          summary: High JWT verification failure rate

      - alert: JWTKeyRotationDue
        expr: days_since_key_rotation > 85
        annotations:
          summary: JWT key rotation due in 5 days
```

## Troubleshooting

### Common Issues

#### 1. "Invalid access token" error

**Cause**: Token signed with different key or algorithm mismatch

**Solution**:
- Verify key files exist and are readable
- Check algorithm is RS256
- Ensure issuer and audience match

#### 2. "Access token has expired" error

**Cause**: Token older than 15 minutes

**Solution**:
- Use refresh token to get new access token
- Check system clock synchronization (NTP)

#### 3. Keys not found in production

**Cause**: KMS not configured or credentials missing

**Solution**:
- Set KMS environment variables
- Verify IAM permissions for KMS access
- Check KMS key exists and is enabled

## Testing

### Unit Tests

Run the comprehensive test suite:

```bash
cd services/auth
npm test token-generator.test.ts
```

Tests cover:
- ✅ Token generation (access and refresh)
- ✅ Token verification
- ✅ Expiry validation
- ✅ Algorithm verification (RS256)
- ✅ Round-trip (generate → verify)
- ✅ Error handling

### Integration Tests

Test with real tokens:

```bash
# Generate token
curl -X POST http://localhost:3001/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"test@example.com","password":"SecurePass123!"}'

# Verify token
curl http://localhost:3001/api/auth/verify \
  -H "Authorization: Bearer <access_token>"
```

## References

- [RFC 7519 - JSON Web Token (JWT)](https://tools.ietf.org/html/rfc7519)
- [RFC 7518 - JSON Web Algorithms (JWA)](https://tools.ietf.org/html/rfc7518)
- [OWASP JWT Security Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/JSON_Web_Token_for_Java_Cheat_Sheet.html)
- [Auth0 - RS256 vs HS256](https://auth0.com/blog/rs256-vs-hs256-whats-the-difference/)

## Support

For questions or issues related to JWT implementation:
1. Check this documentation
2. Review test cases in `token-generator.test.ts`
3. Consult the design document: `.kiro/specs/secure-shopping-agent-platform/design.md`
4. Contact the security team for production key management
