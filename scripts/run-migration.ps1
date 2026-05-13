# ============================================================================
# 資料庫遷移執行腳本
# 用於在 PowerShell 執行策略受限時執行 Prisma 遷移
#
# 使用 Push-Location / Pop-Location 取代 Set-Location，
# 確保腳本中途失敗時工作目錄能自動還原。
# ============================================================================

Write-Host "🚀 安全代購網站平台 - 資料庫遷移腳本" -ForegroundColor Cyan
Write-Host "============================================" -ForegroundColor Cyan
Write-Host ""

# 檢查是否在正確的目錄
if (-not (Test-Path "packages/shared/prisma/schema.prisma")) {
    Write-Host "❌ 錯誤：請在專案根目錄執行此腳本" -ForegroundColor Red
    Write-Host "   當前目錄：$(Get-Location)" -ForegroundColor Yellow
    exit 1
}

# 檢查 .env 檔案
if (-not (Test-Path "packages/shared/.env")) {
    Write-Host "❌ 錯誤：找不到 .env 檔案" -ForegroundColor Red
    Write-Host "   請先複製 .env.example 為 .env 並設定資料庫連線" -ForegroundColor Yellow
    Write-Host ""
    Write-Host "   執行：" -ForegroundColor Cyan
    Write-Host "   Copy-Item packages/shared/.env.example packages/shared/.env" -ForegroundColor White
    exit 1
}

# 讀取資料庫連線字串
$envContent = Get-Content "packages/shared/.env" -Raw
if ($envContent -match 'DATABASE_URL="([^"]+)"') {
    $databaseUrl = $matches[1]
    Write-Host "✅ 找到資料庫連線設定" -ForegroundColor Green

    if ($databaseUrl -match 'postgresql://([^:]+):([^@]+)@([^:]+):(\d+)/([^?]+)') {
        $dbUser     = $matches[1]
        $dbPassword = $matches[2]
        $dbHost     = $matches[3]
        $dbPort     = $matches[4]
        $dbName     = $matches[5]

        Write-Host "   主機: $dbHost" -ForegroundColor Gray
        Write-Host "   端口: $dbPort" -ForegroundColor Gray
        Write-Host "   資料庫: $dbName" -ForegroundColor Gray
        Write-Host "   使用者: $dbUser" -ForegroundColor Gray
    }
} else {
    Write-Host "❌ 錯誤：無法解析 DATABASE_URL" -ForegroundColor Red
    exit 1
}

Write-Host ""
Write-Host "選擇執行方式：" -ForegroundColor Cyan
Write-Host "  1. 使用 Prisma CLI（推薦）" -ForegroundColor White
Write-Host "  2. 手動執行 SQL" -ForegroundColor White
Write-Host "  3. 僅生成 Prisma Client" -ForegroundColor White
Write-Host "  4. 執行種子腳本" -ForegroundColor White
Write-Host "  5. 驗證資料庫 Schema" -ForegroundColor White
Write-Host "  6. 開啟 Prisma Studio" -ForegroundColor White
Write-Host ""

$choice = Read-Host "請選擇 (1-6)"

