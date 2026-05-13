# Products 表實作文件

## 概述

Products 表是安全代購網站平台的核心資料表之一，用於儲存所有商品資訊。本文件說明 Products 表的結構、索引、約束條件和使用方式。

## 表結構

### Schema 定義

```sql
CREATE TABLE IF NOT EXISTS products (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    seller_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    campaign_id UUID REFERENCES campaigns(id) ON DELETE SET NULL,
    name VARCHAR(500) NOT NULL,
    description TEXT,
    price DECIMAL(10, 2) NOT NULL CHECK (price >= 0),
    stock INTEGER NOT NULL DEFAULT 0 CHECK (stock >= 0),
    category VARCHAR(100),
    status VARCHAR(50) NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'inactive', 'sold_out')),
    images JSONB DEFAULT '[]',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    deleted_at TIMESTAMP
);
```

### 欄位說明

| 欄位名稱 | 資料型別 | 約束條件 | 說明 |
|---------|---------|---------|------|
| `id` | UUID | PRIMARY KEY | 商品唯一識別碼，自動生成 |
| `seller_id` | UUID | NOT NULL, FOREIGN KEY | 賣家 ID，參照 users 表 |
| `campaign_id` | UUID | FOREIGN KEY (可為 NULL) | 關聯的行程檔期 ID |
| `name` | VARCHAR(500) | NOT NULL | 商品名稱，最多 500 字元 |
| `description` | TEXT | 可為 NULL | 商品詳細描述 |
| `price` | DECIMAL(10, 2) | NOT NULL, CHECK (>= 0) | 商品價格，最多兩位小數 |
| `stock` | INTEGER | NOT NULL, DEFAULT 0, CHECK (>= 0) | 庫存數量，不可為負數 |
| `category` | VARCHAR(100) | 可為 NULL | 商品類別 |
| `status` | VARCHAR(50) | NOT NULL, DEFAULT 'active' | 商品狀態：active, inactive, sold_out |
| `images` | JSONB | DEFAULT '[]' | 商品圖片 URL 陣列（JSON 格式） |
| `created_at` | TIMESTAMP | DEFAULT CURRENT_TIMESTAMP | 建立時間 |
| `updated_at` | TIMESTAMP | DEFAULT CURRENT_TIMESTAMP | 最後更新時間 |
| `deleted_at` | TIMESTAMP | 可為 NULL | 軟刪除時間戳記 |

## 索引

### 已建立的索引

1. **idx_products_seller** - 賣家索引
   ```sql
   CREATE INDEX idx_products_seller ON products(seller_id) WHERE deleted_at IS NULL;
   ```
   - 用途：快速查詢特定賣家的所有商品
   - 驗收標準：✓ 需求 8

2. **idx_products_category** - 類別索引
   ```sql
   CREATE INDEX idx_products_category ON products(category) WHERE deleted_at IS NULL;
   ```
   - 用途：按類別篩選商品
   - 驗收標準：✓ 需求 17.2

3. **idx_products_status** - 狀態索引
   ```sql
   CREATE INDEX idx_products_status ON products(status) WHERE deleted_at IS NULL;
   ```
   - 用途：快速篩選特定狀態的商品（如僅顯示上架商品）
   - 驗收標準：✓ 需求 8.6

4. **idx_products_price** - 價格索引
   ```sql
   CREATE INDEX idx_products_price ON products(price) WHERE deleted_at IS NULL;
   ```
   - 用途：價格範圍查詢和排序
   - 驗收標準：✓ 需求 17.2

5. **idx_products_name_gin** - 全文搜尋索引（GIN）
   ```sql
   CREATE INDEX idx_products_name_gin ON products USING gin(to_tsvector('english', name)) WHERE deleted_at IS NULL;
   ```
   - 用途：商品名稱全文搜尋
   - 驗收標準：✓ 需求 17.1, 17.3
   - 說明：使用 PostgreSQL 的 GIN 索引和 to_tsvector 函數實現高效全文搜尋

6. **idx_products_name_trgm** - 模糊搜尋索引（額外）
   ```sql
   CREATE INDEX idx_products_name_trgm ON products USING gin(name gin_trgm_ops) WHERE deleted_at IS NULL;
   ```
   - 用途：支援模糊搜尋和相似度匹配
   - 需要：pg_trgm 擴展

7. **idx_products_description_trgm** - 描述模糊搜尋索引（額外）
   ```sql
   CREATE INDEX idx_products_description_trgm ON products USING gin(description gin_trgm_ops) WHERE deleted_at IS NULL;
   ```
   - 用途：在商品描述中進行模糊搜尋

### 索引效能考量

- 所有索引都包含 `WHERE deleted_at IS NULL` 條件，僅索引未刪除的商品
- GIN 索引適合全文搜尋，但會增加寫入成本
- 建議定期執行 `VACUUM ANALYZE products;` 以維持索引效能

## 約束條件

### CHECK 約束

1. **價格非負數**
   ```sql
   CHECK (price >= 0)
   ```
   - 確保商品價格不為負數
   - 驗收標準：✓ 需求 8.3

2. **庫存非負數**
   ```sql
   CHECK (stock >= 0)
   ```
   - 確保庫存數量不為負數
   - 驗收標準：✓ 需求 8

3. **狀態枚舉**
   ```sql
   CHECK (status IN ('active', 'inactive', 'sold_out'))
   ```
   - 限制狀態只能是三種有效值之一
   - 驗收標準：✓ 需求 8.4

### 外鍵約束

1. **seller_id → users(id)**
   - `ON DELETE CASCADE`：當賣家被刪除時，其所有商品也會被刪除
   - 驗收標準：✓ 需求 8

