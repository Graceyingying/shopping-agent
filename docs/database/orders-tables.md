# Orders 和 Order_Items 表設計文件

## 概述

本文件記錄 Orders（訂單）和 Order_Items（訂單項目）表的設計與實作細節，對應任務 2.1.4。

## 實作位置

- **主要實作**: `scripts/init-db.sql`
- **驗證腳本**: `scripts/verify-orders-tables.sql`

## Orders 表

### 表結構

```sql
CREATE TABLE IF NOT EXISTS orders (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    order_number VARCHAR(50) UNIQUE NOT NULL,
    buyer_id UUID NOT NULL REFERENCES users(id),
    campaign_id UUID REFERENCES campaigns(id) ON DELETE SET NULL,
    items_amount DECIMAL(10, 2) NOT NULL DEFAULT 0,
    agent_fee DECIMAL(10, 2) NOT NULL DEFAULT 0,
    domestic_shipping_fee DECIMAL(10, 2) NOT NULL DEFAULT 0,
    total_amount DECIMAL(10, 2) GENERATED ALWAYS AS (items_amount + agent_fee + domestic_shipping_fee) STORED,
    status VARCHAR(50) NOT NULL DEFAULT 'pending_payment'
        CHECK (status IN ('pending_payment', 'paid', 'purchasing', 'returning', 'shipped_locally', 'completed', 'cancelled', 'refunded', 'out_of_stock')),
    payment_status VARCHAR(50) NOT NULL DEFAULT 'pending'
        CHECK (payment_status IN ('pending', 'completed', 'failed', 'refunded')),
    shipping_address JSONB NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    cancelled_at TIMESTAMP,
    completed_at TIMESTAMP
);
```

### 欄位說明

| 欄位名稱 | 資料類型 | 約束 | 說明 |
|---------|---------|------|------|
| `id` | UUID | PRIMARY KEY | 訂單唯一識別碼 |
| `order_number` | VARCHAR(50) | UNIQUE NOT NULL | 訂單編號（使用者可見） |
| `buyer_id` | UUID | NOT NULL, FK → users(id) | 買家 ID |
| `campaign_id` | UUID | FK → campaigns(id) | 關聯的行程檔期 ID（可選） |
| `items_amount` | DECIMAL(10, 2) | NOT NULL, DEFAULT 0 | 商品總金額 |
| `agent_fee` | DECIMAL(10, 2) | NOT NULL, DEFAULT 0 | 代購服務費 |
| `domestic_shipping_fee` | DECIMAL(10, 2) | NOT NULL, DEFAULT 0 | 國內運費 |
| `total_amount` | DECIMAL(10, 2) | GENERATED ALWAYS AS (計算欄位) STORED | 訂單總金額（自動計算） |
| `status` | VARCHAR(50) | NOT NULL, CHECK 約束 | 訂單狀態 |
| `payment_status` | VARCHAR(50) | NOT NULL, CHECK 約束 | 付款狀態 |
| `shipping_address` | JSONB | NOT NULL | 收貨地址（JSON 格式） |
| `created_at` | TIMESTAMP | DEFAULT CURRENT_TIMESTAMP | 建立時間 |
| `updated_at` | TIMESTAMP | DEFAULT CURRENT_TIMESTAMP | 更新時間 |
| `cancelled_at` | TIMESTAMP | NULL | 取消時間 |
| `completed_at` | TIMESTAMP | NULL | 完成時間 |

### 訂單狀態 (status)

訂單狀態遵循以下狀態機：

```
pending_payment → paid → purchasing → returning → shipped_locally → completed
                   ↓         ↓            ↓
                cancelled  refunded   out_of_stock
```

有效狀態值：
- `pending_payment`: 待付款
- `paid`: 已付款
- `purchasing`: 國外採購中
- `returning`: 搭機帶回中
- `shipped_locally`: 已國內出貨
- `completed`: 已完成
- `cancelled`: 已取消
- `refunded`: 已退款
- `out_of_stock`: 缺貨取消

### 付款狀態 (payment_status)

有效狀態值：
- `pending`: 待付款
- `completed`: 付款完成
- `failed`: 付款失敗
- `refunded`: 已退款

### 收貨地址格式 (shipping_address)

JSONB 格式範例：

```json
{
  "recipientName": "王小明",
  "phone": "0912345678",
  "address": "台北市信義區信義路五段7號",
  "city": "台北市",
  "postalCode": "11049"
}
```

