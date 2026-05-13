# 資料庫遷移指南

本指南提供完整的資料庫遷移步驟，包含多種執行方式以應對不同的環境和限制。

## 📋 目錄

- [前置需求](#前置需求)
- [快速開始](#快速開始)
- [執行方式](#執行方式)
  - [方式 1: 使用輔助腳本（推薦）](#方式-1-使用輔助腳本推薦)
  - [方式 2: 使用 Prisma CLI](#方式-2-使用-prisma-cli)
  - [方式 3: 手動執行 SQL](#方式-3-手動執行-sql)
  - [方式 4: 使用 Docker](#方式-4-使用-docker)
- [驗證遷移](#驗證遷移)
- [建立測試資料](#建立測試資料)
- [常見問題](#常見問題)
- [回滾遷移](#回滾遷移)

## 前置需求

### 必要軟體

1. **PostgreSQL 15+**
   ```bash
   # 檢查版本
   psql --version
   ```

2. **Node.js 20+**
   ```bash
   # 檢查版本
   node --version
   ```

3. **pnpm**
   ```bash
   # 安裝 pnpm
   npm install -g pnpm

   # 檢查版本
   pnpm --version
   ```

### 資料庫準備

1. **建立資料庫**
   ```sql
   -- 連接到 PostgreSQL
   psql -U postgres

   -- 建立資料庫
   CREATE DATABASE secure_shopping_dev;

   -- 建立使用者（可選）
   CREATE USER shopping_user WITH PASSWORD 'your_password';
   GRANT ALL PRIVILEGES ON DATABASE secure_shopping_dev TO shopping_user;

   -- 退出
   \q
   ```

2. **設定環境變數**
   ```bash
   # 複製環境變數範本
   cp packages/shared/.env.example packages/shared/.env

   # 編輯 .env 檔案
   # DATABASE_URL="postgresql://USER:PASSWORD@HOST:PORT/DATABASE?schema=public"
   ```

## 快速開始

### Windows (PowerShell)

```powershell
# 執行遷移腳本
.\scripts\run-migration.ps1

# 選擇選項 1（使用 Prisma CLI）
```

### Linux / macOS

```bash
# 賦予執行權限
chmod +x scripts/run-migration.sh

# 執行遷移腳本
./scripts/run-migration.sh

# 選擇選項 1（使用 Prisma CLI）
```

## 執行方式

### 方式 1: 使用輔助腳本（推薦）

這是最簡單的方式，腳本會自動處理大部分問題。

#### Windows

```powershell
# 執行 PowerShell 腳本
.\scripts\run-migration.ps1
```

腳本提供以下選項：
1. **使用 Prisma CLI** - 自動執行遷移（推薦）
2. **手動執行 SQL** - 提供 SQL 指令供手動執行
3. **僅生成 Prisma Client** - 只生成客戶端程式碼
4. **執行種子腳本** - 建立測試資料
5. **驗證資料庫 Schema** - 檢查遷移是否成功
6. **開啟 Prisma Studio** - 視覺化資料庫管理工具

#### Linux / macOS

```bash
# 賦予執行權限（首次執行）
chmod +x scripts/run-migration.sh

# 執行 Bash 腳本
./scripts/run-migration.sh
```

### 方式 2: 使用 Prisma CLI

這是標準的 Prisma 遷移方式。

#### 步驟

1. **安裝依賴**
   ```bash
   cd packages/shared
   pnpm install
   ```

2. **執行遷移**
   ```bash
   # 開發環境遷移（會提示輸入遷移名稱）
   pnpm prisma:migrate:dev

   # 或直接使用 Prisma CLI
   npx prisma migrate dev --name init
   ```

3. **驗證結果**
   ```bash
   # 檢查遷移狀態
   npx prisma migrate status

   # 開啟 Prisma Studio 查看資料庫
   npx prisma studio
   ```

#### PowerShell 執行策略問題

如果遇到 PowerShell 執行策略錯誤：

```powershell
# 臨時允許腳本執行（推薦）
Set-ExecutionPolicy -ExecutionPolicy RemoteSigned -Scope Process

# 然後再執行 pnpm 命令
pnpm prisma:migrate:dev
```

或使用 CMD：

```cmd
cmd /c "pnpm prisma:migrate:dev"
```

### 方式 3: 手動執行 SQL

當自動化工具無法使用時，可以手動執行 SQL。

#### 步驟

1. **連接到資料庫**
   ```bash
   # 使用 psql
   psql -U postgres -d secure_shopping_dev

   # 或使用 pgAdmin、DBeaver 等 GUI 工具
   ```

2. **執行遷移 SQL**
   ```sql
   -- 在 psql 中執行
   \i packages/shared/prisma/migrations/20250111000000_init/migration.sql

   -- 或直接從命令列
   psql -U postgres -d secure_shopping_dev -f packages/shared/prisma/migrations/20250111000000_init/migration.sql
   ```

3. **生成 Prisma Client**
   ```bash
   cd packages/shared

   # 方法 A: 使用 node 直接執行
   node node_modules/prisma/build/index.js generate

   # 方法 B: 使用 npx
   npx prisma generate

   # 方法 C: 使用 pnpm
   pnpm prisma:generate
   ```

4. **記錄遷移**
   ```bash
   # 標記遷移為已應用
   npx prisma migrate resolve --applied "20250111000000_init"
   ```

### 方式 4: 使用 Docker

如果使用 Docker 部署，可以在容器中執行遷移。

#### 使用 docker-compose

```bash
# 啟動 PostgreSQL 容器
docker-compose up -d postgres

# 執行遷移
docker-compose exec postgres psql -U postgres -d secure_shopping_dev -f /path/to/migration.sql

# 或在應用容器中執行
docker-compose exec app npx prisma migrate deploy
```

#### 使用 Dockerfile

在 Dockerfile 中添加遷移步驟：

```dockerfile
# 複製 Prisma 檔案
COPY packages/shared/prisma ./packages/shared/prisma

# 生成 Prisma Client
RUN cd packages/shared && npx prisma generate

# 執行遷移（在啟動腳本中）
CMD ["sh", "-c", "npx prisma migrate deploy && npm start"]
```

## 驗證遷移

### 使用驗證腳本

```bash
# 執行驗證 SQL
psql -U postgres -d secure_shopping_dev -f scripts/verify-database-schema.sql
```

驗證腳本會檢查：
- ✅ 8 個表是否正確建立
- ✅ 8 個 Enum 類型是否存在
- ✅ 20+ 個索引是否建立
- ✅ 9 個外鍵約束是否設定
- ✅ 各表的欄位數量是否正確

### 使用 Prisma Studio

```bash
cd packages/shared
npx prisma studio
```

在瀏覽器中開啟 `http://localhost:5555`，可以視覺化查看：
- 所有表結構
- 資料內容
- 關聯關係

### 手動檢查

```sql
-- 列出所有表
\dt

-- 查看特定表結構
\d users
\d products
\d orders
\d payments

-- 列出所有索引
\di

-- 列出所有外鍵
SELECT
    tc.table_name,
    tc.constraint_name,
    kcu.column_name,
    ccu.table_name AS foreign_table_name
FROM information_schema.table_constraints AS tc
JOIN information_schema.key_column_usage AS kcu
    ON tc.constraint_name = kcu.constraint_name
JOIN information_schema.constraint_column_usage AS ccu
    ON ccu.constraint_name = tc.constraint_name
WHERE tc.constraint_type = 'FOREIGN KEY';
```

## 建立測試資料

### 使用種子腳本

```bash
cd packages/shared

# 安裝必要依賴
pnpm install
pnpm add bcrypt
pnpm add -D @types/bcrypt tsx

# 執行種子腳本
npx tsx prisma/seed.ts
```

### 測試資料內容

種子腳本會建立：

**使用者（5 個）**
- `buyer1@example.com` - 測試買家一
- `buyer2@example.com` - 測試買家二
- `seller1@example.com` - 測試賣家一
- `seller2@example.com` - 測試賣家二
- `admin@example.com` - 系統管理員

**行程檔期（2 個）**
- 日本東京代購 - 2025年1月
- 韓國首爾代購 - 2025年2月

**商品（6 個）**
- 日本 SKII 神仙水
- Nintendo Switch OLED 主機
- Uniqlo 發熱衣
- 韓國 Laneige 保濕精華
- BTS 官方周邊商品
- 韓國泡麵組合包

**訂單（2 個）**
- 訂單 1：待付款狀態
- 訂單 2：已付款狀態（含付款記錄）

**所有測試帳號密碼**：`SecurePass123!`

## 常見問題

### Q1: PowerShell 執行策略錯誤

**問題**：
```
因為這個系統上已停用指令碼執行，所以無法載入 npx.ps1 檔案
```

**解決方案**：

選項 1：臨時允許執行（推薦）
```powershell
Set-ExecutionPolicy -ExecutionPolicy RemoteSigned -Scope Process
```

選項 2：使用 CMD
```cmd
cmd /c "npx prisma migrate dev"
```

選項 3：使用輔助腳本
```powershell
.\scripts\run-migration.ps1
# 選擇選項 2（手動執行 SQL）
```

### Q2: 資料庫連線失敗

**問題**：
```
Can't reach database server at localhost:5432
```

**檢查清單**：

1. PostgreSQL 服務是否運行？
   ```bash
   # Windows
   Get-Service postgresql*

   # Linux
   sudo systemctl status postgresql

   # macOS
   brew services list
   ```

2. 連線字串是否正確？
   - 檢查 `.env` 中的 `DATABASE_URL`
   - 確認使用者名稱、密碼、主機、端口、資料庫名稱

3. 資料庫是否存在？
   ```sql
   psql -U postgres
   \l  -- 列出所有資料庫
   ```

4. 防火牆是否阻擋？
   ```bash
   # 測試連線
   telnet localhost 5432
   ```

### Q3: 遷移已存在

**問題**：
```
Migration `20250111000000_init` already exists
```

**解決方案**：

選項 1：跳過已應用的遷移
```bash
npx prisma migrate resolve --applied "20250111000000_init"
```

選項 2：重置資料庫（開發環境）
```bash
npx prisma migrate reset
```

選項 3：建立新的遷移
```bash
npx prisma migrate dev --name update_schema
```

### Q4: Prisma Client 未生成

**問題**：
```
Cannot find module '@prisma/client'
```

**解決方案**：
```bash
cd packages/shared

# 安裝依賴
pnpm install

# 生成 Prisma Client
npx prisma generate
```

### Q5: 種子腳本執行失敗

**問題**：
```
Cannot find module 'bcrypt'
```

**解決方案**：
```bash
cd packages/shared

# 安裝 bcrypt
pnpm add bcrypt
pnpm add -D @types/bcrypt

# 安裝 tsx（TypeScript 執行器）
pnpm add -D tsx

# 再次執行種子腳本
npx tsx prisma/seed.ts
```

## 回滾遷移

### 開發環境

```bash
# 重置資料庫（會刪除所有資料）
npx prisma migrate reset

# 這會：
# 1. 刪除資料庫
# 2. 重新建立資料庫
# 3. 執行所有遷移
# 4. 執行種子腳本（如果配置了）
```

### 生產環境

⚠️ **警告**：生產環境不建議回滾遷移，應該建立新的遷移來修正問題。

如果必須回滾：

1. **備份資料庫**
   ```bash
   pg_dump -U postgres -d secure_shopping_prod > backup_$(date +%Y%m%d_%H%M%S).sql
   ```

2. **手動回滾**
   ```sql
   -- 刪除表（按相反順序）
   DROP TABLE IF EXISTS refunds CASCADE;
   DROP TABLE IF EXISTS payments CASCADE;
   DROP TABLE IF EXISTS order_items CASCADE;
   DROP TABLE IF EXISTS orders CASCADE;
   DROP TABLE IF EXISTS products CASCADE;
   DROP TABLE IF EXISTS campaigns CASCADE;
   DROP TABLE IF EXISTS users CASCADE;

   -- 刪除 Enum 類型
   DROP TYPE IF EXISTS "RefundStatus";
   DROP TYPE IF EXISTS "EscrowStatus";
   DROP TYPE IF EXISTS "PaymentMethod";
   DROP TYPE IF EXISTS "PaymentStatus";
   DROP TYPE IF EXISTS "OrderStatus";
   DROP TYPE IF EXISTS "ProductStatus";
   DROP TYPE IF EXISTS "CampaignStatus";
   DROP TYPE IF EXISTS "UserRole";
   ```

3. **標記遷移為回滾**
   ```bash
   npx prisma migrate resolve --rolled-back "20250111000000_init"
   ```

## 下一步

遷移完成後，您可以：

1. **開始開發**
   - 查看 [開發指南](../../README.md)
   - 閱讀 [API 文件](../../docs/api/)

2. **執行測試**
   ```bash
   pnpm test
   ```

3. **啟動開發伺服器**
   ```bash
   pnpm dev
   ```

4. **查看資料庫**
   ```bash
   npx prisma studio
   ```

## 參考資源

- [Prisma 遷移文件](https://www.prisma.io/docs/concepts/components/prisma-migrate)
- [PostgreSQL 官方文件](https://www.postgresql.org/docs/)
- [專案設計文件](../../.kiro/specs/secure-shopping-agent-platform/design.md)
- [專案需求文件](../../.kiro/specs/secure-shopping-agent-platform/requirements.md)

## 支援

如有問題，請：
1. 查看本指南的常見問題章節
2. 查看 [Prisma README](./README.md)
3. 聯繫開發團隊
