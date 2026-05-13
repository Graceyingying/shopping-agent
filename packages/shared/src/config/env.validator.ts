/**
 * 環境變數驗證器
 *
 * 此模組負責驗證所有必要的環境變數是否已設定且格式正確
 * 在應用程式啟動時執行驗證，確保配置完整性
 */

import { z } from 'zod';

/**
 * 環境變數 Schema 定義
 */
const envSchema = z.object({
  // 環境設定
  NODE_ENV: z.enum(['development', 'test', 'staging', 'production']),
  PORT: z.string().regex(/^\d+$/).transform(Number),
  API_BASE_URL: z.string().url(),

  // 資料庫設定
  DATABASE_URL: z.string().min(1),
  DATABASE_HOST: z.string().optional(),
  DATABASE_PORT: z.string().regex(/^\d+$/).transform(Number).optional(),
  DATABASE_NAME: z.string().optional(),
  DATABASE_USER: z.string().optional(),
  DATABASE_PASSWORD: z.string().optional(),
  DATABASE_SSL: z.string().transform((val) => val === 'true'),
  DATABASE_POOL_MIN: z.string().regex(/^\d+$/).transform(Number).default('2'),
  DATABASE_POOL_MAX: z.string().regex(/^\d+$/).transform(Number).default('10'),

  // Redis 設定
  REDIS_HOST: z.string().min(1),
  REDIS_PORT: z.string().regex(/^\d+$/).transform(Number),
  REDIS_PASSWORD: z.string().optional(),
  REDIS_DB: z.string().regex(/^\d+$/).transform(Number).default('0'),
  REDIS_TLS: z.string().transform((val) => val === 'true').default('false'),

  // MongoDB 設定
  MONGODB_URI: z.string().min(1),
  MONGODB_DATABASE: z.string().min(1),

  // JWT 設定
  JWT_ACCESS_SECRET: z.string().min(32, 'JWT Access Secret 必須至少 32 個字元'),
  JWT_REFRESH_SECRET: z.string().min(32, 'JWT Refresh Secret 必須至少 32 個字元'),
  JWT_ACCESS_EXPIRES_IN: z.string().default('15m'),
  JWT_REFRESH_EXPIRES_IN: z.string().default('7d'),

  // Session 設定
  SESSION_SECRET: z.string().min(32, 'Session Secret 必須至少 32 個字元'),
  SESSION_MAX_AGE: z.string().regex(/^\d+$/).transform(Number).default('1800000'),
  SESSION_COOKIE_SECURE: z.string().transform((val) => val === 'true'),
  SESSION_COOKIE_SAME_SITE: z.enum(['strict', 'lax', 'none']).default('lax'),

  // 加密設定
  ENCRYPTION_KEY: z.string().length(32, 'Encryption Key 必須正好 32 個字元'),
  ENCRYPTION_ALGORITHM: z.string().default('aes-256-gcm'),
  BCRYPT_ROUNDS: z.string().regex(/^\d+$/).transform(Number).default('12'),

  // CORS 設定
  CORS_ORIGIN: z.string().min(1),
  CORS_CREDENTIALS: z.string().transform((val) => val === 'true').default('true'),

  // 速率限制設定
  RATE_LIMIT_WINDOW_MS: z.string().regex(/^\d+$/).transform(Number).default('60000'),
  RATE_LIMIT_MAX_REQUESTS: z.string().regex(/^\d+$/).transform(Number).default('100'),
  RATE_LIMIT_LOGIN_MAX: z.string().regex(/^\d+$/).transform(Number).default('5'),
  RATE_LIMIT_ORDER_MAX: z.string().regex(/^\d+$/).transform(Number).default('10'),

  // 檔案上傳設定
  FILE_UPLOAD_MAX_SIZE: z.string().regex(/^\d+$/).transform(Number).default('5242880'),
  FILE_UPLOAD_ALLOWED_TYPES: z.string().default('image/jpeg,image/png,image/webp'),

  // S3/MinIO 設定
  S3_ENDPOINT: z.string().optional(),
  S3_REGION: z.string().default('us-east-1'),
  S3_BUCKET: z.string().min(1),
  S3_ACCESS_KEY_ID: z.string().min(1),
  S3_SECRET_ACCESS_KEY: z.string().min(1),
  S3_USE_SSL: z.string().transform((val) => val === 'true').default('false'),

  // 付款閘道設定 - Stripe
  STRIPE_PUBLIC_KEY: z.string().optional(),
  STRIPE_SECRET_KEY: z.string().optional(),
  STRIPE_WEBHOOK_SECRET: z.string().optional(),

  // 付款閘道設定 - PayPal
  PAYPAL_MODE: z.enum(['sandbox', 'live']).optional(),
  PAYPAL_CLIENT_ID: z.string().optional(),
  PAYPAL_CLIENT_SECRET: z.string().optional(),
  PAYPAL_WEBHOOK_ID: z.string().optional(),

  // 付款閘道設定 - ECPay
  ECPAY_MERCHANT_ID: z.string().optional(),
  ECPAY_HASH_KEY: z.string().optional(),
  ECPAY_HASH_IV: z.string().optional(),
  ECPAY_MODE: z.enum(['test', 'production']).optional(),

  // 付款閘道設定 - NewebPay
  NEWEBPAY_MERCHANT_ID: z.string().optional(),
  NEWEBPAY_HASH_KEY: z.string().optional(),
  NEWEBPAY_HASH_IV: z.string().optional(),
  NEWEBPAY_MODE: z.enum(['test', 'production']).optional(),

  // 付款閘道設定 - LINE Pay
  LINEPAY_CHANNEL_ID: z.string().optional(),
  LINEPAY_CHANNEL_SECRET: z.string().optional(),
  LINEPAY_MODE: z.enum(['sandbox', 'production']).optional(),

  // 付款閘道設定 - Apple Pay
  APPLEPAY_MERCHANT_ID: z.string().optional(),
  APPLEPAY_MERCHANT_DOMAIN: z.string().optional(),
  APPLEPAY_CERTIFICATE_PATH: z.string().optional(),
  APPLEPAY_KEY_PATH: z.string().optional(),

  // Email 服務設定 - SendGrid
  SENDGRID_API_KEY: z.string().optional(),
  SENDGRID_FROM_EMAIL: z.string().email().optional(),
  SENDGRID_FROM_NAME: z.string().optional(),

  // Email 服務設定 - AWS SES
  AWS_SES_REGION: z.string().optional(),
  AWS_SES_ACCESS_KEY_ID: z.string().optional(),
  AWS_SES_SECRET_ACCESS_KEY: z.string().optional(),
  AWS_SES_FROM_EMAIL: z.string().email().optional(),

  // RabbitMQ 設定
  RABBITMQ_URL: z.string().min(1),
  RABBITMQ_EXCHANGE: z.string().default('shopping_agent_exchange'),
  RABBITMQ_QUEUE_NOTIFICATIONS: z.string().default('notifications_queue'),
  RABBITMQ_QUEUE_AUDIT: z.string().default('audit_queue'),
  RABBITMQ_QUEUE_PAYMENTS: z.string().default('payments_queue'),

  // 日誌設定
  LOG_LEVEL: z.enum(['error', 'warn', 'info', 'debug']).default('info'),
  LOG_FORMAT: z.enum(['json', 'pretty']).default('json'),
  LOG_FILE_PATH: z.string().optional(),
  LOG_MAX_FILES: z.string().regex(/^\d+$/).transform(Number).optional(),
  LOG_MAX_SIZE: z.string().optional(),

  // 監控設定
  SENTRY_DSN: z.string().optional(),
  SENTRY_ENVIRONMENT: z.string().optional(),
  SENTRY_TRACES_SAMPLE_RATE: z.string().regex(/^0(\.\d+)?$|^1(\.0+)?$/).transform(Number).optional(),

  // 安全設定
  HTTPS_ENABLED: z.string().transform((val) => val === 'true').default('false'),
  HELMET_ENABLED: z.string().transform((val) => val === 'true').default('true'),
  CSRF_ENABLED: z.string().transform((val) => val === 'true').default('true'),

  // 備份設定
  BACKUP_ENABLED: z.string().transform((val) => val === 'true').default('true'),
  BACKUP_SCHEDULE: z.string().optional(),
  BACKUP_RETENTION_DAYS: z.string().regex(/^\d+$/).transform(Number).optional(),
  BACKUP_S3_BUCKET: z.string().optional(),

  // 功能開關
  FEATURE_EMAIL_VERIFICATION: z.string().transform((val) => val === 'true').default('true'),
  FEATURE_TWO_FACTOR_AUTH: z.string().transform((val) => val === 'true').default('false'),
  FEATURE_MAINTENANCE_MODE: z.string().transform((val) => val === 'true').default('false'),
});

