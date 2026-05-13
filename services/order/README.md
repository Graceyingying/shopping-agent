# Order Service

訂單服務 - 負責訂單建立、購物車管理、訂單狀態追蹤和庫存預留。

## 功能

- 購物車管理 (Redis)
- 訂單建立與驗證
- 訂單狀態管理
- 庫存預留與釋放
- 訂單自動取消 (30 分鐘未付款)
- 訂單查詢與列表

## 技術棧

- Node.js 20 + TypeScript
- Express.js
- Prisma (ORM)
- Redis (購物車)
- RabbitMQ (訊息佇列)

## 開發

```bash
pnpm install
pnpm dev
pnpm build
pnpm test
```