switch ($choice) {
    "1" {
        Write-Host ""
        Write-Host "📦 方法 1: 使用 Prisma CLI" -ForegroundColor Cyan
        Write-Host "============================================" -ForegroundColor Cyan
        Write-Host ""

        Write-Host "🔓 臨時允許 PowerShell 腳本執行..." -ForegroundColor Yellow
        Set-ExecutionPolicy -ExecutionPolicy RemoteSigned -Scope Process -Force

        Write-Host "📥 安裝依賴..." -ForegroundColor Yellow
        Push-Location "packages/shared"
        try {
            pnpm install
            Write-Host ""
            Write-Host "🔄 執行資料庫遷移..." -ForegroundColor Yellow
            pnpm prisma:migrate:dev
            Write-Host ""
            Write-Host "✅ 遷移完成！" -ForegroundColor Green
        } catch {
            Write-Host ""
            Write-Host "❌ 執行失敗：$_" -ForegroundColor Red
            Write-Host ""
            Write-Host "💡 建議：" -ForegroundColor Yellow
            Write-Host "   1. 檢查 PowerShell 執行策略" -ForegroundColor White
            Write-Host "   2. 嘗試使用方法 2（手動執行 SQL）" -ForegroundColor White
        } finally {
            Pop-Location
        }
    }

    "2" {
        Write-Host ""
        Write-Host "📝 方法 2: 手動執行 SQL" -ForegroundColor Cyan
        Write-Host "============================================" -ForegroundColor Cyan
        Write-Host ""

        $migrationFile = "packages/shared/prisma/migrations/20250111000000_init/migration.sql"

        if (-not (Test-Path $migrationFile)) {
            Write-Host "❌ 錯誤：找不到遷移檔案" -ForegroundColor Red
            Write-Host "   路徑：$migrationFile" -ForegroundColor Yellow
            exit 1
        }

        Write-Host "📄 遷移檔案：$migrationFile" -ForegroundColor Gray
        Write-Host ""
        Write-Host "請執行以下步驟：" -ForegroundColor Yellow
        Write-Host ""
        Write-Host "1. 連接到 PostgreSQL：" -ForegroundColor Cyan
        Write-Host "   psql -U $dbUser -h $dbHost -p $dbPort -d $dbName" -ForegroundColor White
        Write-Host ""
        Write-Host "2. 執行遷移 SQL：" -ForegroundColor Cyan
        Write-Host "   \i $migrationFile" -ForegroundColor White
        Write-Host ""
        Write-Host "3. 生成 Prisma Client：" -ForegroundColor Cyan
        Write-Host "   cd packages/shared" -ForegroundColor White
        Write-Host "   node node_modules/prisma/build/index.js generate" -ForegroundColor White
        Write-Host ""

        $openFile = Read-Host "是否開啟遷移檔案？(y/n)"
        if ($openFile -eq "y") {
            notepad $migrationFile
        }
    }

    "3" {
        Write-Host ""
        Write-Host "🔧 方法 3: 生成 Prisma Client" -ForegroundColor Cyan
        Write-Host "============================================" -ForegroundColor Cyan
        Write-Host ""

        Push-Location "packages/shared"
        try {
            Write-Host "📥 安裝依賴..." -ForegroundColor Yellow
            pnpm install
            Write-Host ""
            Write-Host "🔄 生成 Prisma Client..." -ForegroundColor Yellow

            if (Test-Path "node_modules/prisma/build/index.js") {
                node node_modules/prisma/build/index.js generate
            } else {
                Set-ExecutionPolicy -ExecutionPolicy RemoteSigned -Scope Process -Force
                pnpm prisma:generate
            }

            Write-Host ""
            Write-Host "✅ Prisma Client 生成完成！" -ForegroundColor Green
        } catch {
            Write-Host ""
            Write-Host "❌ 執行失敗：$_" -ForegroundColor Red
        } finally {
            Pop-Location
        }
    }

    "4" {
        Write-Host ""
        Write-Host "🌱 方法 4: 執行種子腳本" -ForegroundColor Cyan
        Write-Host "============================================" -ForegroundColor Cyan
        Write-Host ""

        Write-Host "⚠️  警告：這會建立測試資料" -ForegroundColor Yellow
        Write-Host "   如果在開發環境，會先清除現有資料" -ForegroundColor Yellow
        Write-Host ""

        $confirm = Read-Host "確定要繼續嗎？(y/n)"
        if ($confirm -ne "y") {
            Write-Host "❌ 已取消" -ForegroundColor Red
            exit 0
        }

        Push-Location "packages/shared"
        try {
            Write-Host ""
            Write-Host "📥 安裝依賴..." -ForegroundColor Yellow
            pnpm install
            Write-Host ""
            Write-Host "🌱 執行種子腳本..." -ForegroundColor Yellow

            if (Get-Command tsx -ErrorAction SilentlyContinue) {
                npx tsx prisma/seed.ts
            } else {
                Write-Host "   安裝 tsx..." -ForegroundColor Gray
                pnpm add -D tsx
                npx tsx prisma/seed.ts
            }

            Write-Host ""
            Write-Host "✅ 測試資料建立完成！" -ForegroundColor Green
            Write-Host ""
            Write-Host "🔑 測試帳號密碼: SecurePass123!" -ForegroundColor Cyan
            Write-Host "   - buyer1@example.com (買家)" -ForegroundColor White
            Write-Host "   - seller1@example.com (賣家)" -ForegroundColor White
            Write-Host "   - admin@example.com (管理員)" -ForegroundColor White
        } catch {
            Write-Host ""
            Write-Host "❌ 執行失敗：$_" -ForegroundColor Red
        } finally {
            Pop-Location
        }
    }

    "5" {
        Write-Host ""
        Write-Host "✔️  方法 5: 驗證資料庫 Schema" -ForegroundColor Cyan
        Write-Host "============================================" -ForegroundColor Cyan
        Write-Host ""

        $verifyScript = "scripts/verify-database-schema.sql"

        if (-not (Test-Path $verifyScript)) {
            Write-Host "❌ 錯誤：找不到驗證腳本" -ForegroundColor Red
            Write-Host "   路徑：$verifyScript" -ForegroundColor Yellow
            exit 1
        }

        Write-Host "請執行以下命令：" -ForegroundColor Yellow
        Write-Host ""
        Write-Host "psql -U $dbUser -h $dbHost -p $dbPort -d $dbName -f $verifyScript" -ForegroundColor White
        Write-Host ""

        $openFile = Read-Host "是否開啟驗證腳本？(y/n)"
        if ($openFile -eq "y") {
            notepad $verifyScript
        }
    }

    "6" {
        Write-Host ""
        Write-Host "🎨 方法 6: 開啟 Prisma Studio" -ForegroundColor Cyan
        Write-Host "============================================" -ForegroundColor Cyan
        Write-Host ""

        Push-Location "packages/shared"
        try {
            Write-Host "📥 安裝依賴..." -ForegroundColor Yellow
            pnpm install
            Write-Host ""
            Write-Host "🎨 啟動 Prisma Studio..." -ForegroundColor Yellow
            Write-Host "   瀏覽器將開啟 http://localhost:5555" -ForegroundColor Gray
            Write-Host ""
            Set-ExecutionPolicy -ExecutionPolicy RemoteSigned -Scope Process -Force
            pnpm prisma:studio
        } catch {
            Write-Host ""
            Write-Host "❌ 執行失敗：$_" -ForegroundColor Red
        } finally {
            Pop-Location
        }
    }

    default {
        Write-Host ""
        Write-Host "❌ 無效的選擇" -ForegroundColor Red
        exit 1
    }
}

Write-Host ""
Write-Host "============================================" -ForegroundColor Cyan
Write-Host "✨ 完成！" -ForegroundColor Green
Write-Host ""
