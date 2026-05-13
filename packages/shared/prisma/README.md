# Prisma Database Schema

安全代購網站平台的資料庫 Schema 定義和遷移管理。

## 目錄結構

```
prisma/
├── schema.prisma           # Prisma Schema 定義
├── migrations/             # 資料庫遷移檔案
│   ├── migration_lock.toml # 遷移鎖定檔案
│   └── 20250111000000_init/
│       └── migration.sql   # 初始遷移 SQL
├── seed.ts                 # 測試資料種子腳本
└── README.md               # 本文件
```

## 前置需求

1. **PostgreSQL 15+** 已安裝並運行
2. **Node.js 20+** 已安裝
3. **pnpm** 套件管理器已安裝

## 環境設定

### 1. 設定資料庫連線

複製 `.env.example` 為 `.env` 並設定資料庫連線字串：

```bash
cp .env.example .env
```

編輯 `.env` 檔案：

```env
DATABASE_URL="postgresql://USER:PASSWORD@HOST:PORT/DATABASE?schema=public"
```

範例（本地開發）：

```env
DATABASE_URL="postgresql://postgres:postgres@localhost:5432/secure_shopping_dev?schema=public"
```

### 2. 安裝依賴

```bash
# 在專案根目錄
pnpm install

# 或在 packages/shared 目錄
cd packages/shared
pnpm install
```

## 資料庫遷移

### 方法一：使用 Prisma CLI（推薦）

#### 1. 執行遷移

```bash
# 在 packages/shared 目錄
pnpm prisma:migrate:dev

# 或使用完整命令
npx prisma migrate dev
```

這個命令會：
- 執行所有待處理的遷移
- 生成 Prisma Client
- 更新資料庫 Schema

#### 2. 驗證遷移

```bash
# 檢查遷移狀態
npx prisma migrate status

# 查看資料庫 Schema
npx prisma studio
```

### 方法二：手動執行 SQL（PowerShell 執行策略受限時）

如果遇到 PowerShell 執行策略問題，可以手動執行 SQL：

#### 1. 連接到 PostgreSQL

```bash
# 使用 psql 連接
psql -U postgres -d secure_shopping_dev

# 或使用 pgAdmin 等 GUI 工具
```

#### 2. 執行遷移 SQL

```sql
-- 執行 migrations/20250111000000_init/migration.sql 中的所有 SQL 語句
\i packages/shared/prisma/migrations/20250111000000_init/migration.sql
```

#### 3. 生成 Prisma Client

```bash
# 在 packages/shared 目錄
node node_modules/prisma/build/index.js generate

# 或使用 npm script
pnpm prisma:generate
```

### 方法三：使用 Docker（推薦用於開發環境）

```bash
# 啟動 PostgreSQL 容器
docker-compose up -d postgres

# 執行遷移
docker-compose exec postgres psql -U postgres -d secure_shopping_dev -f /migrations/20250111000000_init/migration.sql
```

## 驗證資料庫 Schema

### 使用驗證腳本

```bash
# 連接到資料庫並執行驗證腳本
psql -U postgres -d secure_shopping_dev -f scripts/verify-database-schema.sql
```

驗證腳本會檢查：
- ✅ 所有表是否正確建立（8 個表）
- ✅ 所有 Enum 類型是否存在（8 個 Enum）
- ✅ 所有索引是否建立（20+ 個索引）
- ✅ 所有外鍵約束是否設定（9 個外鍵）
- ✅ 各表的欄位數量是否正確

### 使用 Prisma Studio

```bash
# 啟動 Prisma Studio（視覺化資料庫管理工具）
pnpm prisma:studio

# 或
npx prisma studio
```

在瀏覽器中開啟 `http://localhost:5555` 查看資料庫結構和資料。

## 測試資料種子

### 執行種子腳本

```bash
# 在 packages/shared 目錄
npx tsx prisma/seed.ts

# 或使用 ts-node
npx ts-node prisma/seed.ts
```

種子腳本會建立：
- **5 個測試使用者**：
  - `buyer1@example.com` (買家)
  - `buyer2@example.com` (買家)
  - `seller1@example.com` (賣家)
  - `seller2@example.com` (賣家)
  - `admin@example.com` (管理員)
- **2 個行程檔期**：日本東京、韓國首爾
- **6 個測試商品**：美妝、3C、服飾、食品等
- **2 個測試訂單**：一個待付款、一個已付款

所有測試帳號密碼：`SecurePass123!`

### 清除測試資料

```bash
# 重置資料庫（會刪除所有資料）
npx prisma migrate reset

# 這個命令會：
# 1. 刪除資料庫
# 2. 重新建立資料庫
# 3. 執行所有遷移
# 4. 執行種子腳本（如果配置了）
```

## 資料庫 Schema 概覽

### 核心表

1. **users** - 使用者資料
   - 支援買家、賣家、管理員三種角色
   - 包含電子郵件驗證和密碼重設功能
   - 帳戶鎖定機制

2. **campaigns** - 行程檔期
   - 代購者的出國行程
   - 關聯商品和訂單

3. **products** - 商品資料
   - 商品資訊、價格、庫存
   - 支援多圖片（JSONB）
   - 可綁定特定行程檔期

