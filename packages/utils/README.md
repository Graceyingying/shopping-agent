# Utils Package

工具函式套件 - 包含通用的工具函式和輔助功能。

## 內容

- 日期時間工具
- 字串處理工具
- 驗證工具 (電子郵件、密碼、URL)
- 加密工具
- 格式化工具
- 錯誤處理工具
- 日誌工具

## 使用

```typescript
import { 
  validateEmail, 
  hashPassword, 
  formatCurrency,
  generateOrderNumber 
} from '@secure-shopping/utils';

const isValid = validateEmail('user@example.com');
const hash = await hashPassword('password123');
const formatted = formatCurrency(1234.56, 'TWD');
```

## 開發

```bash
pnpm install
pnpm build
pnpm test
```
