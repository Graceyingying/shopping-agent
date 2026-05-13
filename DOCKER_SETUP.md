# Docker 開發環境設定指南

本文件說明如何使用 Docker Compose 啟動安全代購網站平台的本地開發環境。

## 前置需求

- Docker Engine 20.10+
- Docker Compose 2.0+
- 至少 8GB RAM
- 至少 20GB 可用磁碟空間

## 快速開始

### 1. 環境變數設定

複製環境變數範例檔案：

```bash
cp .env.example .env.development
```

編輯 `.env.development` 並填入必要的設定值（特別是付款閘道的測試金鑰）。

### 2. 啟動所有服務

```bash
# 啟動所有服務（背景執行）
docker-compose up -d

# 查看服務狀態
docker-compose ps

# 查看服務日誌
docker-compose logs -f
```

### 3. 初始化資料庫

```bash
# 執行資料庫遷移
docker-compose exec auth-service pnpm run migrate

# 執行種子資料（可選）
docker-compose exec auth-service pnpm run seed
```

### 4. 驗證服務

所有服務啟動後，可以透過以下 URL 存取：

- **API Gateway**: http://localhost
- **Auth Service**: http://localhost:3001
- **Product Service**: http://localhost:3002
- **Order Service**: http://localhost:3003
- **Payment Service**: http://localhost:3004
- **Notification Service**: http://localhost:3005
- **Audit Service**: http://localhost:3006
- **RabbitMQ Management**: http://localhost:15672 (帳號: rabbitmq / rabbitmq_dev_password)
- **MinIO Console**: http://localhost:9001 (帳號: minio / minio_dev_password)

健康檢查：
```bash
curl http://localhost/health
curl http://localhost:3001/health
```

## 服務架構

### 資料庫服務

| 服務 | 端口 | 用途 | 健康檢查 |
|------|------|------|----------|
| PostgreSQL | 5432 | 主資料庫 | ✅ |
| Redis | 6379 | 快取 & Session | ✅ |
| MongoDB | 27017 | 稽核日誌 | ✅ |

### 訊息佇列

| 服務 | 端口 | 用途 | 健康檢查 |
|------|------|------|----------|
| RabbitMQ | 5672, 15672 | 訊息中介軟體 | ✅ |

### 檔案儲存

| 服務 | 端口 | 用途 | 健康檢查 |
|------|------|------|----------|
| MinIO | 9000, 9001 | S3 相容物件儲存 | ✅ |

### 微服務

| 服務 | 端口 | 職責 |
|------|------|------|
| Auth Service | 3001 | 身份驗證與授權 |
| Product Service | 3002 | 商品管理 |
| Order Service | 3003 | 訂單與購物車 |
| Payment Service | 3004 | 付款處理 |
| Notification Service | 3005 | 通知發送 |
| Audit Service | 3006 | 稽核日誌 |

### API 閘道

| 服務 | 端口 | 職責 |
|------|------|------|
| Nginx | 80, 443 | API 路由與速率限制 |

## 常用指令

### 服務管理

```bash
# 啟動所有服務
docker-compose up -d

# 啟動特定服務
docker-compose up -d auth-service product-service

# 停止所有服務
docker-compose down

# 停止並刪除 volumes（清除所有資料）
docker-compose down -v

# 重新建置服務
docker-compose build

# 重新建置並啟動
docker-compose up -d --build
```

### 日誌查看

```bash
# 查看所有服務日誌
docker-compose logs -f

# 查看特定服務日誌
docker-compose logs -f auth-service

# 查看最近 100 行日誌
docker-compose logs --tail=100 auth-service
```

### 進入容器

```bash
# 進入服務容器
docker-compose exec auth-service sh

# 以 root 身份進入
docker-compose exec -u root auth-service sh

# 進入資料庫容器
docker-compose exec postgres psql -U postgres -d shopping_platform
docker-compose exec redis redis-cli -a redis_dev_password
docker-compose exec mongodb mongosh -u mongo -p mongo_dev_password
```

### 資料庫操作

```bash
# PostgreSQL 備份
docker-compose exec postgres pg_dump -U postgres shopping_platform > backup.sql

# PostgreSQL 還原
docker-compose exec -T postgres psql -U postgres shopping_platform < backup.sql

# Redis 清除快取
docker-compose exec redis redis-cli -a redis_dev_password FLUSHALL

# MongoDB 備份
docker-compose exec mongodb mongodump --username mongo --password mongo_dev_password --out /data/backup
```

