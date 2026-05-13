# Types Package

TypeScript 型別定義套件 - 包含所有共享的介面、型別和列舉。

## 內容

- API 請求/回應型別
- 資料模型介面
- 服務介面定義
- 列舉型別 (OrderStatus, PaymentMethod, UserRole 等)
- 工具型別

## 使用

```typescript
import { 
  User, 
  Product, 
  Order, 
  OrderStatus,
  PaymentMethod 
} from '@secure-shopping/types';

const order: Order = {
  id: '123',
  status: OrderStatus.PENDING_PAYMENT,
  // ...
};
```

## 開發

```bash
pnpm install
pnpm build
pnpm test
```