/**
 * 環境變數類型定義
 */
export type EnvConfig = z.infer<typeof envSchema>;

/**
 * 驗證環境變數
 *
 * @param env - 環境變數物件 (預設為 process.env)
 * @returns 驗證後的環境變數配置
 * @throws {Error} 當環境變數驗證失敗時拋出錯誤
 */
export function validateEnv(env: NodeJS.ProcessEnv = process.env): EnvConfig {
  try {
    const validated = envSchema.parse(env);
    return validated;
  } catch (error) {
    if (error instanceof z.ZodError) {
      const errorMessages = error.errors.map((err) => {
        const path = err.path.join('.');
        return `  - ${path}: ${err.message}`;
      });

      console.error('❌ 環境變數驗證失敗：\n');
      console.error(errorMessages.join('\n'));
      console.error('\n請檢查 .env 檔案並確保所有必要的環境變數都已正確設定。');
      console.error('參考 .env.example 檔案查看所有可用的環境變數。\n');

      throw new Error('環境變數驗證失敗');
    }
    throw error;
  }
}

/**
 * 檢查生產環境的安全性設定
 *
 * @param config - 環境變數配置
 * @throws {Error} 當生產環境配置不安全時拋出錯誤
 */
export function validateProductionSecurity(config: EnvConfig): void {
  if (config.NODE_ENV !== 'production') {
    return;
  }

  const warnings: string[] = [];

  // 檢查是否使用預設或弱密鑰
  const weakSecrets = [
    'dev-',
    'test-',
    'staging-',
    'change-this',
    'your-',
    'secret',
    'password',
  ];

  const secretFields = [
    'JWT_ACCESS_SECRET',
    'JWT_REFRESH_SECRET',
    'SESSION_SECRET',
    'ENCRYPTION_KEY',
  ];

  secretFields.forEach((field) => {
    const value = config[field as keyof EnvConfig] as string;
    if (weakSecrets.some((weak) => value.toLowerCase().includes(weak))) {
      warnings.push(`${field} 似乎使用了弱密鑰或預設值`);
    }
  });

  // 檢查 HTTPS 設定
  if (!config.HTTPS_ENABLED) {
    warnings.push('生產環境應該啟用 HTTPS');
  }

  // 檢查 Cookie 安全設定
  if (!config.SESSION_COOKIE_SECURE) {
    warnings.push('生產環境應該啟用 SESSION_COOKIE_SECURE');
  }

  // 檢查付款閘道模式
  if (config.PAYPAL_MODE === 'sandbox') {
    warnings.push('PayPal 仍在使用 sandbox 模式');
  }

  if (config.ECPAY_MODE === 'test') {
    warnings.push('ECPay 仍在使用 test 模式');
  }

  if (config.NEWEBPAY_MODE === 'test') {
    warnings.push('NewebPay 仍在使用 test 模式');
  }

  if (config.LINEPAY_MODE === 'sandbox') {
    warnings.push('LINE Pay 仍在使用 sandbox 模式');
  }

  if (warnings.length > 0) {
    console.warn('⚠️  生產環境安全性警告：\n');
    warnings.forEach((warning) => console.warn(`  - ${warning}`));
    console.warn('\n請檢查並更新生產環境配置以確保安全性。\n');

    // 在生產環境中，安全性警告應該導致啟動失敗
    throw new Error('生產環境配置不符合安全性要求');
  }
}

/**
 * 載入並驗證環境變數
 *
 * 此函式應該在應用程式啟動時最早執行
 *
 * @returns 驗證後的環境變數配置
 */
export function loadEnv(): EnvConfig {
  console.log('🔍 正在驗證環境變數...');

  const config = validateEnv();

  console.log(`✅ 環境變數驗證成功 (環境: ${config.NODE_ENV})`);

  // 在生產環境中執行額外的安全性檢查
  if (config.NODE_ENV === 'production') {
    validateProductionSecurity(config);
    console.log('✅ 生產環境安全性檢查通過');
  }

  return config;
}

/**
 * 取得環境變數配置的單例
 */
let cachedConfig: EnvConfig | null = null;

export function getEnvConfig(): EnvConfig {
  if (!cachedConfig) {
    cachedConfig = loadEnv();
  }
  return cachedConfig;
}
