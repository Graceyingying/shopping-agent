#!/bin/bash

# ============================================================================
# 資料庫遷移執行腳本
# 用於執行 Prisma 遷移和相關操作
# ============================================================================

set -e

# 顏色定義
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
CYAN='\033[0;36m'
GRAY='\033[0;37m'
NC='\033[0m' # No Color

echo -e "${CYAN}🚀 安全代購網站平台 - 資料庫遷移腳本${NC}"
echo -e "${CYAN}============================================${NC}"
echo ""

# 檢查是否在正確的目錄
if [ ! -f "packages/shared/prisma/schema.prisma" ]; then
    echo -e "${RED}❌ 錯誤：請在專案根目錄執行此腳本${NC}"
    echo -e "${YELLOW}   當前目錄：$(pwd)${NC}"
    exit 1
fi

# 檢查 .env 檔案
if [ ! -f "packages/shared/.env" ]; then
    echo -e "${RED}❌ 錯誤：找不到 .env 檔案${NC}"
    echo -e "${YELLOW}   請先複製 .env.example 為 .env 並設定資料庫連線${NC}"
    echo ""
    echo -e "${CYAN}   執行：${NC}"
    echo -e "${GRAY}   cp packages/shared/.env.example packages/shared/.env${NC}"
    exit 1
fi

# 讀取資料庫連線字串
DATABASE_URL=$(grep DATABASE_URL packages/shared/.env | cut -d '=' -f2 | tr -d '"')

if [ -z "$DATABASE_URL" ]; then
    echo -e "${RED}❌ 錯誤：無法讀取 DATABASE_URL${NC}"
    exit 1
fi

echo -e "${GREEN}✅ 找到資料庫連線設定${NC}"

