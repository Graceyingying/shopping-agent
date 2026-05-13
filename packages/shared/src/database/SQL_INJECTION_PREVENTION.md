# SQL 注入防護指南 (SQL Injection Prevention Guide)

## 政策概述 (Policy Overview)

本平台強制要求所有資料庫查詢必須使用 **Prisma ORM 的參數化查詢**，以防止 SQL 注入攻擊（需求 3.3）。

> **需求 3.3**: WHEN 系統執行資料庫查詢，THE Platform SHALL 使用參數化查詢防止 SQL_Injection

---

## 核心原則 (Core Principles)

1. **優先使用 Prisma ORM 方法**：所有 CRUD 操作必須使用 Prisma 的型別安全方法
2. **禁止字串拼接查詢**：絕對禁止將使用者輸入直接拼接到 SQL 字串中
3. **原始查詢需使用標記模板**：若必須使用原始 SQL，只能使用 `$queryRaw` 搭配標記模板字面量（tagged template literals）

---

## 允許的查詢模式 (Allowed Query Patterns)

### ✅ 正確：使用 Prisma ORM 方法

```typescript
// 查詢單一使用者
const user = await prisma.user.findUnique({
  where: { email: userEmail },
});

// 查詢多筆商品（含篩選）
const products = await prisma.product.findMany({
  where: {
    status: 'active',
    price: { gte: minPrice, lte: maxPrice },
    category: categoryName,
  },
  orderBy: { createdAt: 'desc' },
  take: pageSize,
  skip: offset,
});

// 建立訂單
const order = await prisma.order.create({
  data: {
    buyerId: userId,
    shippingAddress: addressData,
    items: { create: orderItems },
  },
});

// 更新使用者資料
const updatedUser = await prisma.user.update({
  where: { id: userId },
  data: { name: newName, updatedAt: new Date() },
});

// 刪除記錄
await prisma.orderItem.delete({
  where: { id: itemId },
});
```

### ✅ 正確：使用 `$queryRaw` 搭配標記模板（僅限必要時）

```typescript
import { Prisma } from '@prisma/client';

// 使用標記模板字面量 — 參數會自動被參數化
const result = await prisma.$queryRaw`
  SELECT * FROM users WHERE email = ${userEmail} AND deleted_at IS NULL
`;

// 使用 Prisma.sql 輔助函式
const query = Prisma.sql`
  SELECT id, name FROM products
  WHERE category = ${category}
  AND price BETWEEN ${minPrice} AND ${maxPrice}
`;
const products = await prisma.$queryRaw(query);

// 健康檢查（無使用者輸入）
const health = await prisma.$queryRaw`SELECT 1`;
```

---

## 禁止的查詢模式 (Forbidden Query Patterns)

### ❌ 禁止：字串拼接查詢

```typescript
// 嚴重錯誤：直接拼接使用者輸入
const query = `SELECT * FROM users WHERE email = '${userEmail}'`;
await prisma.$queryRawUnsafe(query); // ❌ 禁止

// 嚴重錯誤：使用字串插值建構查詢
const sql = "SELECT * FROM products WHERE name = '" + productName + "'";
await prisma.$executeRawUnsafe(sql); // ❌ 禁止

// 嚴重錯誤：動態建構 WHERE 子句
let whereClause = 'WHERE 1=1';
if (userId) whereClause += ` AND user_id = '${userId}'`; // ❌ 禁止
```

### ❌ 禁止：使用 Unsafe 方法

```typescript
// 禁止使用 $queryRawUnsafe（除非有充分理由且經過安全審查）
await prisma.$queryRawUnsafe(`SELECT * FROM users WHERE id = '${id}'`); // ❌

// 禁止使用 $executeRawUnsafe
await prisma.$executeRawUnsafe(`DELETE FROM sessions WHERE user_id = '${userId}'`); // ❌
```

---

## 禁止的 API 清單 (Forbidden APIs)

| API | 狀態 | 原因 |
|-----|------|------|
| `prisma.$queryRawUnsafe()` | ❌ 禁止 | 允許 SQL 注入 |
| `prisma.$executeRawUnsafe()` | ❌ 禁止 | 允許 SQL 注入 |
| 字串拼接 SQL | ❌ 禁止 | 允許 SQL 注入 |
| `prisma.$queryRaw` + 字串變數 | ❌ 禁止 | 繞過參數化 |

| API | 狀態 | 說明 |
|-----|------|------|
| `prisma.<model>.findUnique()` | ✅ 允許 | 型別安全，自動參數化 |
| `prisma.<model>.findFirst()` | ✅ 允許 | 型別安全，自動參數化 |
| `prisma.<model>.findMany()` | ✅ 允許 | 型別安全，自動參數化 |
| `prisma.<model>.create()` | ✅ 允許 | 型別安全，自動參數化 |
| `prisma.<model>.update()` | ✅ 允許 | 型別安全，自動參數化 |
| `prisma.<model>.delete()` | ✅ 允許 | 型別安全，自動參數化 |
| `prisma.<model>.upsert()` | ✅ 允許 | 型別安全，自動參數化 |
| `prisma.$queryRaw\`...\`` | ✅ 有條件允許 | 標記模板，自動參數化 |
| `Prisma.sql\`...\`` | ✅ 有條件允許 | 標記模板，自動參數化 |

---

## 為什麼 Prisma ORM 是安全的 (Why Prisma ORM is Safe)

Prisma ORM 在底層自動將所有查詢轉換為參數化查詢。例如：

```typescript
// 你寫的程式碼
await prisma.user.findUnique({ where: { email: userInput } });

// Prisma 實際執行的 SQL（參數化）
// SELECT * FROM "users" WHERE "email" = $1
// 參數: ['user@example.com']
```

使用者輸入永遠不會直接嵌入 SQL 字串，而是作為獨立的參數傳遞給資料庫驅動程式，完全防止 SQL 注入。

---

## 程式碼審查檢查清單 (Code Review Checklist)

在審查涉及資料庫查詢的程式碼時，請確認：

- [ ] 所有查詢使用 Prisma ORM 方法（findUnique、findMany、create、update、delete 等）
- [ ] 沒有使用 `$queryRawUnsafe` 或 `$executeRawUnsafe`
- [ ] 沒有將使用者輸入直接拼接到 SQL 字串
- [ ] 若使用 `$queryRaw`，確認使用標記模板字面量（不是字串變數）
- [ ] 所有 `where` 條件使用 Prisma 的型別安全過濾器

---

## ESLint 自動檢查 (Automated ESLint Checks)

本專案的 `.eslintrc.js` 包含自動偵測不安全 SQL 模式的規則。執行以下指令進行檢查：

```bash
# 在專案根目錄執行
npx eslint . --ext .ts

# 或使用 pnpm
pnpm lint
```

如果程式碼中存在不安全的 SQL 模式，ESLint 將報告錯誤並阻止提交（透過 lint-staged）。

---

## 相關文件 (Related Documents)

- [Prisma 官方文件 - Raw database access](https://www.prisma.io/docs/concepts/components/prisma-client/raw-database-access)
- [OWASP SQL Injection Prevention Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/SQL_Injection_Prevention_Cheat_Sheet.html)
- 需求文件：需求 3.3（輸入驗證與防護）

---

**文件版本：** 1.0
**建立日期：** 2025年
**適用範圍：** 所有使用 Prisma ORM 的服務（auth、order、product、payment 等）
