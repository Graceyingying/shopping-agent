-- 驗證 Products 表建立腳本
-- 此腳本用於驗證 Products 表及其索引是否正確建立

\c shopping_platform;

-- 檢查 Products 表是否存在
SELECT
    CASE
        WHEN EXISTS (
            SELECT FROM information_schema.tables
            WHERE table_schema = 'public'
            AND table_name = 'products'
        )
        THEN '✓ Products 表已建立'
        ELSE '✗ Products 表不存在'
    END AS table_status;

-- 檢查 Products 表結構
\d products

-- 檢查所有索引
SELECT
    indexname,
    indexdef
FROM pg_indexes
WHERE tablename = 'products'
ORDER BY indexname;

-- 驗證必要的索引是否存在
SELECT
    CASE WHEN EXISTS (SELECT 1 FROM pg_indexes WHERE tablename = 'products' AND indexname = 'idx_products_seller')
        THEN '✓' ELSE '✗' END || ' idx_products_seller (seller_id 索引)' AS index_check
UNION ALL
SELECT
    CASE WHEN EXISTS (SELECT 1 FROM pg_indexes WHERE tablename = 'products' AND indexname = 'idx_products_category')
        THEN '✓' ELSE '✗' END || ' idx_products_category (category 索引)'
UNION ALL
SELECT
    CASE WHEN EXISTS (SELECT 1 FROM pg_indexes WHERE tablename = 'products' AND indexname = 'idx_products_status')
        THEN '✓' ELSE '✗' END || ' idx_products_status (status 索引)'
UNION ALL
SELECT
    CASE WHEN EXISTS (SELECT 1 FROM pg_indexes WHERE tablename = 'products' AND indexname = 'idx_products_price')
        THEN '✓' ELSE '✗' END || ' idx_products_price (price 索引)'
UNION ALL
SELECT
    CASE WHEN EXISTS (SELECT 1 FROM pg_indexes WHERE tablename = 'products' AND indexname = 'idx_products_name_gin')
        THEN '✓' ELSE '✗' END || ' idx_products_name_gin (全文搜尋 GIN 索引)';

-- 檢查約束條件
SELECT
    conname AS constraint_name,
    contype AS constraint_type,
    pg_get_constraintdef(oid) AS constraint_definition
FROM pg_constraint
WHERE conrelid = 'products'::regclass
ORDER BY contype, conname;

-- 測試插入範例資料（需要先有 users 和 campaigns 資料）
DO $
DECLARE
    test_user_id UUID;
BEGIN
    -- 建立測試使用者（如果不存在）
    INSERT INTO users (email, password_hash, name, role, email_verified)
    VALUES ('test_seller@example.com', '$2b$12$test_hash', 'Test Seller', 'seller', true)
    ON CONFLICT (email) DO NOTHING
    RETURNING id INTO test_user_id;

    -- 如果使用者已存在，取得其 ID
    IF test_user_id IS NULL THEN
        SELECT id INTO test_user_id FROM users WHERE email = 'test_seller@example.com';
    END IF;

    -- 插入測試商品
    INSERT INTO products (seller_id, name, description, price, stock, category, status)
    VALUES
        (test_user_id, 'Test Product 1', 'This is a test product for verification', 99.99, 10, 'Electronics', 'active'),
        (test_user_id, 'Test Product 2', 'Another test product', 149.50, 5, 'Fashion', 'active')
    ON CONFLICT DO NOTHING;

    RAISE NOTICE '✓ 測試資料插入成功';
EXCEPTION
    WHEN OTHERS THEN
        RAISE NOTICE '✗ 測試資料插入失敗: %', SQLERRM;
END $;

-- 驗證資料插入
SELECT
    COUNT(*) AS total_products,
    COUNT(CASE WHEN status = 'active' THEN 1 END) AS active_products,
    COUNT(CASE WHEN deleted_at IS NULL THEN 1 END) AS non_deleted_products
FROM products;

-- 測試全文搜尋索引
EXPLAIN (ANALYZE, BUFFERS)
SELECT id, name, price
FROM products
WHERE to_tsvector('english', name) @@ to_tsquery('english', 'test')
AND deleted_at IS NULL;

-- 測試價格範圍查詢
EXPLAIN (ANALYZE, BUFFERS)
SELECT id, name, price
FROM products
WHERE price BETWEEN 50 AND 150
AND status = 'active'
AND deleted_at IS NULL;

RAISE NOTICE '========================================';
RAISE NOTICE 'Products 表驗證完成！';
RAISE NOTICE '========================================';
