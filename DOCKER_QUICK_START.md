# Docker 快速開始指南

## 🚀 快速啟動（3 步驟）

### 1. 啟動所有服務

**Linux/Mac:**
```bash
chmod +x scripts/docker-dev.sh
./scripts/docker-dev.sh start
```

**Windows (PowerShell):**
```powershell
.\scripts\docker-dev.ps1 start
```

**或使用 Docker Compose:**
```bash
docker-compose up -d
```

### 2. 初始化資料庫

```bash
# Linux/Mac
./scripts/docker-dev.sh init

# Windows
.\scripts\docker-dev.ps1 init

# 或直接使用 Docker Compose
docker-compose exec auth-service pnpm prisma migrate deploy
```

### 3. 驗證服務

```bash
# 檢查健康狀態
./scripts/docker-dev.sh health    # Linux/Mac
.\scripts\docker-dev.ps1 health   # Windows

# 或手動測試
curl http://localhost/health
curl http://localhost:3001/health
```

## 📋 服務清單

### 核心服務

| 服務 | 端口 | 健康檢查 | 說明 |
|------|------|----------|------|
| **API Gateway (Nginx)** | 80, 443 | ✅ | API 路由與速率限制 |
| **Auth Service** | 3001 | ✅ | 身份驗證與授權 |
| **Product Service** | 3002 | ✅ | 商品管理 |
| **Order Service** | 3003 | ✅ | 訂單與購物車 |
| **Payment Service** | 3004 | ✅ | 付款處理 |
| **Notification Service** | 3005 | ✅ | 通知發送 |
| **Audit Service** | 3006 | ✅ | 稽核日誌 |

### 基礎設施

| 服務 | 端口 | 管理介面 | 預設帳密 |
|------|------|----------|----------|
| **PostgreSQL** | 5432 | - | postgres / postgres_dev_password |
| **Redis** | 6379 | - | redis_dev_password |
| **MongoDB** | 27017 | - | mongo / mongo_dev_password |
| **RabbitMQ** | 5672, 15672 | http://localhost:15672 | rabbitmq / rabbitmq_dev_password |
| **MinIO** | 9000, 9001 | http://localhost:9001 | minio / minio_dev_password |

## 🛠️ 常用指令

### 服務管理

```bash
# 啟動服務
docker-compose up -d

# 停止服務
docker-compose down

# 重新啟動
docker-compose restart

# 查看狀態
docker-compose ps

# 查看日誌
docker-compose logs -f
docker-compose logs -f auth-service
```

### 開發工作流程

```bash
# 重新建置服務
docker-compose build
docker-compose up -d --build

# 進入容器
docker-compose exec auth-service sh
docker-compose exec postgres psql -U postgres -d shopping_platform

# 執行測試
docker-compose exec auth-service pnpm test

# 查看資源使用
docker stats
```

### 資料庫操作

```bash
# PostgreSQL
docker-compose exec postgres psql -U postgres -d shopping_platform

# Redis
docker-compose exec redis redis-cli -a redis_dev_password

# MongoDB
docker-compose exec mongodb mongosh -u mongo -p mongo_dev_password
```

## 🔍 故障排除

### 端口衝突

如果遇到端口被佔用的錯誤：

**Windows:**
```powershell
# 查看端口使用
netstat -ano | findstr :5432
netstat -ano | findstr :6379

# 終止進程
taskkill /PID <PID> /F
```

**Linux/Mac:**
```bash
# 查看端口使用
lsof -i :5432
lsof -i :6379

# 終止進程
kill -9 <PID>
```

### 服務無法啟動

```bash
# 查看詳細日誌
docker-compose logs auth-service

# 檢查容器狀態
docker-compose ps

# 重新建置
docker-compose build --no-cache auth-service
docker-compose up -d auth-service
```

### 清除所有資料重新開始

```bash
# 停止並刪除所有容器和資料
docker-compose down -v

# 清理 Docker 系統
docker system prune -a

# 重新啟動
docker-compose up -d
```

## 📊 監控與除錯

### 查看資源使用

```bash
# 即時監控
docker stats

# 查看磁碟使用
docker system df
```

### 健康檢查

```bash
# 使用管理腳本
./scripts/docker-dev.sh health

# 手動檢查
curl http://localhost/health
curl http://localhost:3001/health
curl http://localhost:3002/health
```

### 日誌分析

```bash
# 查看最近 100 行
docker-compose logs --tail=100 auth-service

# 持續監看
docker-compose logs -f auth-service

# 查看所有服務
docker-compose logs -f
```

## 🔐 安全注意事項

⚠️ **重要**: 此配置僅供本地開發使用！

生產環境必須：
- ✅ 更改所有預設密碼
- ✅ 啟用 HTTPS/TLS
- ✅ 配置防火牆規則
- ✅ 使用 secrets 管理
- ✅ 實作備份策略
- ✅ 配置監控告警

## 📚 相關文件

- [完整 Docker 設定指南](./DOCKER_SETUP.md)
- [環境變數配置](./ENV_SETUP.md)
- [專案 README](./README.md)

## 💡 提示

1. **首次啟動**: 第一次啟動會下載映像和建置服務，需要較長時間
2. **熱重載**: 程式碼修改會自動重新載入（需要服務支援）
3. **資料持久化**: 資料儲存在 Docker volumes 中，停止服務不會遺失資料
4. **記憶體**: 建議至少 8GB RAM，同時運行所有服務約需 4-6GB
5. **磁碟空間**: 建議至少 20GB 可用空間

## 🆘 需要幫助？

1. 查看服務日誌: `docker-compose logs -f [service-name]`
2. 檢查健康狀態: `docker-compose ps`
3. 閱讀完整文件: [DOCKER_SETUP.md](./DOCKER_SETUP.md)
4. 聯絡開發團隊或提交 Issue