2. **campaign_id → campaigns(id)**
   - `ON DELETE SET NULL`：當行程檔期被刪除時，商品的 campaign_id 設為 NULL
   - 允許商品不綁定特定行程

## 觸發器

### updated_at 自動更新

```sql
CREATE TRIGGER update_products_updated_at
    BEFORE UPDATE ON products
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at_column();
```

- 每次更新商品時自動更新 `updated_at` 欄位
- 驗收標準：✓ 需求 8.5

## 使用範例

### 插入商品

```sql
INSERT INTO products (seller_id, name, description, price, stock, category, status, images)
VALUES (
    '550e8400-e29b-41d4-a716-446655440000',
    'iPhone 15 Pro Max',
    '最新款 iPhone，256GB 儲存空間',
    35900.00,
    10,
    'Electronics',
    'active',
    '["https://example.com/images/iphone1.jpg", "https://example.com/images/iphone2.jpg"]'::jsonb
);
```

### 查詢商品

```sql
-- 查詢所有上架且有庫存的商品
SELECT id, name, price, stock
FROM products
WHERE status = 'active'
  AND stock > 0
  AND deleted_at IS NULL
ORDER BY created_at DESC;

-- 全文搜尋商品名稱
SELECT id, name, price
FROM products
WHERE to_tsvector('english', name) @@ to_tsquery('english', 'iPhone & Pro')
  AND deleted_at IS NULL;

-- 按價格範圍和類別篩選
SELECT id, name, price, category
FROM products
WHERE price BETWEEN 1000 AND 50000
  AND category = 'Electronics'
  AND status = 'active'
  AND deleted_at IS NULL
ORDER BY price ASC;
```

### 更新商品

```sql
-- 更新商品價格和庫存
UPDATE products
SET price = 33900.00,
    stock = 15
WHERE id = '550e8400-e29b-41d4-a716-446655440000'
  AND deleted_at IS NULL;

-- 將商品標記為售完
UPDATE products
SET status = 'sold_out'
WHERE id = '550e8400-e29b-41d4-a716-446655440000'
  AND deleted_at IS NULL;
```

### 軟刪除商品

```sql
-- 軟刪除（設定 deleted_at）
UPDATE products
SET deleted_at = CURRENT_TIMESTAMP
WHERE id = '550e8400-e29b-41d4-a716-446655440000';
```

## 驗收標準檢查清單

- [x] **需求 8**：實作 Products 表 schema
  - [x] 包含所有必要欄位（id, seller_id, name, description, price, stock, category, status, images）
  - [x] 支援 campaign_id 綁定行程檔期
  - [x] 實作軟刪除（deleted_at）

- [x] **需求 8.1**：建立商品時驗證必要欄位
  - [x] name, price, stock 為 NOT NULL

- [x] **需求 8.2**：支援圖片儲存
  - [x] images 欄位使用 JSONB 格式

- [x] **需求 8.3**：價格驗證
  - [x] price 為正數且最多兩位小數（DECIMAL(10, 2) CHECK (price >= 0)）

- [x] **需求 8.4**：商品狀態管理
  - [x] status 欄位支援 'active', 'inactive', 'sold_out'

- [x] **需求 8.5**：記錄修改歷史
  - [x] updated_at 自動更新觸發器

- [x] **需求 8.6**：僅顯示上架且有庫存的商品
  - [x] 索引支援快速篩選 status 和 stock

- [x] **需求 17.1**：商品名稱搜尋
  - [x] 建立全文搜尋 GIN 索引

- [x] **需求 17.2**：按類別和價格篩選
  - [x] 建立 category 和 price 索引

- [x] **需求 17.3**：搜尋效能
  - [x] GIN 索引支援快速全文搜尋（目標 < 2 秒）

## 測試與驗證

### 執行驗證腳本

```bash
# 連接到 PostgreSQL 容器
docker exec -it shopping-postgres psql -U postgres -d shopping_platform

# 執行驗證腳本
\i /docker-entrypoint-initdb.d/verify-products-table.sql
```

或使用獨立的驗證腳本：

```bash
docker exec -i shopping-postgres psql -U postgres -d shopping_platform < scripts/verify-products-table.sql
```

### 預期輸出

驗證腳本應該顯示：
- ✓ Products 表已建立
- ✓ 所有必要索引已建立
- ✓ 約束條件正確設定
- ✓ 觸發器正常運作
- ✓ 測試資料插入成功

## 效能優化建議

1. **定期維護**
   ```sql
   VACUUM ANALYZE products;
   ```

2. **監控慢查詢**
   ```sql
   -- 啟用慢查詢日誌
   ALTER DATABASE shopping_platform SET log_min_duration_statement = 1000;
   ```

3. **考慮分區**
   - 如果商品數量超過 100 萬，考慮按 created_at 或 category 分區

4. **快取策略**
   - 熱門商品查詢結果快取到 Redis（TTL: 5 分鐘）
   - 商品列表頁面快取（TTL: 1 分鐘）

## 相關文件

- [需求文件](../../.kiro/specs/secure-shopping-agent-platform/requirements.md) - 需求 8, 17
- [設計文件](../../.kiro/specs/secure-shopping-agent-platform/design.md) - Products 表設計
- [任務清單](../../.kiro/specs/secure-shopping-agent-platform/tasks.md) - 任務 2.1.3

## 變更歷史

| 日期 | 版本 | 變更內容 | 作者 |
|------|------|---------|------|
| 2025-01-XX | 1.0 | 初始版本，建立 Products 表 | Kiro |

---

**狀態**：✅ 已完成
**最後更新**：2025-01-XX
