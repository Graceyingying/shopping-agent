-- 驗證 Payments 和 Refunds 表的建立
-- 此腳本用於驗證任務 2.1.5 的完成

\c shopping_platform;

-- 驗證 Payments 表結構
DO $
DECLARE
    table_exists BOOLEAN;
    column_count INTEGER;
    index_count INTEGER;
BEGIN
    -- 檢查 Payments 表是否存在
    SELECT EXISTS (
        SELECT FROM information_schema.tables
        WHERE table_schema = 'public'
        AND table_name = 'payments'
    ) INTO table_exists;

    IF table_exists THEN
        RAISE NOTICE '✓ Payments 表已存在';

        -- 檢查欄位數量
        SELECT COUNT(*) INTO column_count
        FROM information_schema.columns
        WHERE table_schema = 'public'
        AND table_name = 'payments';

        RAISE NOTICE '  - 欄位數量: %', column_count;

        -- 檢查索引數量
        SELECT COUNT(*) INTO index_count
        FROM pg_indexes
        WHERE schemaname = 'public'
        AND tablename = 'payments';

        RAISE NOTICE '  - 索引數量: %', index_count;
    ELSE
        RAISE EXCEPTION '✗ Payments 表不存在';
    END IF;
END $;

-- 驗證 Payments 表的欄位
DO $
DECLARE
    required_columns TEXT[] := ARRAY[
        'id', 'order_id', 'amount', 'currency', 'payment_method',
        'status', 'gateway_transaction_id', 'gateway_response',
        'escrow_status', 'created_at', 'updated_at', 'completed_at', 'refunded_at'
    ];
    col TEXT;
    col_exists BOOLEAN;
BEGIN
    RAISE NOTICE '';
    RAISE NOTICE '驗證 Payments 表欄位:';

    FOREACH col IN ARRAY required_columns
    LOOP
        SELECT EXISTS (
            SELECT FROM information_schema.columns
            WHERE table_schema = 'public'
            AND table_name = 'payments'
            AND column_name = col
        ) INTO col_exists;

        IF col_exists THEN
            RAISE NOTICE '  ✓ 欄位 % 存在', col;
        ELSE
            RAISE EXCEPTION '  ✗ 欄位 % 不存在', col;
        END IF;
    END LOOP;
END $;

-- 驗證 Payments 表的約束
DO $
DECLARE
    constraint_count INTEGER;
BEGIN
    RAISE NOTICE '';
    RAISE NOTICE '驗證 Payments 表約束:';

    -- 檢查 CHECK 約束
    SELECT COUNT(*) INTO constraint_count
    FROM information_schema.check_constraints
    WHERE constraint_schema = 'public'
    AND constraint_name LIKE 'payments_%';

    RAISE NOTICE '  - CHECK 約束數量: %', constraint_count;

    -- 檢查外鍵約束
    SELECT COUNT(*) INTO constraint_count
    FROM information_schema.table_constraints
    WHERE constraint_schema = 'public'
    AND table_name = 'payments'
    AND constraint_type = 'FOREIGN KEY';

    RAISE NOTICE '  - 外鍵約束數量: %', constraint_count;
END $;

-- 驗證 Payments 表的索引
DO $
DECLARE
    required_indexes TEXT[] := ARRAY[
        'idx_payments_order',
        'idx_payments_status',
        'idx_payments_escrow_status',
        'idx_payments_gateway_transaction',
        'idx_payments_created_at'
    ];
    idx TEXT;
    idx_exists BOOLEAN;
BEGIN
    RAISE NOTICE '';
    RAISE NOTICE '驗證 Payments 表索引:';

    FOREACH idx IN ARRAY required_indexes
    LOOP
        SELECT EXISTS (
            SELECT FROM pg_indexes
            WHERE schemaname = 'public'
            AND tablename = 'payments'
            AND indexname = idx
        ) INTO idx_exists;

        IF idx_exists THEN
            RAISE NOTICE '  ✓ 索引 % 存在', idx;
        ELSE
            RAISE EXCEPTION '  ✗ 索引 % 不存在', idx;
        END IF;
    END LOOP;
END $;