### 計算欄位 (total_amount)

`total_amount` 是一個 **GENERATED ALWAYS AS** 計算欄位，自動計算訂單總金額：

```sql
total_amount = items_amount + agent_fee + domestic_shipping_fee
```

**特性**：
- 自動計算，無法手動設定
- 儲存在資料庫中（STORED），查詢效能高
- 確保金額計算的一致性

### 索引

```sql
CREATE INDEX IF NOT EXISTS idx_orders_buyer ON orders(buyer_id);
CREATE INDEX IF NOT EXISTS idx_orders_campaign ON orders(campaign_id);
CREATE INDEX IF NOT EXISTS idx_orders_status ON orders(status);
CREATE INDEX IF NOT EXISTS idx_orders_payment_status ON orders(payment_status);
CREATE INDEX IF NOT EXISTS idx_orders_order_number ON orders(order_number);
CREATE INDEX IF NOT EXISTS idx_orders_created_at ON orders(created_at DESC);
```

**索引用途**：
- `idx_orders_buyer`: 快速查詢特定買家的訂單
- `idx_orders_campaign`: 快速查詢特定行程的訂單
- `idx_orders_status`: 按訂單狀態篩選
- `idx_orders_payment_status`: 按付款狀態篩選
- `idx_orders_order_number`: 快速查詢訂單編號（唯一索引）
- `idx_orders_created_at`: 按建立時間排序（降序）

### 觸發器

```sql
DROP TRIGGER IF EXISTS update_orders_updated_at ON orders;
CREATE TRIGGER update_orders_updated_at
    BEFORE UPDATE ON orders
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at_column();
```

**功能**: 自動更新 `updated_at` 欄位為當前時間戳記

---

## Order_Items 表

### 表結構

```sql
CREATE TABLE IF NOT EXISTS order_items (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    order_id UUID NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
    product_id UUID NOT NULL REFERENCES products(id),
    product_name VARCHAR(500) NOT NULL,
    quantity INTEGER NOT NULL CHECK (quantity > 0),
    price DECIMAL(10, 2) NOT NULL CHECK (price >= 0),
    subtotal DECIMAL(10, 2) NOT NULL CHECK (subtotal >= 0),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
```

### 欄位說明

| 欄位名稱 | 資料類型 | 約束 | 說明 |
|---------|---------|------|------|
| `id` | UUID | PRIMARY KEY | 訂單項目唯一識別碼 |
| `order_id` | UUID | NOT NULL, FK → orders(id) ON DELETE CASCADE | 所屬訂單 ID |
| `product_id` | UUID | NOT NULL, FK → products(id) | 商品 ID |
| `product_name` | VARCHAR(500) | NOT NULL | 商品名稱快照（防止商品刪除後資料遺失） |
| `quantity` | INTEGER | NOT NULL, CHECK (quantity > 0) | 購買數量（必須大於 0） |
| `price` | DECIMAL(10, 2) | NOT NULL, CHECK (price >= 0) | 單價快照 |
| `subtotal` | DECIMAL(10, 2) | NOT NULL, CHECK (subtotal >= 0) | 小計（price × quantity） |
| `created_at` | TIMESTAMP | DEFAULT CURRENT_TIMESTAMP | 建立時間 |

### 設計考量

1. **資料快照**: `product_name` 和 `price` 儲存訂單建立時的商品資訊，即使商品後續被修改或刪除，訂單記錄仍保持完整

2. **級聯刪除**: `ON DELETE CASCADE` 確保訂單刪除時，相關的訂單項目也會自動刪除

3. **CHECK 約束**:
   - `quantity > 0`: 確保數量為正數
   - `price >= 0`: 確保價格非負
   - `subtotal >= 0`: 確保小計非負

### 索引

```sql
CREATE INDEX IF NOT EXISTS idx_order_items_order ON order_items(order_id);
CREATE INDEX IF NOT EXISTS idx_order_items_product ON order_items(product_id);
```

**索引用途**：
- `idx_order_items_order`: 快速查詢特定訂單的所有項目
- `idx_order_items_product`: 快速查詢特定商品的訂單記錄（用於統計分析）

---

## 關聯關係

### ER 圖

```
users (1) ──────< (N) orders
                       │
                       │ (1)
                       │
                       ├──────< (N) order_items
                       │
                       └──────< (N) payments

campaigns (1) ──────< (N) orders

products (1) ──────< (N) order_items
```

### 外鍵約束

