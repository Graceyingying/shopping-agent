/**
 * File Upload Validation Middleware
 *
 * Provides file upload validation including type checking, size limits,
 * and magic-byte inspection to detect malicious content.
 *
 * Requirements:
 * - 3.4: Validate file type, size (≤ 5MB), and scan for malicious content
 */

import type { Request, Response, NextFunction } from 'express';

// ─── Types ────────────────────────────────────────────────────────────────────

/**
 * Options for configuring file upload validation.
 */
export interface FileUploadValidationOptions {
  /** Maximum allowed file size in bytes. Default: 5MB (5 * 1024 * 1024) */
  maxSizeBytes?: number;
  /** Allowed MIME types. Default: ['image/jpeg', 'image/png', 'image/webp'] */
  allowedMimeTypes?: string[];
}

/**
 * Result of a file validation operation.
 */
export interface FileValidationResult {
  valid: boolean;
  errors: FileValidationError[];
}

/**
 * A single file validation error.
 */
export interface FileValidationError {
  /** The field or aspect that failed validation */
  field: string;
  /** Human-readable description of the validation failure */
  message: string;
  /** Machine-readable error code */
  code: string;
}

/**
 * Represents an uploaded file (compatible with multer's Express.Multer.File shape).
 */
export interface FileInfo {
  /** Original filename as provided by the client */
  originalname: string;
  /** Declared MIME type from the client */
  mimetype: string;
  /** File size in bytes */
  size: number;
  /** Raw file content buffer */
  buffer: Buffer;
}

// ─── Constants ────────────────────────────────────────────────────────────────

/** Default maximum file size: 5MB */
const DEFAULT_MAX_SIZE_BYTES = 5 * 1024 * 1024;

/** Default allowed MIME types */
const DEFAULT_ALLOWED_MIME_TYPES: string[] = [
  'image/jpeg',
  'image/png',
  'image/webp',
];

/**
 * Magic byte signatures for known file types.
 * Each entry maps a detected MIME type to its byte signature.
 */
const MAGIC_BYTE_SIGNATURES: Array<{
  mimeType: string;
  bytes: (number | null)[];
  dangerous: boolean;
}> = [
  // JPEG: FF D8 FF
  {
    mimeType: 'image/jpeg',
    bytes: [0xff, 0xd8, 0xff],
    dangerous: false,
  },
  // PNG: 89 50 4E 47 0D 0A 1A 0A
  {
    mimeType: 'image/png',
    bytes: [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a],
    dangerous: false,
  },
  // WebP: RIFF????WEBP (bytes 0-3 = RIFF, bytes 8-11 = WEBP)
  // Handled separately due to wildcard bytes 4-7
  {
    mimeType: 'image/webp',
    bytes: [0x52, 0x49, 0x46, 0x46, null, null, null, null, 0x57, 0x45, 0x42, 0x50],
    dangerous: false,
  },
  // PDF: %PDF (25 50 44 46)
  {
    mimeType: 'application/pdf',
    bytes: [0x25, 0x50, 0x44, 0x46],
    dangerous: true,
  },
  // ZIP: PK\x03\x04 (50 4B 03 04)
  {
    mimeType: 'application/zip',
    bytes: [0x50, 0x4b, 0x03, 0x04],
    dangerous: true,
  },
  // EXE/PE: MZ (4D 5A)
  {
    mimeType: 'application/x-msdownload',
    bytes: [0x4d, 0x5a],
    dangerous: true,
  },
];

// ─── Core Validation Functions ────────────────────────────────────────────────

/**
 * Validates that a file's size does not exceed the maximum allowed size.
 *
 * @param size - File size in bytes
 * @param maxSizeBytes - Maximum allowed size in bytes
 * @returns A FileValidationError if the file is too large, or null if valid
 */
export function validateFileSize(
  size: number,
  maxSizeBytes: number,
): FileValidationError | null {
  if (size > maxSizeBytes) {
    const maxMB = (maxSizeBytes / (1024 * 1024)).toFixed(0);
    return {
      field: 'file.size',
      message: `檔案大小超過限制，最大允許 ${maxMB}MB`,
      code: 'FILE_TOO_LARGE',
    };
  }
  return null;
}

