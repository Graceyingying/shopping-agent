/**
 * 共享套件主要導出
 */

// 環境變數配置
export * from './config/index.js';

// 資料庫
export * from './database/index.js';

// 快取 (Redis)
export {
  connectRedis,
  disconnectRedis,
  getRedisClient,
  checkRedisHealth,
  isRedisConnected,
  type RedisClientType,
  createSession,
  getSession,
  updateSession,
  updateSessionActivity,
  deleteSession,
  validateSession,
  getSessionTTL,
  refreshSessionTTL,
  deleteUserSessions,
  getUserSessions,
  hasSessionIpChanged,
  generateSessionId,
  generateCsrfToken,
  getSessionConfig,
  type SessionData,
} from './cache/index.js';

// 輸入驗證中介層 (排除衝突的 generateCsrfToken)
export {
  validateRequest,
  type ValidationTargets,
  type ValidationFieldError,
  type ValidationErrorResponse,
  z,
} from './middleware/index.js';

export * as authSchemas from './middleware/schemas/auth.schemas.js';

export {
  htmlSanitizationMiddleware,
  sanitizeHtmlContent,
  containsJavaScript,
  sanitizeInput,
} from './middleware/html.sanitizer.js';

export {
  createFileUploadValidationMiddleware,
  validateFileSize,
  validateFileType,
  detectMagicBytes,
  validateMagicBytes,
  validateFile,
  type FileUploadValidationOptions,
  type FileValidationResult,
  type FileValidationError,
  type FileInfo,
} from './middleware/file.upload.validator.js';

export {
  validateUrl,
  sanitizeUrl,
  urlSchema,
  createUrlValidationMiddleware,
  type UrlValidationOptions,
} from './middleware/url.validator.js';

export {
  csrfProtection,
  injectCsrfToken,
} from './middleware/csrf.middleware.js';

export {
  ipRateLimiter,
} from './middleware/rate.limiter.js';