-- 驗證 Refunds 表結構
DO $
DECLARE
    table_exists BOOLEAN;
    column_count INTEGER;
    index_count INTEGER;
BEGIN
    RAISE NOTICE '';
    RAISE NOTICE '================================================';
    RAISE NOTICE '';

    -- 檢查 Refunds 表是否存在
    SELECT EXISTS (
        SELECT FROM information_schema.tables
        WHERE table_schema = 'public'
        AND table_name = 'refunds'
    ) INTO table_exists;

    IF table_exists THEN
        RAISE NOTICE '✓ Refunds 表已存在';

        -- 檢查欄位數量
        SELECT COUNT(*) INTO column_count
        FROM information_schema.columns
        WHERE table_schema = 'public'
        AND table_name = 'refunds';

        RAISE NOTICE '  - 欄位數量: %', column_count;

        -- 檢查索引數量
        SELECT COUNT(*) INTO index_count
        FROM pg_indexes
        WHERE schemaname = 'public'
        AND tablename = 'refunds';

        RAISE NOTICE '  - 索引數量: %', index_count;
    ELSE
        RAISE EXCEPTION '✗ Refunds 表不存在';
    END IF;
END $;

-- 驗證 Refunds 表的欄位
DO $
DECLARE
    required_columns TEXT[] := ARRAY[
        'id', 'payment_id', 'amount', 'reason', 'status',
        'gateway_refund_id', 'created_at', 'updated_at', 'completed_at'
    ];
    col TEXT;
    col_exists BOOLEAN;
BEGIN
    RAISE NOTICE '';
    RAISE NOTICE '驗證 Refunds 表欄位:';

    FOREACH col IN ARRAY required_columns
    LOOP
        SELECT EXISTS (
            SELECT FROM information_schema.columns
            WHERE table_schema = 'public'
            AND table_name = 'refunds'
            AND column_name = col
        ) INTO col_exists;

        IF col_exists THEN
            RAISE NOTICE '  ✓ 欄位 % 存在', col;
        ELSE
            RAISE EXCEPTION '  ✗ 欄位 % 不存在', col;
        END IF;
    END LOOP;
END $;

-- 驗證 Refunds 表的約束
DO $
DECLARE
    constraint_count INTEGER;
BEGIN
    RAISE NOTICE '';
    RAISE NOTICE '驗證 Refunds 表約束:';

    -- 檢查 CHECK 約束
    SELECT COUNT(*) INTO constraint_count
    FROM information_schema.check_constraints
    WHERE constraint_schema = 'public'
    AND constraint_name LIKE 'refunds_%';

    RAISE NOTICE '  - CHECK 約束數量: %', constraint_count;

    -- 檢查外鍵約束
    SELECT COUNT(*) INTO constraint_count
    FROM information_schema.table_constraints
    WHERE constraint_schema = 'public'
    AND table_name = 'refunds'
    AND constraint_type = 'FOREIGN KEY';

    RAISE NOTICE '  - 外鍵約束數量: %', constraint_count;
END $;

-- 驗證 Refunds 表的索引
DO $
DECLARE
    required_indexes TEXT[] := ARRAY[
        'idx_refunds_payment',
        'idx_refunds_status',
        'idx_refunds_created_at'
    ];
    idx TEXT;
    idx_exists BOOLEAN;
BEGIN
    RAISE NOTICE '';
    RAISE NOTICE '驗證 Refunds 表索引:';

    FOREACH idx IN ARRAY required_indexes
    LOOP
        SELECT EXISTS (
            SELECT FROM pg_indexes
            WHERE schemaname = 'public'
            AND tablename = 'refunds'
            AND indexname = idx
        ) INTO idx_exists;

        IF idx_exists THEN
            RAISE NOTICE '  ✓ 索引 % 存在', idx;
        ELSE
            RAISE EXCEPTION '  ✗ 索引 % 不存在', idx;
        END IF;
    END LOOP;
END $;

-- 驗證表之間的關聯
DO $
DECLARE
    fk_exists BOOLEAN;
