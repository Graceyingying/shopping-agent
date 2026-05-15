/**
 * 環境變數使用範例
 *
 * 此檔案展示如何在應用程式中正確使用環境變數配置
 */

import { getEnvConfig } from './env.validator.js';

/**
 * 範例：在應用程式啟動時載入配置
 */
export function initializeApp() {
  // 載入並驗證環境變數
  const config = getEnvConfig();

  console.log('應用程式配置：');
  console.log(`- 環境: ${config.NODE_ENV}`);
  console.log(`- 埠號: ${config.PORT}`);
  console.log(`- API URL: ${config.API_BASE_URL}`);
  console.log(`- 資料庫: ${config.DATABASE_HOST || '使用 DATABASE_URL'}`);
  console.log(`- Redis: ${config.REDIS_HOST}:${config.REDIS_PORT}`);

  return config;
}

/**
 * 範例：在服務中使用配置
 */
export class DatabaseService {
  private config = getEnvConfig();

  connect() {
    const {
      DATABASE_URL,
      DATABASE_SSL,
      DATABASE_POOL_MIN,
      DATABASE_POOL_MAX,
    } = this.config;

    console.log('連線到資料庫...');
    console.log(`- URL: ${DATABASE_URL}`);
    console.log(`- SSL: ${DATABASE_SSL}`);
    console.log(`- 連線池: ${DATABASE_POOL_MIN}-${DATABASE_POOL_MAX}`);

    // 實際的資料庫連線邏輯
    // ...
  }
}

/**
 * 範例：在中介層中使用配置
 */
export function createRateLimiter() {
  const config = getEnvConfig();

  return {
    windowMs: config.RATE_LIMIT_WINDOW_MS,
    maxRequests: config.RATE_LIMIT_MAX_REQUESTS,
    loginMax: config.RATE_LIMIT_LOGIN_MAX,
    orderMax: config.RATE_LIMIT_ORDER_MAX,
  };
}

/**
 * 範例：條件性功能啟用
 */
export function shouldEnableFeature(featureName: string): boolean {
  const config = getEnvConfig();

  switch (featureName) {
    case 'email-verification':
      return config.FEATURE_EMAIL_VERIFICATION;
    case 'two-factor-auth':
      return config.FEATURE_TWO_FACTOR_AUTH;
    case 'maintenance-mode':
      return config.FEATURE_MAINTENANCE_MODE;
    default:
      return false;
  }
}

/**
 * 範例：環境特定邏輯
 */
export function getLoggerConfig() {
  const config = getEnvConfig();

  return {
    level: config.LOG_LEVEL,
    format: config.LOG_FORMAT,
    // 開發環境使用 console，生產環境寫入檔案
    transports:
      config.NODE_ENV === 'development'
        ? ['console']
        : ['console', 'file'],
    filePath: config.LOG_FILE_PATH,
  };
}

/**
 * 範例：安全性配置
 */
export function getSecurityConfig() {
  const config = getEnvConfig();

  return {
    https: config.HTTPS_ENABLED,
    helmet: config.HELMET_ENABLED,
    csrf: config.CSRF_ENABLED,
    cors: {
      origin: config.CORS_ORIGIN.split(','),
      credentials: config.CORS_CREDENTIALS,
    },
    session: {
      secret: config.SESSION_SECRET,
      maxAge: config.SESSION_MAX_AGE,
      cookie: {
        secure: config.SESSION_COOKIE_SECURE,
        sameSite: config.SESSION_COOKIE_SAME_SITE,
        httpOnly: true,
      },
    },
  };
}