## 開發工作流程

### 熱重載開發

服務程式碼已透過 volume 掛載，修改程式碼後會自動重新載入（需要服務支援 nodemon 或類似工具）。

```bash
# 監看服務日誌以查看重載狀態
docker-compose logs -f auth-service
```

### 執行測試

```bash
# 在容器內執行測試
docker-compose exec auth-service pnpm test

# 執行特定測試檔案
docker-compose exec auth-service pnpm test -- auth.test.ts

# 執行測試覆蓋率
docker-compose exec auth-service pnpm test:coverage
```

### 資料庫遷移

```bash
# 建立新的遷移
docker-compose exec auth-service pnpm run migrate:create add_new_field

# 執行遷移
docker-compose exec auth-service pnpm run migrate

# 回滾遷移
docker-compose exec auth-service pnpm run migrate:rollback
```

## 網路配置

所有服務都在 `shopping-network` 網路中，使用子網路 `172.20.0.0/16`。

服務之間可以透過服務名稱互相通訊：
- `postgres:5432`
- `redis:6379`
- `mongodb:27017`
- `rabbitmq:5672`
- `auth-service:3001`
- 等等...

## Volume 管理

### 持久化資料

以下 volumes 用於持久化資料：

- `postgres_data`: PostgreSQL 資料
- `redis_data`: Redis 資料
- `mongodb_data`: MongoDB 資料
- `mongodb_config`: MongoDB 配置
- `rabbitmq_data`: RabbitMQ 資料
- `minio_data`: MinIO 物件儲存

### 清除資料

```bash
# 停止服務並刪除所有 volumes
docker-compose down -v

# 僅刪除特定 volume
docker volume rm shopping-platform_postgres_data
```

## 故障排除

### 服務無法啟動

1. 檢查端口是否被佔用：
```bash
# Windows
netstat -ano | findstr :5432
netstat -ano | findstr :6379

# Linux/Mac
lsof -i :5432
lsof -i :6379
```

2. 檢查 Docker 資源：
```bash
docker system df
docker system prune
```

3. 查看服務日誌：
```bash
docker-compose logs auth-service
```

### 資料庫連線失敗

1. 確認資料庫服務健康：
```bash
docker-compose ps postgres
```

2. 測試連線：
```bash
docker-compose exec postgres pg_isready -U postgres
```

3. 檢查環境變數：
```bash
docker-compose exec auth-service env | grep DATABASE_URL
```

### 記憶體不足

如果遇到記憶體不足的問題，可以調整 Docker Desktop 的記憶體限制，或減少同時執行的服務：

```bash
# 僅啟動核心服務
docker-compose up -d postgres redis rabbitmq auth-service product-service
```

### 網路問題

如果服務之間無法通訊：

```bash
# 重新建立網路
docker-compose down
docker network prune
docker-compose up -d
```

## 效能優化

### 開發環境優化

1. **使用 BuildKit**：
```bash
export DOCKER_BUILDKIT=1
export COMPOSE_DOCKER_CLI_BUILD=1
docker-compose build
```

2. **快取優化**：
   - 確保 `node_modules` 透過 volume 掛載
   - 使用 `.dockerignore` 排除不必要的檔案

3. **資源限制**：
   - 可以在 `docker-compose.yml` 中為每個服務設定 CPU 和記憶體限制

## 安全注意事項

⚠️ **重要**：此配置僅供本地開發使用，不適合生產環境！

生產環境需要：
- 使用強密碼和金鑰
- 啟用 TLS/SSL
- 配置防火牆規則
- 使用 secrets 管理敏感資訊
- 實作適當的備份策略
- 配置監控和告警

## 相關文件

- [專案 README](./README.md)
- [環境變數設定](./ENV_SETUP.md)
- [API 文件](./docs/API.md)
- [部署指南](./docs/DEPLOYMENT.md)

## 支援

如有問題，請查看：
1. 服務日誌：`docker-compose logs -f [service-name]`
2. 健康檢查狀態：`docker-compose ps`
3. 專案 Issues 或聯絡開發團隊
