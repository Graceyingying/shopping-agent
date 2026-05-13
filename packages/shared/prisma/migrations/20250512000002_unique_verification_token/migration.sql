-- Migration: Add unique constraint on email_verification_token
-- Fixes: auth.service.ts uses findFirst instead of findUnique because
--        email_verification_token had no unique constraint (Problem 3-9)

-- First clean up any potential duplicates (safety measure)
-- In practice there should be none, but this prevents the migration from failing
DELETE FROM "users" u1
USING "users" u2
WHERE u1."email_verification_token" = u2."email_verification_token"
  AND u1."email_verification_token" IS NOT NULL
  AND u1.id > u2.id;

-- Add unique index (partial - only for non-null values)
CREATE UNIQUE INDEX "users_email_verification_token_key"
  ON "users"("email_verification_token")
  WHERE "email_verification_token" IS NOT NULL;
