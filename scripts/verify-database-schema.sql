-- ============================================================================
-- 資料庫 Schema 驗證腳本
-- 用於驗證所有表和索引是否正確建立
-- ============================================================================

-- 檢查所有表是否存在
SELECT
    'Tables Check' as check_type,
    COUNT(*) as count,
    CASE
        WHEN COUNT(*) = 8 THEN '✅ PASS'
        ELSE '❌ FAIL'
    END as status
FROM information_schema.tables
WHERE table_schema = 'public'
AND table_type = 'BASE TABLE'
AND table_name IN (
    'users',
    'campaigns',
    'products',
    'orders',
    'order_items',
    'payments',
    'refunds',
    '_prisma_migrations'
);

-- 列出所有表
SELECT
    table_name,
    (SELECT COUNT(*) FROM information_schema.columns WHERE table_name = t.table_name AND table_schema = 'public') as column_count
FROM information_schema.tables t
WHERE table_schema = 'public'
AND table_type = 'BASE TABLE'
ORDER BY table_name;

-- 檢查所有 Enum 類型是否存在
SELECT
    'Enums Check' as check_type,
    COUNT(*) as count,
    CASE
        WHEN COUNT(*) = 8 THEN '✅ PASS'
        ELSE '❌ FAIL'
    END as status
FROM pg_type
WHERE typname IN (
    'UserRole',
    'CampaignStatus',
    'ProductStatus',
    'OrderStatus',
    'PaymentStatus',
    'PaymentMethod',
    'EscrowStatus',
    'RefundStatus'
);

-- 列出所有 Enum 類型
SELECT
    t.typname as enum_name,
    array_agg(e.enumlabel ORDER BY e.enumsortorder) as enum_values
FROM pg_type t
JOIN pg_enum e ON t.oid = e.enumtypid
WHERE t.typname IN (
    'UserRole',
    'CampaignStatus',
    'ProductStatus',
    'OrderStatus',
    'PaymentStatus',
    'PaymentMethod',
    'EscrowStatus',
    'RefundStatus'
)
GROUP BY t.typname
ORDER BY t.typname;

-- 檢查索引數量
SELECT
    'Indexes Check' as check_type,
    COUNT(*) as count,
    CASE
        WHEN COUNT(*) >= 20 THEN '✅ PASS'
        ELSE '❌ FAIL'
    END as status
FROM pg_indexes
WHERE schemaname = 'public'
AND indexname NOT LIKE '%_pkey';

-- 列出所有索引
SELECT
    tablename,
    indexname,
    indexdef
FROM pg_indexes
WHERE schemaname = 'public'
ORDER BY tablename, indexname;

-- 檢查外鍵約束
SELECT
    'Foreign Keys Check' as check_type,
    COUNT(*) as count,
    CASE
        WHEN COUNT(*) = 9 THEN '✅ PASS'
        ELSE '❌ FAIL'
    END as status
FROM information_schema.table_constraints
WHERE constraint_schema = 'public'
AND constraint_type = 'FOREIGN KEY';

-- 列出所有外鍵約束
SELECT
    tc.table_name,
    tc.constraint_name,
    kcu.column_name,
    ccu.table_name AS foreign_table_name,
    ccu.column_name AS foreign_column_name,
    rc.delete_rule,
    rc.update_rule
FROM information_schema.table_constraints AS tc
JOIN information_schema.key_column_usage AS kcu
    ON tc.constraint_name = kcu.constraint_name
    AND tc.table_schema = kcu.table_schema
JOIN information_schema.constraint_column_usage AS ccu
    ON ccu.constraint_name = tc.constraint_name
    AND ccu.table_schema = tc.table_schema
JOIN information_schema.referential_constraints AS rc
    ON rc.constraint_name = tc.constraint_name
    AND rc.constraint_schema = tc.table_schema
WHERE tc.constraint_type = 'FOREIGN KEY'
AND tc.table_schema = 'public'
ORDER BY tc.table_name, tc.constraint_name;

-- 檢查 Users 表結構
SELECT
    'Users Table Check' as check_type,
    COUNT(*) as column_count,
    CASE
        WHEN COUNT(*) = 14 THEN '✅ PASS'
        ELSE '❌ FAIL'
    END as status
FROM information_schema.columns
WHERE table_schema = 'public'
AND table_name = 'users';

-- 檢查 Products 表結構
SELECT
    'Products Table Check' as check_type,
    COUNT(*) as column_count,
    CASE
        WHEN COUNT(*) = 12 THEN '✅ PASS'
        ELSE '❌ FAIL'
    END as status
FROM information_schema.columns
WHERE table_schema = 'public'
AND table_name = 'products';

-- 檢查 Orders 表結構
SELECT
    'Orders Table Check' as check_type,
    COUNT(*) as column_count,
    CASE
        WHEN COUNT(*) = 14 THEN '✅ PASS'
        ELSE '❌ FAIL'
    END as status
FROM information_schema.columns
WHERE table_schema = 'public'
AND table_name = 'orders';

-- 檢查 Payments 表結構
SELECT
    'Payments Table Check' as check_type,
    COUNT(*) as column_count,
    CASE
        WHEN COUNT(*) = 11 THEN '✅ PASS'
        ELSE '❌ FAIL'
    END as status
FROM information_schema.columns
WHERE table_schema = 'public'
AND table_name = 'payments';

-- 總結報告
SELECT
    '===========================================' as separator
UNION ALL
SELECT
    '資料庫 Schema 驗證完成'
UNION ALL
SELECT
    '===========================================' as separator;