BEGIN
    RAISE NOTICE '';
    RAISE NOTICE '================================================';
    RAISE NOTICE '';
    RAISE NOTICE '驗證表關聯:';

    -- 檢查 Payments -> Orders 外鍵
    SELECT EXISTS (
        SELECT FROM information_schema.table_constraints tc
        JOIN information_schema.key_column_usage kcu
            ON tc.constraint_name = kcu.constraint_name
        WHERE tc.constraint_type = 'FOREIGN KEY'
        AND tc.table_name = 'payments'
        AND kcu.column_name = 'order_id'
    ) INTO fk_exists;

    IF fk_exists THEN
        RAISE NOTICE '  ✓ Payments -> Orders 外鍵存在';
    ELSE
        RAISE EXCEPTION '  ✗ Payments -> Orders 外鍵不存在';
    END IF;

    -- 檢查 Refunds -> Payments 外鍵
    SELECT EXISTS (
        SELECT FROM information_schema.table_constraints tc
        JOIN information_schema.key_column_usage kcu
            ON tc.constraint_name = kcu.constraint_name
        WHERE tc.constraint_type = 'FOREIGN KEY'
        AND tc.table_name = 'refunds'
        AND kcu.column_name = 'payment_id'
    ) INTO fk_exists;

    IF fk_exists THEN
        RAISE NOTICE '  ✓ Refunds -> Payments 外鍵存在';
    ELSE
        RAISE EXCEPTION '  ✗ Refunds -> Payments 外鍵不存在';
    END IF;
END $;

-- 測試插入和查詢功能
DO $
DECLARE
    test_order_id UUID;
    test_payment_id UUID;
    test_refund_id UUID;
BEGIN
    RAISE NOTICE '';
    RAISE NOTICE '================================================';
    RAISE NOTICE '';
    RAISE NOTICE '測試資料操作:';

    -- 檢查是否有訂單可用於測試
    SELECT id INTO test_order_id FROM orders LIMIT 1;

    IF test_order_id IS NOT NULL THEN
        -- 測試插入 Payment
        INSERT INTO payments (
            order_id, amount, currency, payment_method, status
        ) VALUES (
            test_order_id, 1000.00, 'TWD', 'stripe', 'pending'
        ) RETURNING id INTO test_payment_id;

        RAISE NOTICE '  ✓ 成功插入測試付款記錄 (ID: %)', test_payment_id;

        -- 測試插入 Refund
        INSERT INTO refunds (
            payment_id, amount, reason, status
        ) VALUES (
            test_payment_id, 500.00, '測試退款', 'pending'
        ) RETURNING id INTO test_refund_id;

        RAISE NOTICE '  ✓ 成功插入測試退款記錄 (ID: %)', test_refund_id;

        -- 清理測試資料
        DELETE FROM refunds WHERE id = test_refund_id;
        DELETE FROM payments WHERE id = test_payment_id;

        RAISE NOTICE '  ✓ 成功清理測試資料';
    ELSE
        RAISE NOTICE '  ⚠ 無可用訂單進行測試，跳過資料操作測試';
    END IF;
END $;

-- 最終總結
DO $
BEGIN
    RAISE NOTICE '';
    RAISE NOTICE '================================================';
    RAISE NOTICE '';
    RAISE NOTICE '✓✓✓ 任務 2.1.5 驗證完成 ✓✓✓';
    RAISE NOTICE '';
    RAISE NOTICE '已成功驗證:';
    RAISE NOTICE '  1. Payments 表結構完整';
    RAISE NOTICE '  2. Payments 表所有必要欄位存在';
    RAISE NOTICE '  3. Payments 表所有必要索引存在';
    RAISE NOTICE '  4. Refunds 表結構完整';
    RAISE NOTICE '  5. Refunds 表所有必要欄位存在';
    RAISE NOTICE '  6. Refunds 表所有必要索引存在';
    RAISE NOTICE '  7. 表之間的外鍵關聯正確';
    RAISE NOTICE '';
    RAISE NOTICE '符合需求:';
    RAISE NOTICE '  - 需求 10: 付款系統整合';
    RAISE NOTICE '  - 需求 11: 付款資料解析與驗證';
    RAISE NOTICE '  - 需求 12: 退款處理';
    RAISE NOTICE '';
    RAISE NOTICE '================================================';
END $;
