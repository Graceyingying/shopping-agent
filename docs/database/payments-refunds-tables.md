# Payments 和 Refunds 資料表文件

## 概述

本文件記錄任務 2.1.5「建立 Payments 和 Refunds 表」的實作細節。這兩個表是付款系統的核心資料結構，用於管理付款交易和退款處理。

## 實作日期

2025年

## 相關需求

- **需求 10**：付款系統整合
- **需求 11**：付款資料解析與驗證
- **需求 12**：退款處理

## Payments 表

### 表結構

```sql
CREATE TABLE payments (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    order_id UUID NOT NULL REFERENCES orders(id),
    amount DECIMAL(10, 2) NOT NULL CHECK (amount >= 0),
    currency VARCHAR(3) NOT NULL DEFAULT 'TWD',
    payment_method VARCHAR(50) NOT NULL
        CHECK (payment_method IN ('stripe', 'paypal', 'ecpay', 'newebpay', 'linepay', 'applepay')),
    status VARCHAR(50) NOT NULL DEFAULT 'pending'
        CHECK (status IN ('pending', 'completed', 'failed', 'refunded')),
    gateway_transaction_id VARCHAR(255),
    gateway_response JSONB,
    escrow_status VARCHAR(50) DEFAULT 'held'
        CHECK (escrow_status IN ('held', 'released', 'refunded')),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    completed_at TIMESTAMP,
    refunded_at TIMESTAMP
);
```

### 欄位說明

| 欄位名稱 | 資料類型 | 約束 | 說明 |
|---------|---------|------|------|
| `id` | UUID | PRIMARY KEY | 付款記錄唯一識別碼 |
| `order_id` | UUID | NOT NULL, FOREIGN KEY | 關聯的訂單 ID |
| `amount` | DECIMAL(10, 2) | NOT NULL, CHECK (>= 0) | 付款金額 |
| `currency` | VARCHAR(3) | NOT NULL, DEFAULT 'TWD' | 貨幣代碼（ISO 4217） |
| `payment_method` | VARCHAR(50) | NOT NULL, CHECK | 付款方式（stripe, paypal, ecpay, newebpay, linepay, applepay） |
| `status` | VARCHAR(50) | NOT NULL, CHECK | 付款狀態（pending, completed, failed, refunded） |
| `gateway_transaction_id` | VARCHAR(255) | NULLABLE | 付款閘道交易 ID |
| `gateway_response` | JSONB | NULLABLE | 付款閘道回應資料（完整 JSON） |
| `escrow_status` | VARCHAR(50) | DEFAULT 'held', CHECK | 託管狀態（held, released, refunded） |
| `created_at` | TIMESTAMP | DEFAULT CURRENT_TIMESTAMP | 建立時間 |
| `updated_at` | TIMESTAMP | DEFAULT CURRENT_TIMESTAMP | 更新時間 |
| `completed_at` | TIMESTAMP | NULLABLE | 付款完成時間 |
| `refunded_at` | TIMESTAMP | NULLABLE | 退款時間 |

### 索引

```sql
CREATE INDEX idx_payments_order ON payments(order_id);
CREATE INDEX idx_payments_status ON payments(status);
CREATE INDEX idx_payments_escrow_status ON payments(escrow_status);
CREATE INDEX idx_payments_gateway_transaction ON payments(gateway_transaction_id);
CREATE INDEX idx_payments_created_at ON payments(created_at DESC);
```

| 索引名稱 | 欄位 | 用途 |
|---------|------|------|
| `idx_payments_order` | `order_id` | 快速查詢訂單的付款記錄 |
| `idx_payments_status` | `status` | 按付款狀態篩選 |
| `idx_payments_escrow_status` | `escrow_status` | 查詢託管狀態 |
| `idx_payments_gateway_transaction` | `gateway_transaction_id` | 通過閘道交易 ID 查詢 |
| `idx_payments_created_at` | `created_at DESC` | 按時間排序查詢 |

### 觸發器

```sql
CREATE TRIGGER update_payments_updated_at
    BEFORE UPDATE ON payments
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at_column();
```

自動更新 `updated_at` 欄位。

### 付款狀態流轉

```
pending → completed (付款成功)
pending → failed (付款失敗)
completed → refunded (退款)
```

