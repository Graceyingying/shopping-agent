# Admin Application

管理後台 - 平台管理員的管理介面。

## 功能

- 使用者管理 (查看、編輯、停用)
- 商品審核與管理
- 訂單監控與管理
- 交易記錄查詢
- 稽核日誌查詢與匯出
- 系統設定
- 報表與統計

## 技術棧

- React 18 + TypeScript
- Vite (建置工具)
- Redux Toolkit + RTK Query (狀態管理)
- Material-UI (UI 框架)
- React Router v6 (路由)
- React Hook Form + Zod (表單驗證)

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
```

## 安全注意事項

- 管理後台需要管理員角色才能存取
- 所有敏感操作需要二次驗證
- 所有操作都會記錄到稽核日誌
