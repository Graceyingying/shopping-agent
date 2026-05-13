#!/bin/bash

# 安全代購網站平台 - Docker 開發環境管理腳本

set -e

# 顏色定義
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# 函數：顯示使用說明
show_usage() {
    echo -e "${BLUE}安全代購網站平台 - Docker 開發環境管理${NC}"
    echo ""
    echo "使用方式: $0 [command]"
    echo ""
    echo "可用指令："
    echo "  start       - 啟動所有服務"
    echo "  stop        - 停止所有服務"
    echo "  restart     - 重新啟動所有服務"
    echo "  status      - 查看服務狀態"
    echo "  logs        - 查看所有服務日誌"
    echo "  logs [svc]  - 查看特定服務日誌"
    echo "  build       - 重新建置所有服務"
    echo "  clean       - 停止服務並清除所有資料"
    echo "  init        - 初始化資料庫"
    echo "  health      - 檢查所有服務健康狀態"
    echo "  shell [svc] - 進入服務容器 shell"
    echo "  help        - 顯示此說明"
    echo ""
    echo "範例："
    echo "  $0 start"
    echo "  $0 logs auth-service"
    echo "  $0 shell postgres"
}

# 函數：檢查 Docker 是否運行
check_docker() {
    if ! docker info > /dev/null 2>&1; then
        echo -e "${RED}錯誤: Docker 未運行，請先啟動 Docker${NC}"
        exit 1
    fi
}

# 函數：啟動服務
start_services() {
    echo -e "${GREEN}正在啟動所有服務...${NC}"
    docker-compose up -d
    echo -e "${GREEN}✓ 服務已啟動${NC}"
    echo ""
    show_urls
}

# 函數：停止服務
stop_services() {
    echo -e "${YELLOW}正在停止所有服務...${NC}"
    docker-compose down
    echo -e "${GREEN}✓ 服務已停止${NC}"
}

# 函數：重新啟動服務
restart_services() {
    echo -e "${YELLOW}正在重新啟動所有服務...${NC}"
    docker-compose restart
    echo -e "${GREEN}✓ 服務已重新啟動${NC}"
}

# 函數：查看服務狀態
show_status() {
    echo -e "${BLUE}服務狀態：${NC}"
    docker-compose ps
}

# 函數：查看日誌
show_logs() {
    if [ -z "$1" ]; then
        docker-compose logs -f
    else
        docker-compose logs -f "$1"
    fi
}

# 函數：重新建置
rebuild_services() {
    echo -e "${YELLOW}正在重新建置所有服務...${NC}"
    docker-compose build --no-cache
    echo -e "${GREEN}✓ 建置完成${NC}"
}

# 函數：清除所有資料
clean_all() {
    echo -e "${RED}警告: 此操作將刪除所有容器和資料！${NC}"
    read -p "確定要繼續嗎？ (y/N) " -n 1 -r
    echo
    if [[ $REPLY =~ ^[Yy]$ ]]; then
        echo -e "${YELLOW}正在清除所有資料...${NC}"
        docker-compose down -v
        echo -e "${GREEN}✓ 清除完成${NC}"
    else
        echo -e "${BLUE}已取消${NC}"
    fi
}

# 函數：初始化資料庫
init_database() {
    echo -e "${GREEN}正在初始化資料庫...${NC}"

    # 等待 PostgreSQL 就緒
    echo "等待 PostgreSQL 啟動..."
    sleep 5

    # 執行遷移（如果有 Prisma）
    if [ -f "services/auth/prisma/schema.prisma" ]; then
        echo "執行 Prisma 遷移..."
        docker-compose exec -T auth-service pnpm prisma migrate deploy
    fi

    echo -e "${GREEN}✓ 資料庫初始化完成${NC}"
}

# 函數：健康檢查
health_check() {
    echo -e "${BLUE}檢查服務健康狀態...${NC}"
    echo ""

    services=("postgres" "redis" "mongodb" "rabbitmq" "minio" "auth-service" "product-service" "order-service" "payment-service" "notification-service" "audit-service")

    for service in "${services[@]}"; do
        if docker-compose ps | grep -q "$service.*Up.*healthy"; then
            echo -e "${GREEN}✓${NC} $service: 健康"
        elif docker-compose ps | grep -q "$service.*Up"; then
            echo -e "${YELLOW}⚠${NC} $service: 運行中（無健康檢查）"
        else
            echo -e "${RED}✗${NC} $service: 未運行"
        fi
    done

    echo ""
    echo -e "${BLUE}API 端點測試：${NC}"

    # 測試 API Gateway
    if curl -s -f http://localhost/health > /dev/null 2>&1; then
        echo -e "${GREEN}✓${NC} API Gateway (http://localhost): 可用"
    else
        echo -e "${RED}✗${NC} API Gateway (http://localhost): 不可用"
    fi

    # 測試各服務
    ports=(3001 3002 3003 3004 3005 3006)
    names=("Auth" "Product" "Order" "Payment" "Notification" "Audit")

    for i in "${!ports[@]}"; do
        port=${ports[$i]}
        name=${names[$i]}
        if curl -s -f http://localhost:$port/health > /dev/null 2>&1; then
            echo -e "${GREEN}✓${NC} $name Service (http://localhost:$port): 可用"
        else
            echo -e "${RED}✗${NC} $name Service (http://localhost:$port): 不可用"
        fi
    done
}

# 函數：進入容器 shell
enter_shell() {
    if [ -z "$1" ]; then
        echo -e "${RED}錯誤: 請指定服務名稱${NC}"
        echo "範例: $0 shell postgres"
        exit 1
    fi

    echo -e "${BLUE}進入 $1 容器...${NC}"
    docker-compose exec "$1" sh
}

# 函數：顯示服務 URLs
show_urls() {
    echo -e "${BLUE}服務存取位址：${NC}"
    echo ""
    echo -e "${GREEN}API 服務：${NC}"
    echo "  API Gateway:        http://localhost"
    echo "  Auth Service:       http://localhost:3001"
    echo "  Product Service:    http://localhost:3002"
    echo "  Order Service:      http://localhost:3003"
    echo "  Payment Service:    http://localhost:3004"
    echo "  Notification:       http://localhost:3005"
    echo "  Audit Service:      http://localhost:3006"
    echo ""
    echo -e "${GREEN}管理介面：${NC}"
    echo "  RabbitMQ:           http://localhost:15672 (rabbitmq / rabbitmq_dev_password)"
    echo "  MinIO Console:      http://localhost:9001 (minio / minio_dev_password)"
    echo ""
    echo -e "${GREEN}資料庫連線：${NC}"
    echo "  PostgreSQL:         localhost:5432 (postgres / postgres_dev_password)"
    echo "  Redis:              localhost:6379 (password: redis_dev_password)"
    echo "  MongoDB:            localhost:27017 (mongo / mongo_dev_password)"
    echo ""
}

# 主程式
main() {
    check_docker

    case "${1:-help}" in
        start)
            start_services
            ;;
        stop)
            stop_services
            ;;
        restart)
            restart_services
            ;;
        status)
            show_status
            ;;
        logs)
            show_logs "$2"
            ;;
        build)
            rebuild_services
            ;;
        clean)
            clean_all
            ;;
        init)
            init_database
            ;;
        health)
            health_check
            ;;
        shell)
            enter_shell "$2"
            ;;
        help|--help|-h)
            show_usage
            ;;
        *)
            echo -e "${RED}錯誤: 未知的指令 '$1'${NC}"
            echo ""
            show_usage
            exit 1
            ;;
    esac
}

main "$@"
