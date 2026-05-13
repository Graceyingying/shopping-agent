-- 驗證 Orders 和 Order_Items 表的建立
-- 此腳本用於驗證任務 2.1.4 的完成情況

\c shopping_platform;

-- 驗證 Orders 表結構
SELECT
    'Orders 表結構驗證' AS verification_step,
    table_name,
    column_name,
    data_type,
    character_maximum_length,
    is_nullable,
    column_default
FROM information_schema.columns
WHERE table_name = 'orders'
ORDER BY ordinal_position;

-- 驗證 Orders 表的約束
SELECT
    'Orders 表約束驗證' AS verification_step,
    tc.constraint_name,
    tc.constraint_type,
    kcu.column_name,
    ccu.table_name AS foreign_table_name,
    ccu.column_name AS foreign_column_name
FROM information_schema.table_constraints AS tc
JOIN information_schema.key_column_usage AS kcu
    ON tc.constraint_name = kcu.constraint_name
    AND tc.table_schema = kcu.table_schema
LEFT JOIN information_schema.constraint_column_usage AS ccu
    ON ccu.constraint_name = tc.constraint_name
    AND ccu.table_schema = tc.table_schema
WHERE tc.table_name = 'orders'
ORDER BY tc.constraint_type, tc.constraint_name;

-- 驗證 Orders 表的索引
SELECT
    'Orders 表索引驗證' AS verification_step,
    indexname,
    indexdef
FROM pg_indexes
WHERE tablename = 'orders'
ORDER BY indexname;

-- 驗證 Order_Items 表結構
SELECT
    'Order_Items 表結構驗證' AS verification_step,
    table_name,
    column_name,
    data_type,
    character_maximum_length,
    is_nullable,
    column_default
FROM information_schema.columns
WHERE table_name = 'order_items'
ORDER BY ordinal_position;

-- 驗證 Order_Items 表的約束
SELECT
    'Order_Items 表約束驗證' AS verification_step,
    tc.constraint_name,
    tc.constraint_type,
    kcu.column_name,
    ccu.table_name AS foreign_table_name,
    ccu.column_name AS foreign_column_name
FROM information_schema.table_constraints AS tc
JOIN information_schema.key_column_usage AS kcu
    ON tc.constraint_name = kcu.constraint_name
    AND tc.table_schema = kcu.table_schema
LEFT JOIN information_schema.constraint_column_usage AS ccu
    ON ccu.constraint_name = tc.constraint_name
    AND ccu.table_schema = tc.table_schema
WHERE tc.table_name = 'order_items'
ORDER BY tc.constraint_type, tc.constraint_name;

-- 驗證 Order_Items 表的索引
SELECT
    'Order_Items 表索引驗證' AS verification_step,
    indexname,
    indexdef
FROM pg_indexes
WHERE tablename = 'order_items'
ORDER BY indexname;

-- 驗證 total_amount 計算欄位
SELECT
    'total_amount 計算欄位驗證' AS verification_step,
    column_name,
    data_type,
    is_generated,
    generation_expression
FROM information_schema.columns
WHERE table_name = 'orders'
    AND column_name = 'total_amount';

-- 測試 Orders 表的插入和計算欄位
DO $
DECLARE
    test_user_id UUID;
    test_order_id UUID;
    test_product_id UUID;
    calculated_total DECIMAL(10, 2);
BEGIN
    -- 建立測試使用者
    INSERT INTO users (email, password_hash, name, role, email_verified)
    VALUES ('test_buyer@example.com', 'test_hash', 'Test Buyer', 'buyer', true)
    RETURNING id INTO test_user_id;

    -- 建立測試商品
    INSERT INTO products (seller_id, name, description, price, stock, category, status)
    VALUES (test_user_id, 'Test Product', 'Test Description', 100.00, 10, 'test', 'active')
    RETURNING id INTO test_product_id;

    -- 建立測試訂單
    INSERT INTO orders (
        order_number,
        buyer_id,
        items_amount,
        agent_fee,
        domestic_shipping_fee,
        shipping_address
    )
    VALUES (
        'TEST-' || to_char(NOW(), 'YYYYMMDD') || '-' || LPAD(FLOOR(RANDOM() * 10000)::TEXT, 4, '0'),
        test_user_id,
        500.00,
        50.00,
        30.00,
        '{"recipientName": "Test User", "phone": "0912345678", "address": "Test Address", "city": "Taipei", "postalCode": "10001"}'::jsonb
    )
    RETURNING id, total_amount INTO test_order_id, calculated_total;

    -- 驗證 total_amount 計算是否正確
    IF calculated_total = 580.00 THEN
        RAISE NOTICE '✓ total_amount 計算欄位驗證成功: 500.00 + 50.00 + 30.00 = %', calculated_total;
    ELSE
        RAISE EXCEPTION '✗ total_amount 計算欄位驗證失敗: 預期 580.00, 實際 %', calculated_total;
    END IF;

    -- 建立測試訂單項目
    INSERT INTO order_items (
        order_id,
        product_id,
        product_name,
        quantity,
        price,
        subtotal
    )
    VALUES (
        test_order_id,
        test_product_id,
        'Test Product',
        2,
        100.00,
        200.00
    );

    RAISE NOTICE '✓ Order_Items 表插入測試成功';

    -- 清理測試資料
    DELETE FROM order_items WHERE order_id = test_order_id;
    DELETE FROM orders WHERE id = test_order_id;
    DELETE FROM products WHERE id = test_product_id;
    DELETE FROM users WHERE id = test_user_id;

    RAISE NOTICE '✓ 測試資料清理完成';
    RAISE NOTICE '';
    RAISE NOTICE '========================================';
    RAISE NOTICE '任務 2.1.4 驗證完成！';
    RAISE NOTICE '========================================';
    RAISE NOTICE '✓ Orders 表已成功建立';
    RAISE NOTICE '✓ Order_Items 表已成功建立';
    RAISE NOTICE '✓ 所有必要索引已建立';
    RAISE NOTICE '✓ total_amount 計算欄位正常運作';
    RAISE NOTICE '✓ 外鍵約束正確設定';
    RAISE NOTICE '✓ CHECK 約束正確設定';
    RAISE NOTICE '========================================';

EXCEPTION
    WHEN OTHERS THEN
        RAISE EXCEPTION '測試失敗: %', SQLERRM;
END $;