4. **orders** - 訂單資料
   - 訂單狀態追蹤
   - 計算總金額（商品 + 代購費 + 運費）
   - 收貨地址（JSONB）

5. **order_items** - 訂單項目
   - 訂單中的商品明細

6. **payments** - 付款記錄
   - 支援 6 種付款方式
   - 資金託管狀態追蹤
   - 閘道回應記錄（JSONB）

7. **refunds** - 退款記錄
   - 退款申請和處理
   - 關聯付款記錄

### 關鍵索引

- **users**: email, role
- **products**: seller_id, category, status, price
- **orders**: buyer_id, status, order_number, created_at
- **payments**: order_id, status, gateway_transaction_id

### 外鍵關係

```
users (1) ─── (N) campaigns
users (1) ─── (N) products
users (1) ─── (N) orders

campaigns (1) ─── (N) products
campaigns (1) ─── (N) orders

products (1) ─── (N) order_items
orders (1) ─── (N) order_items
orders (1) ─── (N) payments

payments (1) ─── (N) refunds
```

## 常見問題

### Q1: PowerShell 執行策略錯誤

**錯誤訊息**：
```
因為這個系統上已停用指令碼執行，所以無法載入 npx.ps1 檔案
```

**解決方案**：

選項 1：臨時允許執行（推薦）
```powershell
Set-ExecutionPolicy -ExecutionPolicy RemoteSigned -Scope Process
```

選項 2：使用 CMD 而非 PowerShell
```cmd
cmd /c "npx prisma migrate dev"
```

選項 3：手動執行 SQL（見上方「方法二」）

### Q2: 資料庫連線失敗

**錯誤訊息**：
```
Can't reach database server at localhost:5432
```

**檢查清單**：
1. PostgreSQL 服務是否運行？
   ```bash
   # Windows
   Get-Service postgresql*

   # Linux/Mac
   sudo systemctl status postgresql
   ```

2. 連線字串是否正確？
   - 檢查 `.env` 中的 `DATABASE_URL`
   - 確認使用者名稱、密碼、主機、端口、資料庫名稱

3. 資料庫是否存在？
   ```sql
   -- 連接到 PostgreSQL
   psql -U postgres

   -- 列出所有資料庫
   \l

   -- 建立資料庫（如果不存在）
   CREATE DATABASE secure_shopping_dev;
   ```

### Q3: 遷移衝突

**錯誤訊息**：
```
Migration ... failed to apply
```

**解決方案**：

選項 1：重置資料庫（開發環境）
```bash
npx prisma migrate reset
```

選項 2：手動解決衝突
```bash
# 查看遷移狀態
npx prisma migrate status

# 標記遷移為已應用（如果已手動執行）
npx prisma migrate resolve --applied "20250111000000_init"
```

### Q4: Prisma Client 未生成

**錯誤訊息**：
```
Cannot find module '@prisma/client'
```

**解決方案**：
```bash
# 生成 Prisma Client
npx prisma generate

# 或使用 npm script
pnpm prisma:generate
```

## 開發工作流程

### 1. 修改 Schema

編輯 `schema.prisma` 檔案：

```prisma
model NewTable {
  id        String   @id @default(dbgenerated("gen_random_uuid()")) @db.Uuid
  name      String
  createdAt DateTime @default(now()) @map("created_at")

  @@map("new_table")
}
```

### 2. 建立遷移

```bash
npx prisma migrate dev --name add_new_table
```

這會：
- 生成新的遷移 SQL 檔案
- 執行遷移
- 更新 Prisma Client

### 3. 驗證變更

```bash
# 檢查遷移狀態
npx prisma migrate status

# 查看資料庫
npx prisma studio
```

### 4. 提交變更

```bash
git add prisma/
git commit -m "feat: add new_table to schema"
```

## 生產環境部署

### 1. 執行遷移

```bash
# 使用 migrate deploy（不會提示確認）
npx prisma migrate deploy
```

### 2. 生成 Prisma Client

```bash
npx prisma generate
```

### 3. 驗證部署

```bash
# 檢查遷移狀態
npx prisma migrate status
```

## 效能優化建議

### 1. 索引優化

- 為常用查詢欄位建立索引
- 使用複合索引優化多欄位查詢
- 定期分析慢查詢並優化

### 2. 連線池設定

在 `schema.prisma` 中配置：

```prisma
datasource db {
  provider = "postgresql"
  url      = env("DATABASE_URL")

  // 連線池設定
  connection_limit = 10
  pool_timeout     = 20
}
```

### 3. 查詢優化

- 使用 `select` 只查詢需要的欄位
- 使用 `include` 而非多次查詢
- 避免 N+1 查詢問題

## 參考資源

- [Prisma 官方文件](https://www.prisma.io/docs)
- [PostgreSQL 官方文件](https://www.postgresql.org/docs/)
- [專案設計文件](../../../.kiro/specs/secure-shopping-agent-platform/design.md)
- [專案需求文件](../../../.kiro/specs/secure-shopping-agent-platform/requirements.md)

## 支援

如有問題，請聯繫開發團隊或查看專案文件。
