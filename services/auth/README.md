# Auth Service

身份驗證服務 - 負責使用者註冊、登入、JWT Token 管理和授權控制。

## 功能

- 使用者註冊與電子郵件驗證
- 使用者登入與登出
- JWT Token 發放與驗證
- 密碼重設
- Session 管理
- 角色權限管理

## 技術棧

- Node.js 20 + TypeScript
- Express.js
- bcrypt (密碼雜湊)
- jsonwebtoken (JWT)
- Prisma (ORM)
- Redis (Session 儲存)

## 開發

```bash
# 安裝依賴
pnpm install

# 開發模式
pnpm dev

# 建置
pnpm build

# 測試
pnpm test
```