/**
 * Validates that a file's declared MIME type is in the allowed list.
 *
 * @param mimetype - Declared MIME type from the client
 * @param allowedMimeTypes - List of allowed MIME types
 * @returns A FileValidationError if the type is not allowed, or null if valid
 */
export function validateFileType(
  mimetype: string,
  allowedMimeTypes: string[],
): FileValidationError | null {
  if (!allowedMimeTypes.includes(mimetype)) {
    return {
      field: 'file.mimetype',
      message: `不允許的檔案類型 "${mimetype}"，允許的類型：${allowedMimeTypes.join(', ')}`,
      code: 'INVALID_FILE_TYPE',
    };
  }
  return null;
}

/**
 * Inspects the first bytes of a buffer to detect the actual file type.
 *
 * Detects JPEG, PNG, WebP, PDF, ZIP, and EXE/PE files by their magic bytes.
 *
 * @param buffer - File content buffer
 * @returns The detected MIME type string, or null if the type is unknown
 */
export function detectMagicBytes(buffer: Buffer): string | null {
  if (!buffer || buffer.length === 0) {
    return null;
  }

  for (const signature of MAGIC_BYTE_SIGNATURES) {
    const { mimeType, bytes } = signature;

    if (buffer.length < bytes.filter((b) => b !== null).length) {
      continue;
    }

    let matches = true;
    for (let i = 0; i < bytes.length; i++) {
      const expected = bytes[i];
      // null means wildcard — skip this byte
      if (expected === null) {
        continue;
      }
      if (i >= buffer.length || buffer[i] !== expected) {
        matches = false;
        break;
      }
    }

    if (matches) {
      return mimeType;
    }
  }

  return null;
}

/**
 * Validates that a file's actual content (via magic bytes) matches its declared MIME type.
 *
 * Also rejects files whose magic bytes indicate a known dangerous type (PDF, ZIP, EXE)
 * regardless of the declared MIME type.
 *
 * @param buffer - File content buffer
 * @param declaredMimeType - MIME type declared by the client
 * @returns A FileValidationError if the content is suspicious or dangerous, or null if valid
 */
export function validateMagicBytes(
  buffer: Buffer,
  declaredMimeType: string,
): FileValidationError | null {
  const detectedMimeType = detectMagicBytes(buffer);

  // If we detected a type, check if it's dangerous
  if (detectedMimeType !== null) {
    const signature = MAGIC_BYTE_SIGNATURES.find(
      (s) => s.mimeType === detectedMimeType,
    );

    if (signature?.dangerous) {
      return {
        field: 'file.content',
        message: '檔案內容包含危險的檔案類型，已被拒絕',
        code: 'MALICIOUS_CONTENT_DETECTED',
      };
    }

    // Detected a known safe type — verify it matches the declared type
    if (detectedMimeType !== declaredMimeType) {
      return {
        field: 'file.content',
        message: `檔案內容與宣告的類型不符：宣告為 "${declaredMimeType}"，實際偵測為 "${detectedMimeType}"`,
        code: 'MALICIOUS_CONTENT_DETECTED',
      };
    }
  }

  // Unknown type or matching type — pass through
  return null;
}

/**
 * Runs all file validations (size, type, magic bytes) and collects all errors.
 *
 * @param file - The uploaded file to validate
 * @param options - Optional validation configuration
 * @returns A FileValidationResult with valid=true and empty errors if all pass
 */
export function validateFile(
  file: FileInfo,
  options?: FileUploadValidationOptions,
): FileValidationResult {
  const maxSizeBytes = options?.maxSizeBytes ?? DEFAULT_MAX_SIZE_BYTES;
  const allowedMimeTypes = options?.allowedMimeTypes ?? DEFAULT_ALLOWED_MIME_TYPES;

  const errors: FileValidationError[] = [];

  const sizeError = validateFileSize(file.size, maxSizeBytes);
  if (sizeError) {
    errors.push(sizeError);
  }

  const typeError = validateFileType(file.mimetype, allowedMimeTypes);
  if (typeError) {
    errors.push(typeError);
  }

  const magicBytesError = validateMagicBytes(file.buffer, file.mimetype);
  if (magicBytesError) {
    errors.push(magicBytesError);
  }

  return {
    valid: errors.length === 0,
    errors,
  };
}

