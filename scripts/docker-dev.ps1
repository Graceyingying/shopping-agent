# 安全代購網站平台 - Docker 開發環境管理腳本 (PowerShell)

param(
    [Parameter(Position=0)]
    [string]$Command = "help",

    [Parameter(Position=1)]
    [string]$Service = ""
)

# 函數：顯示使用說明
function Show-Usage {
    Write-Host "安全代購網站平台 - Docker 開發環境管理" -ForegroundColor Blue
    Write-Host ""
    Write-Host "使用方式: .\docker-dev.ps1 [command] [service]"
    Write-Host ""
    Write-Host "可用指令："
    Write-Host "  start       - 啟動所有服務"
    Write-Host "  stop        - 停止所有服務"
    Write-Host "  restart     - 重新啟動所有服務"
    Write-Host "  status      - 查看服務狀態"
    Write-Host "  logs        - 查看所有服務日誌"
    Write-Host "  logs [svc]  - 查看特定服務日誌"
    Write-Host "  build       - 重新建置所有服務"
    Write-Host "  clean       - 停止服務並清除所有資料"
    Write-Host "  init        - 初始化資料庫"
    Write-Host "  health      - 檢查所有服務健康狀態"
    Write-Host "  shell [svc] - 進入服務容器 shell"
    Write-Host "  help        - 顯示此說明"
    Write-Host ""
    Write-Host "範例："
    Write-Host "  .\docker-dev.ps1 start"
    Write-Host "  .\docker-dev.ps1 logs auth-service"
    Write-Host "  .\docker-dev.ps1 shell postgres"
}

# 函數：檢查 Docker 是否運行
function Test-Docker {
    try {
        docker info | Out-Null
        return $true
    }
    catch {
        Write-Host "錯誤: Docker 未運行，請先啟動 Docker" -ForegroundColor Red
        exit 1
    }
}

# 函數：啟動服務
function Start-Services {
    Write-Host "正在啟動所有服務..." -ForegroundColor Green
    docker-compose up -d
    Write-Host "✓ 服務已啟動" -ForegroundColor Green
    Write-Host ""
    Show-Urls
}

# 函數：停止服務
function Stop-Services {
    Write-Host "正在停止所有服務..." -ForegroundColor Yellow
    docker-compose down
    Write-Host "✓ 服務已停止" -ForegroundColor Green
}

# 函數：重新啟動服務
function Restart-Services {
    Write-Host "正在重新啟動所有服務..." -ForegroundColor Yellow
    docker-compose restart
    Write-Host "✓ 服務已重新啟動" -ForegroundColor Green
}

# 函數：查看服務狀態
function Show-Status {
    Write-Host "服務狀態：" -ForegroundColor Blue
    docker-compose ps
}

# 函數：查看日誌
function Show-Logs {
    param([string]$ServiceName)

    if ([string]::IsNullOrEmpty($ServiceName)) {
        docker-compose logs -f
    }
    else {
        docker-compose logs -f $ServiceName
    }
}

# 函數：重新建置
function Rebuild-Services {
    Write-Host "正在重新建置所有服務..." -ForegroundColor Yellow
    docker-compose build --no-cache
    Write-Host "✓ 建置完成" -ForegroundColor Green
}

# 函數：清除所有資料
function Clean-All {
    Write-Host "警告: 此操作將刪除所有容器和資料！" -ForegroundColor Red
    $confirmation = Read-Host "確定要繼續嗎？ (y/N)"

    if ($confirmation -eq 'y' -or $confirmation -eq 'Y') {
        Write-Host "正在清除所有資料..." -ForegroundColor Yellow
        docker-compose down -v
        Write-Host "✓ 清除完成" -ForegroundColor Green
    }
    else {
        Write-Host "已取消" -ForegroundColor Blue
    }
}

# 函數：初始化資料庫
function Initialize-Database {
    Write-Host "正在初始化資料庫..." -ForegroundColor Green

    # 等待 PostgreSQL 就緒
    Write-Host "等待 PostgreSQL 啟動..."
    Start-Sleep -Seconds 5

    # 執行遷移（如果有 Prisma）
    if (Test-Path "services/auth/prisma/schema.prisma") {
        Write-Host "執行 Prisma 遷移..."
        docker-compose exec -T auth-service pnpm prisma migrate deploy
    }

    Write-Host "✓ 資料庫初始化完成" -ForegroundColor Green
}

