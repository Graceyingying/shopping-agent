# Audit Service

稽核日誌服務 - 負責記錄所有重要操作、安全事件追蹤和日誌查詢。

## 功能

- 稽核日誌記錄 (MongoDB)
- 安全事件追蹤
- 日誌查詢與篩選
- 日誌匯出 (CSV)
- 日誌保留政策 (2 年)
- 訊息佇列消費 (RabbitMQ)

## 技術棧

- Node.js 20 + TypeScript
- Express.js
- MongoDB (時間序列資料)
- RabbitMQ (訊息佇列)

## 開發

```bash
pnpm install
pnpm dev
pnpm build
pnpm test
```