### 託管狀態流轉

```
held → released (釋放給賣家)
held → refunded (退款給買家)
```

## Refunds 表

### 表結構

```sql
CREATE TABLE refunds (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    payment_id UUID NOT NULL REFERENCES payments(id),
    amount DECIMAL(10, 2) NOT NULL CHECK (amount >= 0),
    reason TEXT NOT NULL,
    status VARCHAR(50) NOT NULL DEFAULT 'pending'
        CHECK (status IN ('pending', 'completed', 'failed')),
    gateway_refund_id VARCHAR(255),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    completed_at TIMESTAMP
);
```

### 欄位說明

| 欄位名稱 | 資料類型 | 約束 | 說明 |
|---------|---------|------|------|
| `id` | UUID | PRIMARY KEY | 退款記錄唯一識別碼 |
| `payment_id` | UUID | NOT NULL, FOREIGN KEY | 關聯的付款記錄 ID |
| `amount` | DECIMAL(10, 2) | NOT NULL, CHECK (>= 0) | 退款金額 |
| `reason` | TEXT | NOT NULL | 退款原因 |
| `status` | VARCHAR(50) | NOT NULL, CHECK | 退款狀態（pending, completed, failed） |
| `gateway_refund_id` | VARCHAR(255) | NULLABLE | 付款閘道退款 ID |
| `created_at` | TIMESTAMP | DEFAULT CURRENT_TIMESTAMP | 建立時間 |
| `updated_at` | TIMESTAMP | DEFAULT CURRENT_TIMESTAMP | 更新時間 |
| `completed_at` | TIMESTAMP | NULLABLE | 退款完成時間 |

### 索引

```sql
CREATE INDEX idx_refunds_payment ON refunds(payment_id);
CREATE INDEX idx_refunds_status ON refunds(status);
CREATE INDEX idx_refunds_created_at ON refunds(created_at DESC);
```

| 索引名稱 | 欄位 | 用途 |
|---------|------|------|
| `idx_refunds_payment` | `payment_id` | 快速查詢付款的退款記錄 |
| `idx_refunds_status` | `status` | 按退款狀態篩選 |
| `idx_refunds_created_at` | `created_at DESC` | 按時間排序查詢 |

### 觸發器

```sql
CREATE TRIGGER update_refunds_updated_at
    BEFORE UPDATE ON refunds
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at_column();
```

自動更新 `updated_at` 欄位。

### 退款狀態流轉

```
pending → completed (退款成功)
pending → failed (退款失敗)
```

## 表關聯

```
Orders (1) ──→ (N) Payments
Payments (1) ──→ (N) Refunds
```

- 一個訂單可以有多筆付款記錄（例如：部分付款、重試付款）
- 一筆付款可以有多筆退款記錄（例如：部分退款）

## 資料完整性約束

### Payments 表約束

1. **金額約束**：`amount >= 0`
2. **付款方式約束**：只允許 6 種付款方式
3. **狀態約束**：只允許 4 種付款狀態
4. **託管狀態約束**：只允許 3 種託管狀態
5. **外鍵約束**：`order_id` 必須存在於 `orders` 表中

### Refunds 表約束

1. **金額約束**：`amount >= 0`
2. **狀態約束**：只允許 3 種退款狀態
3. **外鍵約束**：`payment_id` 必須存在於 `payments` 表中
4. **原因約束**：`reason` 不能為空

## 支援的付款閘道

| 付款方式 | 代碼 | 說明 |
|---------|------|------|
| Stripe | `stripe` | 國際信用卡付款 |
| PayPal | `paypal` | PayPal 帳戶付款 |
| ECPay 綠界 | `ecpay` | 台灣本地付款（信用卡、ATM、超商） |
| NewebPay 藍新 | `newebpay` | 台灣本地付款 |
| LINE Pay | `linepay` | LINE Pay 行動支付 |
| Apple Pay | `applepay` | Apple Pay 行動支付 |

## 使用範例

### 建立付款記錄

```sql
INSERT INTO payments (
    order_id,
    amount,
    currency,
    payment_method,
    status
) VALUES (
    '550e8400-e29b-41d4-a716-446655440000',
    1500.00,
    'TWD',
    'stripe',
    'pending'
);
```