# 解析連線字串
if [[ $DATABASE_URL =~ postgresql://([^:]+):([^@]+)@([^:]+):([0-9]+)/([^\?]+) ]]; then
    DB_USER="${BASH_REMATCH[1]}"
    DB_PASSWORD="${BASH_REMATCH[2]}"
    DB_HOST="${BASH_REMATCH[3]}"
    DB_PORT="${BASH_REMATCH[4]}"
    DB_NAME="${BASH_REMATCH[5]}"

    echo -e "${GRAY}   主機: $DB_HOST${NC}"
    echo -e "${GRAY}   端口: $DB_PORT${NC}"
    echo -e "${GRAY}   資料庫: $DB_NAME${NC}"
    echo -e "${GRAY}   使用者: $DB_USER${NC}"
fi

echo ""
echo -e "${CYAN}選擇執行方式：${NC}"
echo -e "${GRAY}  1. 使用 Prisma CLI（推薦）${NC}"
echo -e "${GRAY}  2. 手動執行 SQL${NC}"
echo -e "${GRAY}  3. 僅生成 Prisma Client${NC}"
echo -e "${GRAY}  4. 執行種子腳本${NC}"
echo -e "${GRAY}  5. 驗證資料庫 Schema${NC}"
echo -e "${GRAY}  6. 開啟 Prisma Studio${NC}"
echo ""

read -p "請選擇 (1-6): " choice

case $choice in
    1)
        echo ""
        echo -e "${CYAN}📦 方法 1: 使用 Prisma CLI${NC}"
        echo -e "${CYAN}============================================${NC}"
        echo ""

        cd packages/shared

        echo -e "${YELLOW}📥 安裝依賴...${NC}"
        pnpm install

        echo ""
        echo -e "${YELLOW}🔄 執行資料庫遷移...${NC}"
        pnpm prisma:migrate:dev

        echo ""
        echo -e "${GREEN}✅ 遷移完成！${NC}"

        cd ../..
        ;;

    2)
        echo ""
        echo -e "${CYAN}📝 方法 2: 手動執行 SQL${NC}"
        echo -e "${CYAN}============================================${NC}"
        echo ""

        MIGRATION_FILE="packages/shared/prisma/migrations/20250111000000_init/migration.sql"

        if [ ! -f "$MIGRATION_FILE" ]; then
            echo -e "${RED}❌ 錯誤：找不到遷移檔案${NC}"
            echo -e "${YELLOW}   路徑：$MIGRATION_FILE${NC}"
            exit 1
        fi

        echo -e "${GRAY}📄 遷移檔案：$MIGRATION_FILE${NC}"
        echo ""
        echo -e "${YELLOW}請執行以下步驟：${NC}"
        echo ""
        echo -e "${CYAN}1. 連接到 PostgreSQL：${NC}"
        echo -e "${GRAY}   psql -U $DB_USER -h $DB_HOST -p $DB_PORT -d $DB_NAME${NC}"
        echo ""
        echo -e "${CYAN}2. 執行遷移 SQL：${NC}"
        echo -e "${GRAY}   \\i $MIGRATION_FILE${NC}"
        echo ""
        echo -e "${CYAN}3. 生成 Prisma Client：${NC}"
        echo -e "${GRAY}   cd packages/shared${NC}"
        echo -e "${GRAY}   npx prisma generate${NC}"
        echo ""

        read -p "是否直接執行 SQL？(y/n): " execute
        if [ "$execute" = "y" ]; then
            echo ""
            echo -e "${YELLOW}🔄 執行 SQL...${NC}"
            PGPASSWORD=$DB_PASSWORD psql -U $DB_USER -h $DB_HOST -p $DB_PORT -d $DB_NAME -f $MIGRATION_FILE

            echo ""
            echo -e "${YELLOW}🔧 生成 Prisma Client...${NC}"
            cd packages/shared
            npx prisma generate
            cd ../..

            echo ""
            echo -e "${GREEN}✅ 完成！${NC}"
        fi
        ;;

    3)
        echo ""
        echo -e "${CYAN}🔧 方法 3: 生成 Prisma Client${NC}"
        echo -e "${CYAN}============================================${NC}"
        echo ""

        cd packages/shared

        echo -e "${YELLOW}📥 安裝依賴...${NC}"
        pnpm install

        echo ""
        echo -e "${YELLOW}🔄 生成 Prisma Client...${NC}"
        pnpm prisma:generate

        echo ""
        echo -e "${GREEN}✅ Prisma Client 生成完成！${NC}"

        cd ../..
        ;;

    4)
        echo ""
        echo -e "${CYAN}🌱 方法 4: 執行種子腳本${NC}"
        echo -e "${CYAN}============================================${NC}"
        echo ""

        echo -e "${YELLOW}⚠️  警告：這會建立測試資料${NC}"
        echo -e "${YELLOW}   如果在開發環境，會先清除現有資料${NC}"
        echo ""

        read -p "確定要繼續嗎？(y/n): " confirm
        if [ "$confirm" != "y" ]; then
            echo -e "${RED}❌ 已取消${NC}"
            exit 0
        fi

        cd packages/shared

        echo ""
        echo -e "${YELLOW}📥 安裝依賴...${NC}"
        pnpm install

        # 安裝 bcrypt 如果還沒安裝
        if ! pnpm list bcrypt &> /dev/null; then
            echo -e "${YELLOW}   安裝 bcrypt...${NC}"
            pnpm add bcrypt
            pnpm add -D @types/bcrypt
        fi

        # 安裝 tsx 如果還沒安裝
        if ! command -v tsx &> /dev/null; then
            echo -e "${YELLOW}   安裝 tsx...${NC}"
            pnpm add -D tsx
        fi

        echo ""
        echo -e "${YELLOW}🌱 執行種子腳本...${NC}"
        npx tsx prisma/seed.ts

        echo ""
        echo -e "${GREEN}✅ 測試資料建立完成！${NC}"
        echo ""
        echo -e "${CYAN}🔑 測試帳號密碼: SecurePass123!${NC}"
        echo -e "${GRAY}   - buyer1@example.com (買家)${NC}"
        echo -e "${GRAY}   - seller1@example.com (賣家)${NC}"
        echo -e "${GRAY}   - admin@example.com (管理員)${NC}"

        cd ../..
        ;;

    5)
        echo ""
        echo -e "${CYAN}✔️  方法 5: 驗證資料庫 Schema${NC}"
        echo -e "${CYAN}============================================${NC}"
        echo ""

        VERIFY_SCRIPT="scripts/verify-database-schema.sql"

        if [ ! -f "$VERIFY_SCRIPT" ]; then
            echo -e "${RED}❌ 錯誤：找不到驗證腳本${NC}"
            echo -e "${YELLOW}   路徑：$VERIFY_SCRIPT${NC}"
            exit 1
        fi

        echo -e "${YELLOW}🔄 執行驗證腳本...${NC}"
        PGPASSWORD=$DB_PASSWORD psql -U $DB_USER -h $DB_HOST -p $DB_PORT -d $DB_NAME -f $VERIFY_SCRIPT

        echo ""
        echo -e "${GREEN}✅ 驗證完成！${NC}"
        ;;

    6)
        echo ""
        echo -e "${CYAN}🎨 方法 6: 開啟 Prisma Studio${NC}"
        echo -e "${CYAN}============================================${NC}"
        echo ""

        cd packages/shared

        echo -e "${YELLOW}📥 安裝依賴...${NC}"
        pnpm install

        echo ""
        echo -e "${YELLOW}🎨 啟動 Prisma Studio...${NC}"
        echo -e "${GRAY}   瀏覽器將開啟 http://localhost:5555${NC}"
        echo ""

        pnpm prisma:studio

        cd ../..
        ;;

    *)
        echo ""
        echo -e "${RED}❌ 無效的選擇${NC}"
        exit 1
        ;;
esac

echo ""
echo -e "${CYAN}============================================${NC}"
echo -e "${GREEN}✨ 完成！${NC}"
echo ""
