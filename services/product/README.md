# Product Service

商品服務 - 負責商品 CRUD、圖片上傳、庫存管理和商品搜尋。

## 功能

- 商品 CRUD 操作
- 商品圖片上傳 (S3/MinIO)
- 庫存管理與預留
- 商品搜尋與篩選
- 全文搜尋 (PostgreSQL GIN 索引)

## 技術棧

- Node.js 20 + TypeScript
- Express.js
- Prisma (ORM)
- Redis (快取)
- AWS S3 / MinIO (檔案儲存)

## 開發

```bash
pnpm install
pnpm dev
pnpm build
pnpm test
```
