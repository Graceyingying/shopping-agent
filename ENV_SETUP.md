# 環境變數設定指南

本文件說明如何設定和管理安全代購網站平台的環境變數。

## 快速開始

### 1. 複製環境變數模板

根據您的環境選擇對應的模板檔案：

```bash
# 開發環境
cp .env.development .env

# 預發布環境
cp .env.staging .env

# 生產環境
cp .env.production .env
```

### 2. 填入實際值

編輯 `.env` 檔案，將所有佔位符替換為實際的配置值：

```bash
# 範例：更新資料庫連線
DATABASE_URL=postgresql://your_user:your_password@localhost:5432/your_database
```

### 3. 驗證環境變數

環境變數會在應用程式啟動時自動驗證。如果有任何缺失或格式錯誤，系統會顯示詳細的錯誤訊息。

## 環境變數檔案說明

### `.env.example`
- 包含所有可用環境變數的完整列表
- 提供每個變數的說明和範例值
- 用作參考文件，不應直接使用

### `.env.development`
- 開發環境的預設配置
- 使用本地服務（localhost）
- 安全性設定較寬鬆
- 付款閘道使用測試模式

### `.env.staging`
- 預發布環境配置
- 使用遠端服務
- 啟用大部分安全性功能
- 付款閘道使用測試模式

### `.env.production`
- 生產環境配置
- 必須使用強密鑰
- 啟用所有安全性功能
- 付款閘道使用生產模式

## 重要安全注意事項

### ⚠️ 絕對不要提交 `.env` 檔案到版本控制

`.env` 檔案包含敏感資訊（密碼、API 金鑰等），已在 `.gitignore` 中排除。

### 🔐 使用強密鑰

生產環境必須使用強密鑰：

```bash
# 生成隨機密鑰（32 字元）
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"

# 或使用 OpenSSL
openssl rand -hex 32
```

### 🔒 密鑰管理最佳實踐

**開發環境：**
- 可以使用 `.env` 檔案
- 密鑰可以較簡單（但不要用於生產）

**生產環境：**
- 使用密鑰管理服務（AWS Secrets Manager、HashiCorp Vault）
- 使用環境變數注入（Kubernetes Secrets、Docker Secrets）
- 定期輪換密鑰
- 限制存取權限

## 環境變數分類

### 必要變數（所有環境）

以下變數在所有環境中都必須設定：

- `NODE_ENV` - 環境類型
- `PORT` - 應用程式埠號
- `DATABASE_URL` - 資料庫連線字串
- `REDIS_HOST`, `REDIS_PORT` - Redis 連線
- `MONGODB_URI` - MongoDB 連線
- `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET` - JWT 密鑰
- `SESSION_SECRET` - Session 密鑰
- `ENCRYPTION_KEY` - 資料加密金鑰

### 可選變數

以下變數可以根據需要設定：

- 付款閘道配置（根據使用的閘道）
- Email 服務配置（SendGrid 或 AWS SES）
- 監控服務配置（Sentry）
- 備份配置

## 環境變數驗證

系統使用 Zod 進行環境變數驗證，確保：

1. **類型正確**：數字、布林值、URL 等格式正確
2. **必要欄位存在**：所有必要的環境變數都已設定
3. **值的範圍**：例如埠號在有效範圍內
4. **安全性檢查**：生產環境使用強密鑰

### 驗證失敗範例

```
❌ 環境變數驗證失敗：

  - JWT_ACCESS_SECRET: String must contain at least 32 character(s)
  - DATABASE_URL: Required
  - REDIS_PORT: Invalid input

請檢查 .env 檔案並確保所有必要的環境變數都已正確設定。
參考 .env.example 檔案查看所有可用的環境變數。
```

## 在程式碼中使用環境變數

### 方法 1：使用驗證後的配置（推薦）

```typescript
import { getEnvConfig } from '@packages/shared/config';

const config = getEnvConfig();

// 類型安全，已驗證
console.log(config.DATABASE_URL);
console.log(config.PORT); // 自動轉換為 number
```

### 方法 2：直接使用 process.env（不推薦）

```typescript
// 不推薦：沒有類型安全和驗證
const port = process.env.PORT;
```

## 不同環境的配置差異

| 設定項目 | 開發環境 | 預發布環境 | 生產環境 |
|---------|---------|-----------|---------|
| HTTPS | 關閉 | 啟用 | 啟用 |
| CSRF 防護 | 關閉 | 啟用 | 啟用 |
| 速率限制 | 寬鬆 | 中等 | 嚴格 |
| 日誌等級 | debug | info | warn |
| 付款閘道 | 測試模式 | 測試模式 | 生產模式 |
| Email 驗證 | 關閉 | 啟用 | 啟用 |

## 常見問題

### Q: 如何在 Docker 中使用環境變數？

使用 `docker-compose.yml` 的 `env_file` 選項：

```yaml
services:
  app:
    env_file:
      - .env
```

或使用 `environment` 選項：

```yaml
services:
  app:
    environment:
      - NODE_ENV=production
      - DATABASE_URL=${DATABASE_URL}
```

### Q: 如何在 Kubernetes 中管理環境變數？

使用 ConfigMap 和 Secret：

```yaml
# ConfigMap for non-sensitive data
apiVersion: v1
kind: ConfigMap
metadata:
  name: app-config
data:
  NODE_ENV: production
  PORT: "3000"

---
# Secret for sensitive data
apiVersion: v1
kind: Secret
metadata:
  name: app-secrets
type: Opaque
data:
  DATABASE_URL: <base64-encoded-value>
  JWT_ACCESS_SECRET: <base64-encoded-value>
```

### Q: 環境變數驗證失敗時會發生什麼？

應用程式會立即停止啟動，並顯示詳細的錯誤訊息，指出哪些環境變數有問題。

### Q: 可以在執行時更改環境變數嗎？

不建議。環境變數在應用程式啟動時載入和驗證，執行時更改不會生效。如需更改配置，請重新啟動應用程式。

## 相關文件

- [.env.example](./.env.example) - 完整的環境變數列表
- [packages/shared/src/config/env.validator.ts](./packages/shared/src/config/env.validator.ts) - 驗證邏輯實作

## 支援

如有任何問題，請聯繫開發團隊或查閱專案文件。
