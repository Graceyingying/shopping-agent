#!/usr/bin/env node

/**
 * 環境變數設定輔助腳本
 *
 * 此腳本幫助開發者快速設定環境變數檔案
 */

const fs = require('fs');
const path = require('path');
const readline = require('readline');

const rl = readline.createInterface({
  input: process.stdin,
  output: process.stdout,
});

function question(query) {
  return new Promise((resolve) => rl.question(query, resolve));
}

async function main() {
  console.log('🚀 安全代購網站平台 - 環境變數設定助手\n');

  // 檢查是否已存在 .env 檔案
  const envPath = path.join(process.cwd(), '.env');
  if (fs.existsSync(envPath)) {
    const overwrite = await question(
      '⚠️  .env 檔案已存在。是否要覆蓋？(y/N): '
    );
    if (overwrite.toLowerCase() !== 'y') {
      console.log('❌ 已取消設定');
      rl.close();
      return;
    }
  }

  // 選擇環境
  console.log('\n請選擇環境類型：');
  console.log('1. 開發環境 (development)');
  console.log('2. 預發布環境 (staging)');
  console.log('3. 生產環境 (production)');

  const envChoice = await question('\n請輸入選項 (1-3): ');

  let templateFile;
  switch (envChoice) {
    case '1':
      templateFile = '.env.development';
      break;
    case '2':
      templateFile = '.env.staging';
      break;
    case '3':
      templateFile = '.env.production';
      break;
    default:
      console.log('❌ 無效的選項');
      rl.close();
      return;
  }

  // 複製模板檔案
  const templatePath = path.join(process.cwd(), templateFile);
  if (!fs.existsSync(templatePath)) {
    console.log(`❌ 找不到模板檔案: ${templateFile}`);
    rl.close();
    return;
  }

  fs.copyFileSync(templatePath, envPath);
  console.log(`\n✅ 已建立 .env 檔案（基於 ${templateFile}）`);

  // 提示需要更新的重要變數
  console.log('\n⚠️  請記得更新以下重要的環境變數：');
  console.log('  - DATABASE_URL (資料庫連線字串)');
  console.log('  - JWT_ACCESS_SECRET (JWT 存取密鑰)');
  console.log('  - JWT_REFRESH_SECRET (JWT 刷新密鑰)');
  console.log('  - SESSION_SECRET (Session 密鑰)');
  console.log('  - ENCRYPTION_KEY (加密金鑰)');

  if (envChoice === '3') {
    console.log('\n🔐 生產環境安全提醒：');
    console.log('  - 使用強密鑰（至少 32 個字元）');
    console.log('  - 啟用 HTTPS');
    console.log('  - 設定付款閘道為生產模式');
    console.log('  - 考慮使用密鑰管理服務（AWS Secrets Manager、Vault）');
  }

  console.log('\n📖 詳細說明請參考 ENV_SETUP.md 文件');
  console.log('💡 使用以下命令生成隨機密鑰：');
  console.log('   node -e "console.log(require(\'crypto\').randomBytes(32).toString(\'hex\'))"');

  rl.close();
}

main().catch((error) => {
  console.error('❌ 發生錯誤:', error.message);
  rl.close();
  process.exit(1);
});
