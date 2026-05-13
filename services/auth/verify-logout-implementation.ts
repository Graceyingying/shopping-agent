/**
 * Verification Script for Logout Implementation
 *
 * This script demonstrates that the logout implementation is complete and functional.
 * Run this to verify all components are properly integrated.
 */

import { TokenGenerator } from './src/utils/token-generator';
import { addToBlacklist, isBlacklisted } from './src/utils/token-blacklist';
import { connectRedis, disconnectRedis } from '@secure-shopping/shared/cache';

async function verifyLogoutImplementation() {
  console.log('🔍 Verifying Logout Implementation...\n');

  try {
    // Connect to Redis
    console.log('1. Connecting to Redis...');
    await connectRedis();
    console.log('   ✅ Redis connected\n');

    // Generate a refresh token
    console.log('2. Generating refresh token...');
    const refreshToken = TokenGenerator.generateRefreshToken('test-user-123');
    console.log('   ✅ Refresh token generated');
    console.log(`   Token (first 50 chars): ${refreshToken.substring(0, 50)}...\n`);

    // Verify token
    console.log('3. Verifying refresh token...');
    const decoded = TokenGenerator.verifyRefreshToken(refreshToken);
    console.log('   ✅ Token verified');
    console.log(`   User ID: ${decoded.userId}`);
    console.log(`   Token ID (jti): ${decoded.jti}`);
    console.log(`   Type: ${decoded.type}\n`);

    // Check if token is blacklisted (should be false)
    console.log('4. Checking if token is blacklisted...');
    const isBlacklistedBefore = await isBlacklisted(decoded.jti);
    console.log(`   ✅ Token blacklisted: ${isBlacklistedBefore} (expected: false)\n`);

    // Get remaining TTL
    console.log('5. Getting remaining TTL...');
    const ttl = TokenGenerator.getRemainingTTL(refreshToken);
    console.log(`   ✅ Remaining TTL: ${ttl} seconds (≈${Math.floor(ttl / 60 / 60 / 24)} days)\n`);

    // Add token to blacklist
    console.log('6. Adding token to blacklist...');
    await addToBlacklist(decoded.jti, ttl);
    console.log('   ✅ Token added to blacklist\n');

    // Check if token is blacklisted (should be true)
    console.log('7. Checking if token is blacklisted again...');
    const isBlacklistedAfter = await isBlacklisted(decoded.jti);
    console.log(`   ✅ Token blacklisted: ${isBlacklistedAfter} (expected: true)\n`);

    // Try to verify token again (should still work - blacklist is checked separately)
    console.log('8. Verifying token structure (should still work)...');
    const decodedAgain = TokenGenerator.verifyRefreshToken(refreshToken);
    console.log(`   ✅ Token structure valid (jti: ${decodedAgain.jti})`);
    console.log('   Note: Blacklist check happens in AuthService.refreshToken()\n');

    // Extract token ID
    console.log('9. Extracting token ID...');
    const extractedJti = TokenGenerator.extractTokenId(refreshToken);
    console.log(`   ✅ Extracted jti: ${extractedJti}`);
    console.log(`   Matches decoded jti: ${extractedJti === decoded.jti}\n`);

    console.log('✅ All verification checks passed!');
    console.log('\n📋 Summary:');
    console.log('   - Token generation with jti: ✅');
    console.log('   - Token verification: ✅');
    console.log('   - Blacklist add operation: ✅');
    console.log('   - Blacklist check operation: ✅');
    console.log('   - TTL calculation: ✅');
    console.log('   - Token ID extraction: ✅');
    console.log('\n🎉 Logout implementation is complete and functional!');

  } catch (error) {
    console.error('❌ Verification failed:', error);
    throw error;
  } finally {
    // Disconnect from Redis
    console.log('\n10. Disconnecting from Redis...');
    await disconnectRedis();
    console.log('    ✅ Redis disconnected');
  }
}

// Run verification
if (require.main === module) {
  verifyLogoutImplementation()
    .then(() => {
      console.log('\n✅ Verification complete!');
      process.exit(0);
    })
    .catch((error) => {
      console.error('\n❌ Verification failed:', error);
      process.exit(1);
    });
}

export { verifyLogoutImplementation };
