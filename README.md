# 安全代購網站平台 (Secure Shopping Agent Platform)

企業級電商系統，專為代購業務設計，提供完整的商品管理、訂單處理、多元付款整合和全面的安全防護機制。

## 專案結構

```
secure-shopping-agent-platform/
├── services/              # 微服務
│   ├── auth/             # 身份驗證服務
│   ├── product/          # 商品服務
│   ├── order/            # 訂單服務
│   ├── payment/          # 付款服務
│   ├── notification/     # 通知服務
│   └── audit/            # 稽核日誌服務
├── packages/             # 共享套件
│   ├── shared/           # 共享功能和中介層
│   ├── types/            # TypeScript 型別定義
│   └── utils/            # 工具函式
├── apps/                 # 前端應用程式
│   ├── web/              # Web 應用程式 (買家/賣家)
│   └── admin/            # 管理後台
├── .kiro/                # Kiro 規格文件
│   └── specs/
│       └── secure-shopping-agent-platform/
│           ├── requirements.md  # 需求文件
│           ├── design.md        # 技術設計文件
│           └── tasks.md         # 實作任務清單
├── package.json          # 根 package.json
├── pnpm-workspace.yaml   # pnpm workspace 配置
└── README.md             # 本文件
```

## 技術棧

### 後端
- **執行環境**: Node.js 20 LTS
- **語言**: TypeScript 5.x
- **Web 框架**: Express.js 4.x
- **ORM**: Prisma 5.x
- **資料庫**: PostgreSQL 15, Redis 7.x, MongoDB 6.x
- **訊息佇列**: RabbitMQ 3.x
- **檔案儲存**: AWS S3 / MinIO

### 前端
- **框架**: React 18 + TypeScript
- **建置工具**: Vite
- **狀態管理**: Redux Toolkit + RTK Query
- **UI 框架**: Material-UI v5
- **路由**: React Router v6
- **表單**: React Hook Form + Zod

### DevOps
- **容器化**: Docker
- **編排**: Kubernetes
- **CI/CD**: GitHub Actions
- **監控**: Prometheus + Grafana
- **日誌**: ELK Stack

## 快速開始

### 前置需求

- Node.js >= 20.0.0
- pnpm >= 8.0.0
- Docker & Docker Compose (用於本地開發)

### 安裝

```bash
# 安裝 pnpm (如果尚未安裝)
npm install -g pnpm

# 安裝所有依賴
pnpm install
```

### 開發

```bash
# 啟動所有微服務 (開發模式)
pnpm dev

# 啟動特定服務
pnpm --filter @secure-shopping/auth-service dev

# 啟動 Web 應用程式
pnpm --filter @secure-shopping/web dev

# 啟動管理後台
pnpm --filter @secure-shopping/admin dev
```

### 建置

```bash
# 建置所有服務和應用程式
pnpm build

# 建置特定服務
pnpm --filter @secure-shopping/auth-service build
```

### 測試

```bash
# 執行所有測試
pnpm test

# 執行特定服務的測試
pnpm --filter @secure-shopping/auth-service test
```

### Linting

```bash
# 執行所有 linting
pnpm lint

# 執行特定服務的 linting
pnpm --filter @secure-shopping/auth-service lint
```

## 核心功能

### 身份驗證與授權
- 使用者註冊與電子郵件驗證
- JWT Token 身份驗證
- 角色權限管理 (買家、賣家、管理員)
- Session 管理與自動過期
- 密碼重設功能

### 商品管理
- 商品 CRUD 操作
- 圖片上傳 (S3/MinIO)
- 庫存管理
- 全文搜尋與篩選
- 商品分類

### 訂單管理
- 購物車功能
- 訂單建立與追蹤
- 訂單狀態管理
- 自動取消未付款訂單
- 庫存預留與釋放

### 付款處理
- 多付款閘道整合 (Stripe, PayPal, ECPay, NewebPay, LINE Pay, Apple Pay)
- 安全付款處理
- 退款管理
- 資金託管 (Escrow)
- 交易記錄

### 安全防護
- HTTPS 強制加密
- CSRF 防護
- XSS 防護
- SQL 注入防護
- 速率限制
- 輸入驗證與清理
- 稽核日誌

### 通知系統
- 電子郵件通知
- 站內訊息
- 訂單狀態更新通知
- 付款確認通知
- 安全警示

## 環境變數

每個服務需要配置相應的環境變數。請參考各服務目錄下的 `.env.example` 檔案。

主要環境變數：

```env
# 資料庫
DATABASE_URL=postgresql://user:password@localhost:5432/shopping_platform
REDIS_URL=redis://localhost:6379
MONGODB_URL=mongodb://localhost:27017/audit_logs

# JWT
JWT_SECRET=your-secret-key
JWT_ACCESS_TOKEN_EXPIRY=15m
JWT_REFRESH_TOKEN_EXPIRY=7d

# 付款閘道
STRIPE_SECRET_KEY=sk_test_...
PAYPAL_CLIENT_ID=...
ECPAY_MERCHANT_ID=...

# 電子郵件
SENDGRID_API_KEY=...
EMAIL_FROM=noreply@example.com

# AWS S3
AWS_ACCESS_KEY_ID=...
AWS_SECRET_ACCESS_KEY=...
AWS_S3_BUCKET=...
```

## 部署

### Docker Compose (本地開發)

```bash
# 啟動所有服務
docker-compose up -d

# 查看日誌
docker-compose logs -f

# 停止所有服務
docker-compose down
```

### Kubernetes (生產環境)

```bash
# 部署到 Kubernetes
kubectl apply -f k8s/

# 查看 Pod 狀態
kubectl get pods

# 查看服務
kubectl get services
```

## 文件

- [需求文件](.kiro/specs/secure-shopping-agent-platform/requirements.md)
- [技術設計文件](.kiro/specs/secure-shopping-agent-platform/design.md)
- [實作任務清單](.kiro/specs/secure-shopping-agent-platform/tasks.md)

## 授權

UNLICENSED - 專有軟體

## 聯絡方式

如有問題或建議，請聯絡開發團隊。
