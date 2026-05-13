# Payment Service

付款服務 - 負責多付款閘道整合、交易處理、退款管理和資金託管。

## 功能

- 多付款閘道整合 (Stripe, PayPal, ECPay, NewebPay, LINE Pay, Apple Pay)
- 付款交易處理
- 付款回調驗證
- 退款處理
- 資金託管 (Escrow) 管理
- 交易記錄與查詢

## 技術棧

- Node.js 20 + TypeScript
- Express.js
- Prisma (ORM)
- Stripe SDK
- PayPal SDK
- RabbitMQ (訊息佇列)

## 開發

```bash
pnpm install
pnpm dev
pnpm build
pnpm test
```