### 更新付款狀態為完成

```sql
UPDATE payments
SET
    status = 'completed',
    completed_at = CURRENT_TIMESTAMP,
    gateway_transaction_id = 'ch_1234567890',
    gateway_response = '{"id": "ch_1234567890", "status": "succeeded"}'::jsonb
WHERE id = '660e8400-e29b-41d4-a716-446655440000';
```

### 建立退款記錄

```sql
INSERT INTO refunds (
    payment_id,
    amount,
    reason,
    status
) VALUES (
    '660e8400-e29b-41d4-a716-446655440000',
    500.00,
    '商品缺貨',
    'pending'
);
```

### 查詢訂單的所有付款記錄

```sql
SELECT
    p.*,
    o.order_number,
    o.total_amount
FROM payments p
JOIN orders o ON p.order_id = o.id
WHERE o.id = '550e8400-e29b-41d4-a716-446655440000'
ORDER BY p.created_at DESC;
```

### 查詢付款的所有退款記錄

```sql
SELECT
    r.*,
    p.amount as payment_amount,
    p.payment_method
FROM refunds r
JOIN payments p ON r.payment_id = p.id
WHERE p.id = '660e8400-e29b-41d4-a716-446655440000'
ORDER BY r.created_at DESC;
```

## 驗證方法

執行驗證腳本以確認表結構正確：

```bash
# 使用 Docker 執行驗證
docker exec -i shopping-platform-db psql -U postgres -d shopping_platform < scripts/verify-payments-refunds-tables.sql

# 或直接連接資料庫執行
psql -U postgres -d shopping_platform -f scripts/verify-payments-refunds-tables.sql
```

驗證腳本會檢查：
- ✓ 表是否存在
- ✓ 所有必要欄位是否存在
- ✓ 所有約束是否正確
- ✓ 所有索引是否建立
- ✓ 外鍵關聯是否正確
- ✓ 觸發器是否運作

## 效能考量

### 索引策略

1. **order_id 索引**：最常用的查詢條件，支援快速查找訂單的付款記錄
2. **status 索引**：支援按狀態篩選（如查詢所有待處理的付款）
3. **escrow_status 索引**：支援託管狀態查詢
4. **gateway_transaction_id 索引**：支援通過閘道交易 ID 反查
5. **created_at 索引**：支援時間範圍查詢和排序

### 查詢優化建議

1. 使用索引欄位作為查詢條件
2. 避免在 JSONB 欄位上進行全表掃描
3. 對於大量資料，使用分頁查詢
4. 定期分析和優化慢查詢

## 安全考量

### 資料保護

1. **不儲存敏感資料**：不儲存完整信用卡號或 CVV
2. **加密傳輸**：所有付款資料通過 HTTPS 傳輸
3. **閘道回應**：完整的閘道回應儲存在 JSONB 欄位中，便於稽核和問題排查
4. **稽核日誌**：所有付款和退款操作都會記錄到稽核日誌

### 存取控制

1. 只有授權的服務可以寫入付款資料
2. 買家只能查看自己的付款記錄
3. 賣家可以查看與其商品相關的付款記錄
4. 管理員可以查看所有付款記錄

## 維護建議

### 定期維護

1. **清理過期資料**：定期歸檔超過 2 年的付款記錄
2. **索引維護**：定期執行 `REINDEX` 和 `VACUUM`
3. **效能監控**：監控慢查詢並優化
4. **備份**：每日備份付款資料

### 監控指標

1. 付款成功率
2. 平均付款處理時間
3. 退款率
4. 託管資金總額

## 相關文件

- [訂單表文件](./orders-tables.md)
- [商品表文件](./products-table.md)
- [資料庫初始化腳本](../../scripts/init-db.sql)
- [驗證腳本](../../scripts/verify-payments-refunds-tables.sql)

## 變更歷史

| 日期 | 版本 | 變更內容 | 作者 |
|------|------|---------|------|
| 2025 | 1.0 | 初始版本 - 建立 Payments 和 Refunds 表 | Kiro |

---

**任務狀態**：✓ 已完成
**驗收標準**：✓ 全部通過
**相關需求**：需求 10、11、12
