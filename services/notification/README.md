# Notification Service

通知服務 - 負責電子郵件通知、站內訊息和通知模板管理。

## 功能

- 電子郵件通知 (SendGrid / AWS SES)
- 站內訊息通知
- 通知模板管理
- 通知偏好設定
- 訊息佇列消費 (RabbitMQ)
- SPF/DKIM/DMARC 驗證

## 技術棧

- Node.js 20 + TypeScript
- Express.js
- SendGrid / AWS SES
- Handlebars (模板引擎)
- RabbitMQ (訊息佇列)

## 開發

```bash
pnpm install
pnpm dev
pnpm build
pnpm test
```
