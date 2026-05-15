/**
 * Token Blacklist Unit Tests
 *
 * Tests for the token blacklist manager
 * Requirement 16.3: Invalidate session and add refresh token to blacklist
 */

// Mock Redis client
const mockSetEx = jest.fn().mockResolvedValue('OK');
const mockExists = jest.fn().mockResolvedValue(0);
const mockDel = jest.fn().mockResolvedValue(1);
const mockGetRedisClient = jest.fn().mockReturnValue({
  setEx: mockSetEx,
  exists: mockExists,
  del: mockDel,
});

jest.mock('@secure-shopping/shared/cache', () => ({
  getRedisClient: mockGetRedisClient,
}));

import { addToBlacklist, isBlacklisted, removeFromBlacklist } from './token-blacklist.js';

describe('Token Blacklist', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockGetRedisClient.mockReturnValue({
      setEx: mockSetEx,
      exists: mockExists,
      del: mockDel,
    });
    mockSetEx.mockResolvedValue('OK');
    mockExists.mockResolvedValue(0);
    mockDel.mockResolvedValue(1);
  });

  describe('addToBlacklist', () => {
    it('should add token to blacklist with correct key and TTL', async () => {
      const tokenId = 'test-jti-123';
      const ttl = 3600; // 1 hour

      await addToBlacklist(tokenId, ttl);

      expect(mockGetRedisClient).toHaveBeenCalledTimes(1);
      expect(mockSetEx).toHaveBeenCalledWith(
        `blacklist:refresh:${tokenId}`,
        ttl,
        '1'
      );
    });

    it('should use the correct blacklist key prefix', async () => {
      await addToBlacklist('my-token-id', 1800);

      const callArgs = mockSetEx.mock.calls[0];
      expect(callArgs[0]).toBe('blacklist:refresh:my-token-id');
    });

    it('should store the value "1" as the blacklist marker', async () => {
      await addToBlacklist('token-id', 900);

      const callArgs = mockSetEx.mock.calls[0];
      expect(callArgs[2]).toBe('1');
    });

    it('should propagate Redis errors', async () => {
      mockSetEx.mockRejectedValueOnce(new Error('Redis connection error'));

      await expect(addToBlacklist('token-id', 900)).rejects.toThrow('Redis connection error');
    });
  });

  describe('isBlacklisted', () => {
    it('should return false when token is not blacklisted', async () => {
      mockExists.mockResolvedValueOnce(0);

      const result = await isBlacklisted('non-blacklisted-token');

      expect(result).toBe(false);
      expect(mockExists).toHaveBeenCalledWith('blacklist:refresh:non-blacklisted-token');
    });

    it('should return true when token is blacklisted', async () => {
      mockExists.mockResolvedValueOnce(1);

      const result = await isBlacklisted('blacklisted-token');

      expect(result).toBe(true);
      expect(mockExists).toHaveBeenCalledWith('blacklist:refresh:blacklisted-token');
    });

    it('should use the correct blacklist key prefix for lookup', async () => {
      mockExists.mockResolvedValueOnce(0);

      await isBlacklisted('my-jti');

      expect(mockExists).toHaveBeenCalledWith('blacklist:refresh:my-jti');
    });

    it('should propagate Redis errors', async () => {
      mockExists.mockRejectedValueOnce(new Error('Redis connection error'));

      await expect(isBlacklisted('token-id')).rejects.toThrow('Redis connection error');
    });
  });

  describe('removeFromBlacklist', () => {
    it('should return true when token was successfully removed', async () => {
      mockDel.mockResolvedValueOnce(1);

      const result = await removeFromBlacklist('token-to-remove');

      expect(result).toBe(true);
      expect(mockDel).toHaveBeenCalledWith('blacklist:refresh:token-to-remove');
    });

    it('should return false when token was not found in blacklist', async () => {
      mockDel.mockResolvedValueOnce(0);

      const result = await removeFromBlacklist('non-existent-token');

      expect(result).toBe(false);
    });

    it('should use the correct blacklist key prefix for deletion', async () => {
      mockDel.mockResolvedValueOnce(1);

      await removeFromBlacklist('my-jti');

      expect(mockDel).toHaveBeenCalledWith('blacklist:refresh:my-jti');
    });

    it('should propagate Redis errors', async () => {
      mockDel.mockRejectedValueOnce(new Error('Redis connection error'));

      await expect(removeFromBlacklist('token-id')).rejects.toThrow('Redis connection error');
    });
  });

  describe('Integration: add then check', () => {
    it('should correctly detect a token after it is blacklisted', async () => {
      const tokenId = 'integration-test-token';

      // First add to blacklist
      await addToBlacklist(tokenId, 3600);

      // Now simulate it being found
      mockExists.mockResolvedValueOnce(1);

      const result = await isBlacklisted(tokenId);
      expect(result).toBe(true);
    });

    it('should correctly detect a token is not blacklisted after removal', async () => {
      const tokenId = 'remove-test-token';

      // Remove from blacklist
      mockDel.mockResolvedValueOnce(1);
      await removeFromBlacklist(tokenId);

      // Now simulate it not being found
      mockExists.mockResolvedValueOnce(0);

      const result = await isBlacklisted(tokenId);
      expect(result).toBe(false);
    });
  });
});
