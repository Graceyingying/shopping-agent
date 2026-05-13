# Shared Package

共享套件 - 包含所有微服務共用的功能、中介層和工具。

## 內容

- 身份驗證中介層
- 授權中介層
- 錯誤處理中介層
- 日誌記錄中介層
- 速率限制中介層
- CSRF 防護中介層
- 輸入驗證中介層

## 使用

```typescript
import { authMiddleware, errorHandler } from '@secure-shopping/shared';

app.use(authMiddleware);
app.use(errorHandler);
```

## 開發

```bash
pnpm install
pnpm build
pnpm test
```
