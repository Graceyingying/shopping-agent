# 環境變數快速參考

## 快速設定

### 方法 1：使用設定腳本（推薦）

```bash
npm run setup:env
```

此腳本會引導您選擇環境並自動建立 `.env` 檔案。

### 方法 2：手動複製

```bash
# 開發環境
cp .env.development .env

# 預發布環境
cp .env.staging .env

# 生產環境
cp .env.production .env
```

## 核心環境變數

### 必要變數

| 變數名稱 | 說明 | 範例值 |
|---------|------|--------|
| `NODE_ENV` | 環境類型 | `development`, `staging`, `production` |
| `PORT` | 應用程式埠號 | `3000` |
| `DATABASE_URL` | PostgreSQL 連線字串 | `postgresql://user:pass@localhost:5432/db` |
| `REDIS_HOST` | Redis 主機 | `localhost` |
| `REDIS_PORT` | Redis 埠號 | `6379` |
| `MONGODB_URI` | MongoDB 連線字串 | `mongodb://localhost:27017/audit_logs` |
| `JWT_ACCESS_SECRET` | JWT 存取密鑰 (≥32字元) | `your-strong-secret-key-here` |
| `JWT_REFRESH_SECRET` | JWT 刷新密鑰 (≥32字元) | `your-strong-secret-key-here` |
| `SESSION_SECRET` | Session 密鑰 (≥32字元) | `your-strong-secret-key-here` |
| `ENCRYPTION_KEY` | 加密金鑰 (=32字元) | `your-32-character-encryption!` |

### 付款閘道變數

根據使用的付款閘道設定對應的變數：

**Stripe:**
- `STRIPE_PUBLIC_KEY`
- `STRIPE_SECRET_KEY`
- `STRIPE_WEBHOOK_SECRET`

**PayPal:**
- `PAYPAL_MODE` (`sandbox` 或 `live`)
- `PAYPAL_CLIENT_ID`
- `PAYPAL_CLIENT_SECRET`

**ECPay 綠界:**
- `ECPAY_MERCHANT_ID`
- `ECPAY_HASH_KEY`
- `ECPAY_HASH_IV`
- `ECPAY_MODE` (`test` 或 `production`)

**NewebPay 藍新:**
- `NEWEBPAY_MERCHANT_ID`
- `NEWEBPAY_HASH_KEY`
- `NEWEBPAY_HASH_IV`
- `NEWEBPAY_MODE` (`test` 或 `production`)

**LINE Pay:**
- `LINEPAY_CHANNEL_ID`
- `LINEPAY_CHANNEL_SECRET`
- `LINEPAY_MODE` (`sandbox` 或 `production`)

**Apple Pay:**
- `APPLEPAY_MERCHANT_ID`
- `APPLEPAY_MERCHANT_DOMAIN`
- `APPLEPAY_CERTIFICATE_PATH`
- `APPLEPAY_KEY_PATH`

## 生成強密鑰

### 使用 Node.js

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

### 使用 OpenSSL

```bash
openssl rand -hex 32
```

## 環境差異對照

| 設定 | 開發 | 預發布 | 生產 |
|-----|------|--------|------|
| 資料庫 | 本地 | 遠端 | 遠端 |
| HTTPS | ❌ | ✅ | ✅ |
| CSRF | ❌ | ✅ | ✅ |
| 速率限制 | 寬鬆 | 中等 | 嚴格 |
| 日誌等級 | debug | info | warn |
| 付款模式 | 測試 | 測試 | 生產 |

## 驗證環境變數

環境變數會在應用程式啟動時自動驗證。如果驗證失敗，會顯示詳細錯誤訊息。

### 驗證成功

```
🔍 正在驗證環境變數...
✅ 環境變數驗證成功 (環境: development)
```

### 驗證失敗

```
❌ 環境變數驗證失敗：

  - JWT_ACCESS_SECRET: String must contain at least 32 character(s)
  - DATABASE_URL: Required

請檢查 .env 檔案並確保所有必要的環境變數都已正確設定。
```

## 在程式碼中使用

```typescript
import { getEnvConfig } from '@secure-shopping/shared';

const config = getEnvConfig();

// 類型安全，已驗證
console.log(config.DATABASE_URL);
console.log(config.PORT); // 自動轉換為 number
console.log(config.HTTPS_ENABLED); // 自動轉換為 boolean
```

## 安全最佳實踐

### ✅ 應該做的

- 使用強密鑰（至少 32 個字元）
- 定期輪換密鑰
- 使用密鑰管理服務（生產環境）
- 限制 `.env` 檔案的存取權限
- 在 CI/CD 中使用環境變數注入

### ❌ 不應該做的

- 將 `.env` 檔案提交到版本控制
- 在程式碼中硬編碼密鑰
- 在日誌中輸出敏感資訊
- 在開發環境使用生產密鑰
- 與他人分享 `.env` 檔案

## 相關文件

- [ENV_SETUP.md](./ENV_SETUP.md) - 詳細設定指南
- [.env.example](./.env.example) - 完整變數列表
- [packages/shared/src/config/env.validator.ts](./packages/shared/src/config/env.validator.ts) - 驗證邏輯

## 疑難排解

### 問題：找不到 .env 檔案

**解決方案：** 執行 `npm run setup:env` 或手動複製對應的環境模板。

### 問題：環境變數驗證失敗

**解決方案：** 檢查錯誤訊息，確保所有必要變數都已設定且格式正確。

### 問題：生產環境安全性警告

**解決方案：** 更新所有密鑰為強密鑰，啟用 HTTPS，設定付款閘道為生產模式。

### 問題：無法連線到資料庫

**解決方案：** 檢查 `DATABASE_URL` 是否正確，確保資料庫服務正在運行。