1. **orders.buyer_id → users.id**
   - 買家必須存在於 users 表中
   - 無級聯刪除（保留訂單歷史記錄）

2. **orders.campaign_id → campaigns.id**
   - 可選關聯（NULL 表示非行程訂單）
   - `ON DELETE SET NULL`: 行程刪除時，訂單保留但 campaign_id 設為 NULL

3. **order_items.order_id → orders.id**
   - `ON DELETE CASCADE`: 訂單刪除時，訂單項目自動刪除

4. **order_items.product_id → products.id**
   - 商品必須存在於 products 表中
   - 無級聯刪除（保留訂單項目記錄）

---

## 使用範例

### 建立訂單

```sql
-- 1. 建立訂單
INSERT INTO orders (
    order_number,
    buyer_id,
    items_amount,
    agent_fee,
    domestic_shipping_fee,
    shipping_address
)
VALUES (
    'ORD-20250511-0001',
    '550e8400-e29b-41d4-a716-446655440000',
    1500.00,
    150.00,
    80.00,
    '{"recipientName": "王小明", "phone": "0912345678", "address": "台北市信義區信義路五段7號", "city": "台北市", "postalCode": "11049"}'::jsonb
)
RETURNING id;

-- 2. 新增訂單項目
INSERT INTO order_items (
    order_id,
    product_id,
    product_name,
    quantity,
    price,
    subtotal
)
VALUES
    ('訂單ID', '商品ID1', 'iPhone 15 Pro', 1, 1200.00, 1200.00),
    ('訂單ID', '商品ID2', 'AirPods Pro', 1, 300.00, 300.00);
```

### 查詢訂單詳情

```sql
SELECT
    o.id,
    o.order_number,
    o.total_amount,
    o.status,
    o.payment_status,
    o.created_at,
    json_agg(
        json_build_object(
            'product_name', oi.product_name,
            'quantity', oi.quantity,
            'price', oi.price,
            'subtotal', oi.subtotal
        )
    ) AS items
FROM orders o
LEFT JOIN order_items oi ON o.id = oi.order_id
WHERE o.id = '訂單ID'
GROUP BY o.id;
```

### 更新訂單狀態

```sql
UPDATE orders
SET
    status = 'paid',
    payment_status = 'completed',
    updated_at = CURRENT_TIMESTAMP
WHERE id = '訂單ID';
```

---

## 驗證方式

執行驗證腳本：

```bash
# 使用 Docker 執行驗證
docker exec -i shopping_platform_db psql -U postgres -d shopping_platform < scripts/verify-orders-tables.sql

# 或直接連線到資料庫
psql -h localhost -U postgres -d shopping_platform -f scripts/verify-orders-tables.sql
```

驗證項目：
- ✓ Orders 表結構正確
- ✓ Order_Items 表結構正確
- ✓ 所有索引已建立
- ✓ total_amount 計算欄位正常運作
- ✓ 外鍵約束正確設定
- ✓ CHECK 約束正確設定
- ✓ 觸發器正常運作

---

## 相關需求

本實作滿足以下需求：

- **需求 9**: 訂單管理
  - 需求 9.1: 庫存驗證
  - 需求 9.2: 訂單建立
  - 需求 9.3: 訂單編號生成
  - 需求 9.4: 訂單狀態管理
  - 需求 9.5: 付款成功後狀態更新
  - 需求 9.6: 訂單狀態更新
  - 需求 9.7: 訂單查詢
  - 需求 9.8: 訂單自動取消

---

## 效能考量

1. **索引優化**: 為常用查詢欄位建立索引，提升查詢效能
2. **計算欄位**: total_amount 使用 STORED 計算欄位，避免每次查詢時重新計算
3. **JSONB 格式**: shipping_address 使用 JSONB 格式，支援靈活的地址結構和高效查詢
4. **級聯刪除**: order_items 使用 ON DELETE CASCADE，簡化資料維護

---

## 安全考量

1. **CHECK 約束**: 確保資料完整性（數量 > 0，金額 >= 0）
2. **外鍵約束**: 確保參照完整性
3. **狀態驗證**: 使用 CHECK 約束限制有效的訂單狀態
4. **資料快照**: 訂單項目儲存商品資訊快照，防止資料遺失

---

**文件版本**: 1.0
**建立日期**: 2025-05-11
**對應任務**: 2.1.4 建立 Orders 和 Order_Items 表
**狀態**: 已完成