// ─── Express Middleware Factory ───────────────────────────────────────────────

/**
 * Creates an Express middleware that validates uploaded files.
 *
 * Expects `req.file` (single file from multer) or `req.files` (array or object
 * from multer). If no file is present, calls `next()` without error — file
 * presence is the responsibility of the route handler.
 *
 * Returns HTTP 400 with a structured error response when validation fails.
 *
 * @example
 * ```typescript
 * import multer from 'multer';
 * import { createFileUploadValidationMiddleware } from '@secure-shopping/shared';
 *
 * const upload = multer({ storage: multer.memoryStorage() });
 * const validateUpload = createFileUploadValidationMiddleware({
 *   maxSizeBytes: 5 * 1024 * 1024,
 *   allowedMimeTypes: ['image/jpeg', 'image/png', 'image/webp'],
 * });
 *
 * router.post('/upload', upload.single('image'), validateUpload, handler);
 * ```
 *
 * @param options - Optional validation configuration
 */
export function createFileUploadValidationMiddleware(
  options?: FileUploadValidationOptions,
) {
  return function fileUploadValidationMiddleware(
    req: Request,
    res: Response,
    next: NextFunction,
  ): void {
    // Collect all files from req.file and req.files (duck-typed for multer compatibility)
    const files: FileInfo[] = collectFiles(req);

    // No files present — file presence is the route handler's responsibility
    if (files.length === 0) {
      next();
      return;
    }

    // Validate all files and collect errors
    const allErrors: FileValidationError[] = [];
    for (const file of files) {
      const result = validateFile(file, options);
      allErrors.push(...result.errors);
    }

    if (allErrors.length > 0) {
      const requestId =
        (req.headers['x-request-id'] as string) || 'unknown';

      res.status(400).json({
        error: {
          code: 'FILE_VALIDATION_ERROR',
          message: '檔案驗證失敗，請檢查並修正以下問題',
          details: allErrors,
          timestamp: new Date().toISOString(),
          requestId,
        },
      });
      return;
    }

    next();
  };
}

// ─── Internal Helpers ─────────────────────────────────────────────────────────

/**
 * Collects uploaded files from req.file and req.files using duck-typing
 * to avoid a hard dependency on multer types.
 */
function collectFiles(req: Request): FileInfo[] {
  const files: FileInfo[] = [];

  // req.file — single file upload (multer .single())
  const reqFile = (req as Request & { file?: unknown }).file;
  if (isFileInfo(reqFile)) {
    files.push(reqFile);
  }

  // req.files — multiple file upload (multer .array() or .fields())
  const reqFiles = (req as Request & { files?: unknown }).files;
  if (Array.isArray(reqFiles)) {
    for (const f of reqFiles) {
      if (isFileInfo(f)) {
        files.push(f);
      }
    }
  } else if (reqFiles !== null && typeof reqFiles === 'object') {
    // multer .fields() returns Record<string, Express.Multer.File[]>
    for (const fieldFiles of Object.values(
      reqFiles as Record<string, unknown[]>,
    )) {
      if (Array.isArray(fieldFiles)) {
        for (const f of fieldFiles) {
          if (isFileInfo(f)) {
            files.push(f);
          }
        }
      }
    }
  }

  return files;
}

/**
 * Type guard that checks whether an unknown value has the shape of FileInfo.
 */
function isFileInfo(value: unknown): value is FileInfo {
  return (
    value !== null &&
    typeof value === 'object' &&
    typeof (value as FileInfo).originalname === 'string' &&
    typeof (value as FileInfo).mimetype === 'string' &&
    typeof (value as FileInfo).size === 'number' &&
    Buffer.isBuffer((value as FileInfo).buffer)
  );
}
