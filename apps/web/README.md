# Web Application

Web 應用程式 - 買家和賣家的前端介面。

## 功能

### 買家功能
- 商品瀏覽與搜尋
- 購物車管理
- 訂單建立與追蹤
- 付款處理
- 個人資料管理

### 賣家功能
- 商品管理 (CRUD)
- 訂單管理
- 庫存管理
- 銷售報表

## 技術棧

- React 18 + TypeScript
- Vite (建置工具)
- Redux Toolkit + RTK Query (狀態管理)
- Material-UI (UI 框架)
- React Router v6 (路由)
- React Hook Form + Zod (表單驗證)
- Emotion (CSS-in-JS)

## 開發

```bash
# 安裝依賴
pnpm install

# 開發模式
pnpm dev

# 建置
pnpm build

# 預覽建置結果
pnpm preview

# 測試
pnpm test
```

## 環境變數

建立 `.env` 檔案：

```env
VITE_API_BASE_URL=http://localhost:3000/api
VITE_STRIPE_PUBLIC_KEY=pk_test_...
```
