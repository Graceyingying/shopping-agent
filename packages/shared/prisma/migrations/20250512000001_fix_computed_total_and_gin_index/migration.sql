-- Migration: Fix orders.total_amount as computed column + add GIN index on products.name
-- Fixes:
--   1. orders.total_amount should be GENERATED ALWAYS AS (items_amount + agent_fee + domestic_shipping_fee) STORED
--   2. products needs a GIN full-text search index on name (Requirement 17.1)

-- ============================================================
-- Fix 1: Convert total_amount to a generated (computed) column
-- ============================================================

-- Step 1: Drop the plain column
ALTER TABLE "orders" DROP COLUMN "total_amount";

-- Step 2: Re-add it as a stored generated column
ALTER TABLE "orders"
  ADD COLUMN "total_amount" DECIMAL(10,2)
    GENERATED ALWAYS AS ("items_amount" + "agent_fee" + "domestic_shipping_fee") STORED;

-- ============================================================
-- Fix 2: Add GIN full-text search index on products.name
-- (Requirement 17.1: search in product name and description)
-- ============================================================

CREATE INDEX "products_name_gin_idx"
  ON "products" USING gin(to_tsvector('english', "name"));

-- Also add GIN index on description for full-text search
CREATE INDEX "products_description_gin_idx"
  ON "products" USING gin(to_tsvector('english', coalesce("description", '')));