# 函數：健康檢查
function Test-Health {
    Write-Host "檢查服務健康狀態..." -ForegroundColor Blue
    Write-Host ""

    $services = @("postgres", "redis", "mongodb", "rabbitmq", "minio", "auth-service", "product-service", "order-service", "payment-service", "notification-service", "audit-service")

    foreach ($service in $services) {
        $status = docker-compose ps | Select-String $service
        if ($status -match "Up.*healthy") {
            Write-Host "✓ $service`: 健康" -ForegroundColor Green
        }
        elseif ($status -match "Up") {
            Write-Host "⚠ $service`: 運行中（無健康檢查）" -ForegroundColor Yellow
        }
        else {
            Write-Host "✗ $service`: 未運行" -ForegroundColor Red
        }
    }

    Write-Host ""
    Write-Host "API 端點測試：" -ForegroundColor Blue

    # 測試 API Gateway
    try {
        $response = Invoke-WebRequest -Uri "http://localhost/health" -UseBasicParsing -TimeoutSec 2
        if ($response.StatusCode -eq 200) {
            Write-Host "✓ API Gateway (http://localhost): 可用" -ForegroundColor Green
        }
    }
    catch {
        Write-Host "✗ API Gateway (http://localhost): 不可用" -ForegroundColor Red
    }

    # 測試各服務
    $ports = @(3001, 3002, 3003, 3004, 3005, 3006)
    $names = @("Auth", "Product", "Order", "Payment", "Notification", "Audit")

    for ($i = 0; $i -lt $ports.Length; $i++) {
        $port = $ports[$i]
        $name = $names[$i]

        try {
            $response = Invoke-WebRequest -Uri "http://localhost:$port/health" -UseBasicParsing -TimeoutSec 2
            if ($response.StatusCode -eq 200) {
                Write-Host "✓ $name Service (http://localhost:$port): 可用" -ForegroundColor Green
            }
        }
        catch {
            Write-Host "✗ $name Service (http://localhost:$port): 不可用" -ForegroundColor Red
        }
    }
}

# 函數：進入容器 shell
function Enter-Shell {
    param([string]$ServiceName)

    if ([string]::IsNullOrEmpty($ServiceName)) {
        Write-Host "錯誤: 請指定服務名稱" -ForegroundColor Red
        Write-Host "範例: .\docker-dev.ps1 shell postgres"
        exit 1
    }

    Write-Host "進入 $ServiceName 容器..." -ForegroundColor Blue
    docker-compose exec $ServiceName sh
}

# 函數：顯示服務 URLs
function Show-Urls {
    Write-Host "服務存取位址：" -ForegroundColor Blue
    Write-Host ""
    Write-Host "API 服務：" -ForegroundColor Green
    Write-Host "  API Gateway:        http://localhost"
    Write-Host "  Auth Service:       http://localhost:3001"
    Write-Host "  Product Service:    http://localhost:3002"
    Write-Host "  Order Service:      http://localhost:3003"
    Write-Host "  Payment Service:    http://localhost:3004"
    Write-Host "  Notification:       http://localhost:3005"
    Write-Host "  Audit Service:      http://localhost:3006"
    Write-Host ""
    Write-Host "管理介面：" -ForegroundColor Green
    Write-Host "  RabbitMQ:           http://localhost:15672 (rabbitmq / rabbitmq_dev_password)"
    Write-Host "  MinIO Console:      http://localhost:9001 (minio / minio_dev_password)"
    Write-Host ""
    Write-Host "資料庫連線：" -ForegroundColor Green
    Write-Host "  PostgreSQL:         localhost:5432 (postgres / postgres_dev_password)"
    Write-Host "  Redis:              localhost:6379 (password: redis_dev_password)"
    Write-Host "  MongoDB:            localhost:27017 (mongo / mongo_dev_password)"
    Write-Host ""
}

# 主程式
Test-Docker

switch ($Command.ToLower()) {
    "start" {
        Start-Services
    }
    "stop" {
        Stop-Services
    }
    "restart" {
        Restart-Services
    }
    "status" {
        Show-Status
    }
    "logs" {
        Show-Logs -ServiceName $Service
    }
    "build" {
        Rebuild-Services
    }
    "clean" {
        Clean-All
    }
    "init" {
        Initialize-Database
    }
    "health" {
        Test-Health
    }
    "shell" {
        Enter-Shell -ServiceName $Service
    }
    "help" {
        Show-Usage
    }
    default {
        Write-Host "錯誤: 未知的指令 '$Command'" -ForegroundColor Red
        Write-Host ""
        Show-Usage
        exit 1
    }
}
