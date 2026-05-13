/**
 * Step-Up Token Manager Unit Tests
 *
 * Tests for createStepUpToken, validateStepUpToken, validateAndConsumeStepUpToken,
 * revokeStepUpToken, and getStepUpTokenTTL.
 *
 * All Redis interactions are mocked so no real Redis server is required.
 */

// ─── Mock Redis ───────────────────────────────────────────────────────────────
const mockRedis = {
  setEx: jest.fn(),
  get: jest.fn(),
  del: jest.fn(),
  ttl: jest.fn(),
};

jest.mock('@secure-shopping/shared/cache', () => ({
  getRedisClient: jest.fn(() => mockRedis),
}));

import {
  createStepUpToken,
  validateStepUpToken,
  validateAndConsumeStepUpToken,
  revokeStepUpToken,
  getStepUpTokenTTL,
  StepUpTokenData,
} from './step-up-token';

// ─── Helpers ──────────────────────────────────────────────────────────────────

function makeTokenData(overrides: Partial<StepUpTokenData> = {}): StepUpTokenData {
  return {
    userId: 'admin-user-id',
    createdAt: Date.now(),
    ipAddress: '127.0.0.1',
    ...overrides,
  };
}

// ─── Tests ────────────────────────────────────────────────────────────────────

describe('Step-Up Token Manager', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  // ── createStepUpToken ───────────────────────────────────────────────────────

  describe('createStepUpToken', () => {
    it('should store a token in Redis with 15-minute TTL and return a non-empty token string', async () => {
      mockRedis.setEx.mockResolvedValue('OK');

      const token = await createStepUpToken('admin-user-id', '127.0.0.1');

      expect(typeof token).toBe('string');
      expect(token.length).toBeGreaterThan(0);

      // Verify Redis was called with correct TTL (900 seconds = 15 min)
      expect(mockRedis.setEx).toHaveBeenCalledTimes(1);
      const [key, ttl, value] = mockRedis.setEx.mock.calls[0];
      expect(key).toContain('stepup:admin-user-id:');
      expect(ttl).toBe(900);

      const stored = JSON.parse(value) as StepUpTokenData;
      expect(stored.userId).toBe('admin-user-id');
      expect(stored.ipAddress).toBe('127.0.0.1');
      expect(typeof stored.createdAt).toBe('number');
    });

    it('should generate unique tokens on each call', async () => {
      mockRedis.setEx.mockResolvedValue('OK');

      const token1 = await createStepUpToken('admin-user-id', '127.0.0.1');
      const token2 = await createStepUpToken('admin-user-id', '127.0.0.1');

      expect(token1).not.toBe(token2);
    });
  });

  // ── validateStepUpToken (non-consuming) ────────────────────────────────────

  describe('validateStepUpToken', () => {
    it('should return token data for a valid token', async () => {
      const data = makeTokenData();
      mockRedis.get.mockResolvedValue(JSON.stringify(data));

      const result = await validateStepUpToken('admin-user-id', 'valid-token-id');

      expect(result).not.toBeNull();
      expect(result!.userId).toBe('admin-user-id');
      expect(result!.ipAddress).toBe('127.0.0.1');
    });

    it('should return null when token does not exist in Redis', async () => {
      mockRedis.get.mockResolvedValue(null);

      const result = await validateStepUpToken('admin-user-id', 'nonexistent-token');

      expect(result).toBeNull();
    });

    it('should return null when stored userId does not match the claimed userId', async () => {
      const data = makeTokenData({ userId: 'other-user-id' });
      mockRedis.get.mockResolvedValue(JSON.stringify(data));

      const result = await validateStepUpToken('admin-user-id', 'some-token');

      expect(result).toBeNull();
    });

    it('should return null when stored value is invalid JSON', async () => {
      mockRedis.get.mockResolvedValue('not-valid-json{{{');

      const result = await validateStepUpToken('admin-user-id', 'bad-token');

      expect(result).toBeNull();
    });

    it('should NOT delete the token from Redis (non-consuming)', async () => {
      const data = makeTokenData();
      mockRedis.get.mockResolvedValue(JSON.stringify(data));

      await validateStepUpToken('admin-user-id', 'valid-token-id');

      expect(mockRedis.del).not.toHaveBeenCalled();
    });
  });

  // ── validateAndConsumeStepUpToken (single-use) ─────────────────────────────

  describe('validateAndConsumeStepUpToken', () => {
    it('should return token data and delete the token on success', async () => {
      const data = makeTokenData();
      mockRedis.get.mockResolvedValue(JSON.stringify(data));
      mockRedis.del.mockResolvedValue(1);

      const result = await validateAndConsumeStepUpToken('admin-user-id', 'valid-token-id');

      expect(result).not.toBeNull();
      expect(result!.userId).toBe('admin-user-id');
      // Token must be consumed (deleted)
      expect(mockRedis.del).toHaveBeenCalledTimes(1);
    });

    it('should return null and not call del when token does not exist', async () => {
      mockRedis.get.mockResolvedValue(null);

      const result = await validateAndConsumeStepUpToken('admin-user-id', 'missing-token');

      expect(result).toBeNull();
      expect(mockRedis.del).not.toHaveBeenCalled();
    });

    it('should return null when userId mismatch and not delete the token', async () => {
      const data = makeTokenData({ userId: 'attacker-id' });
      mockRedis.get.mockResolvedValue(JSON.stringify(data));

      const result = await validateAndConsumeStepUpToken('admin-user-id', 'stolen-token');

      expect(result).toBeNull();
      expect(mockRedis.del).not.toHaveBeenCalled();
    });
  });

  // ── revokeStepUpToken ──────────────────────────────────────────────────────

  describe('revokeStepUpToken', () => {
    it('should return true when the token existed and was deleted', async () => {
      mockRedis.del.mockResolvedValue(1);

      const result = await revokeStepUpToken('admin-user-id', 'existing-token');

      expect(result).toBe(true);
      expect(mockRedis.del).toHaveBeenCalledTimes(1);
    });

    it('should return false when the token did not exist', async () => {
      mockRedis.del.mockResolvedValue(0);

      const result = await revokeStepUpToken('admin-user-id', 'nonexistent-token');

      expect(result).toBe(false);
    });
  });

  // ── getStepUpTokenTTL ──────────────────────────────────────────────────────

  describe('getStepUpTokenTTL', () => {
    it('should return the remaining TTL from Redis', async () => {
      mockRedis.ttl.mockResolvedValue(750);

      const ttl = await getStepUpTokenTTL('admin-user-id', 'some-token');

      expect(ttl).toBe(750);
    });

    it('should return -2 when the key does not exist', async () => {
      mockRedis.ttl.mockResolvedValue(-2);

      const ttl = await getStepUpTokenTTL('admin-user-id', 'missing-token');

      expect(ttl).toBe(-2);
    });
  });
});
