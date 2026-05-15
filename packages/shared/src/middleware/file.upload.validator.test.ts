/**
 * Tests for File Upload Validation
 *
 * // Feature: secure-shopping-agent-platform, Property 18: 檔案上傳驗證
 *
 * Requirements:
 * - 3.4: Validate file type, size (≤ 5MB), and scan for malicious content
 *
 * **Validates: Requirement 3.4**
 */

import * as fc from 'fast-check';
import type { Request, Response, NextFunction } from 'express';
import {
  validateFileSize,
  validateFileType,
  detectMagicBytes,
  validateMagicBytes,
  validateFile,
  createFileUploadValidationMiddleware,
  FileInfo,
} from './file.upload.validator.js';

// ─── Helpers ──────────────────────────────────────────────────────────────────

/** Build a minimal JPEG buffer (starts with FF D8 FF) */
function makeJpegBuffer(extraBytes = 10): Buffer {
  const buf = Buffer.alloc(3 + extraBytes);
  buf[0] = 0xff;
  buf[1] = 0xd8;
  buf[2] = 0xff;
  return buf;
}

/** Build a minimal PNG buffer (starts with 89 50 4E 47 0D 0A 1A 0A) */
function makePngBuffer(extraBytes = 10): Buffer {
  const buf = Buffer.alloc(8 + extraBytes);
  buf[0] = 0x89;
  buf[1] = 0x50;
  buf[2] = 0x4e;
  buf[3] = 0x47;
  buf[4] = 0x0d;
  buf[5] = 0x0a;
  buf[6] = 0x1a;
  buf[7] = 0x0a;
  return buf;
}

/** Build a minimal WebP buffer (RIFF????WEBP) */
function makeWebpBuffer(): Buffer {
  const buf = Buffer.alloc(12);
  buf[0] = 0x52; // R
  buf[1] = 0x49; // I
  buf[2] = 0x46; // F
  buf[3] = 0x46; // F
  // bytes 4-7 are file size (wildcard)
  buf[8] = 0x57;  // W
  buf[9] = 0x45;  // E
  buf[10] = 0x42; // B
  buf[11] = 0x50; // P
  return buf;
}

/** Build a PDF buffer (%PDF = 25 50 44 46) */
function makePdfBuffer(): Buffer {
  const buf = Buffer.alloc(8);
  buf[0] = 0x25; // %
  buf[1] = 0x50; // P
  buf[2] = 0x44; // D
  buf[3] = 0x46; // F
  return buf;
}

/** Build a ZIP buffer (PK\x03\x04 = 50 4B 03 04) */
function makeZipBuffer(): Buffer {
  const buf = Buffer.alloc(8);
  buf[0] = 0x50;
  buf[1] = 0x4b;
  buf[2] = 0x03;
  buf[3] = 0x04;
  return buf;
}

/** Build an EXE/PE buffer (MZ = 4D 5A) */
function makeExeBuffer(): Buffer {
  const buf = Buffer.alloc(8);
  buf[0] = 0x4d; // M
  buf[1] = 0x5a; // Z
  return buf;
}

/** Build a FileInfo object */
function makeFileInfo(overrides: Partial<FileInfo> = {}): FileInfo {
  return {
    originalname: 'test.jpg',
    mimetype: 'image/jpeg',
    size: 1024,
    buffer: makeJpegBuffer(),
    ...overrides,
  };
}

/** Build a mock Express Request */
function makeReq(file?: unknown, files?: unknown): Request {
  return {
    headers: { 'x-request-id': 'test-req-id' },
    file,
    files,
  } as unknown as Request;
}

interface ResMock {
  res: Response;
  statusCode: () => number;
  body: () => unknown;
}

function makeRes(): ResMock {
  let _statusCode = 200;
  let _body: unknown = undefined;

  const res = {
    status(code: number) {
      _statusCode = code;
      return res;
    },
    json(data: unknown) {
      _body = data;
      return res;
    },
  } as unknown as Response;

  return { res, statusCode: () => _statusCode, body: () => _body };
}

const noopNext: NextFunction = jest.fn();

// ─── validateFileSize Unit Tests ──────────────────────────────────────────────

describe('validateFileSize', () => {
  const MAX = 5 * 1024 * 1024; // 5MB

  it('returns null for a file well within the limit', () => {
    expect(validateFileSize(1024, MAX)).toBeNull();
  });

  it('returns null for a file exactly at the limit', () => {
    expect(validateFileSize(MAX, MAX)).toBeNull();
  });

  it('returns an error for a file one byte over the limit', () => {
    const error = validateFileSize(MAX + 1, MAX);
    expect(error).not.toBeNull();
    expect(error?.code).toBe('FILE_TOO_LARGE');
    expect(error?.field).toBe('file.size');
  });

  it('returns an error for a file significantly over the limit', () => {
    const error = validateFileSize(10 * 1024 * 1024, MAX);
    expect(error).not.toBeNull();
    expect(error?.code).toBe('FILE_TOO_LARGE');
  });

  it('returns null for size 0', () => {
    expect(validateFileSize(0, MAX)).toBeNull();
  });
});

// ─── validateFileType Unit Tests ──────────────────────────────────────────────

describe('validateFileType', () => {
  const ALLOWED = ['image/jpeg', 'image/png', 'image/webp'];

  it('returns null for an allowed MIME type (jpeg)', () => {
    expect(validateFileType('image/jpeg', ALLOWED)).toBeNull();
  });

  it('returns null for an allowed MIME type (png)', () => {
    expect(validateFileType('image/png', ALLOWED)).toBeNull();
  });

  it('returns null for an allowed MIME type (webp)', () => {
    expect(validateFileType('image/webp', ALLOWED)).toBeNull();
  });

  it('returns an error for a disallowed MIME type', () => {
    const error = validateFileType('application/pdf', ALLOWED);
    expect(error).not.toBeNull();
    expect(error?.code).toBe('INVALID_FILE_TYPE');
    expect(error?.field).toBe('file.mimetype');
  });

  it('returns an error for an empty MIME type', () => {
    const error = validateFileType('', ALLOWED);
    expect(error).not.toBeNull();
    expect(error?.code).toBe('INVALID_FILE_TYPE');
  });

  it('is case-sensitive (IMAGE/JPEG is not allowed)', () => {
    const error = validateFileType('IMAGE/JPEG', ALLOWED);
    expect(error).not.toBeNull();
    expect(error?.code).toBe('INVALID_FILE_TYPE');
  });

  it('returns null when the allowed list contains the exact type', () => {
    expect(validateFileType('application/pdf', ['application/pdf'])).toBeNull();
  });
});

// ─── detectMagicBytes Unit Tests ──────────────────────────────────────────────

describe('detectMagicBytes', () => {
  it('detects JPEG from magic bytes', () => {
    expect(detectMagicBytes(makeJpegBuffer())).toBe('image/jpeg');
  });

  it('detects PNG from magic bytes', () => {
    expect(detectMagicBytes(makePngBuffer())).toBe('image/png');
  });

  it('detects WebP from magic bytes', () => {
    expect(detectMagicBytes(makeWebpBuffer())).toBe('image/webp');
  });

  it('detects PDF from magic bytes', () => {
    expect(detectMagicBytes(makePdfBuffer())).toBe('application/pdf');
  });

  it('detects ZIP from magic bytes', () => {
    expect(detectMagicBytes(makeZipBuffer())).toBe('application/zip');
  });

  it('detects EXE/PE from magic bytes', () => {
    expect(detectMagicBytes(makeExeBuffer())).toBe('application/x-msdownload');
  });

  it('returns null for an unknown buffer', () => {
    const buf = Buffer.from([0x00, 0x01, 0x02, 0x03]);
    expect(detectMagicBytes(buf)).toBeNull();
  });

  it('returns null for an empty buffer', () => {
    expect(detectMagicBytes(Buffer.alloc(0))).toBeNull();
  });

  it('returns null for a plain text buffer', () => {
    const buf = Buffer.from('Hello, world!', 'utf8');
    expect(detectMagicBytes(buf)).toBeNull();
  });
});

// ─── validateMagicBytes Unit Tests ────────────────────────────────────────────

describe('validateMagicBytes', () => {
  it('returns null when declared type matches actual JPEG content', () => {
    expect(validateMagicBytes(makeJpegBuffer(), 'image/jpeg')).toBeNull();
  });

  it('returns null when declared type matches actual PNG content', () => {
    expect(validateMagicBytes(makePngBuffer(), 'image/png')).toBeNull();
  });

  it('returns null when declared type matches actual WebP content', () => {
    expect(validateMagicBytes(makeWebpBuffer(), 'image/webp')).toBeNull();
  });

  it('returns an error when declared type mismatches actual content', () => {
    // Buffer is actually JPEG but declared as PNG
    const error = validateMagicBytes(makeJpegBuffer(), 'image/png');
    expect(error).not.toBeNull();
    expect(error?.code).toBe('MALICIOUS_CONTENT_DETECTED');
  });

  it('returns an error for a PDF buffer regardless of declared type', () => {
    const error = validateMagicBytes(makePdfBuffer(), 'image/jpeg');
    expect(error).not.toBeNull();
    expect(error?.code).toBe('MALICIOUS_CONTENT_DETECTED');
  });

  it('returns an error for a ZIP buffer regardless of declared type', () => {
    const error = validateMagicBytes(makeZipBuffer(), 'image/png');
    expect(error).not.toBeNull();
    expect(error?.code).toBe('MALICIOUS_CONTENT_DETECTED');
  });

  it('returns an error for an EXE buffer regardless of declared type', () => {
    const error = validateMagicBytes(makeExeBuffer(), 'image/webp');
    expect(error).not.toBeNull();
    expect(error?.code).toBe('MALICIOUS_CONTENT_DETECTED');
  });

  it('returns null for an unknown buffer type (cannot determine danger)', () => {
    const buf = Buffer.from([0x00, 0x01, 0x02, 0x03]);
    expect(validateMagicBytes(buf, 'image/jpeg')).toBeNull();
  });
});

// ─── validateFile Unit Tests ──────────────────────────────────────────────────

describe('validateFile', () => {
  it('returns valid=true and empty errors for a valid JPEG file', () => {
    const file = makeFileInfo();
    const result = validateFile(file);
    expect(result.valid).toBe(true);
    expect(result.errors).toHaveLength(0);
  });

  it('returns valid=false with FILE_TOO_LARGE error when file is too large', () => {
    const file = makeFileInfo({ size: 10 * 1024 * 1024 });
    const result = validateFile(file);
    expect(result.valid).toBe(false);
    expect(result.errors.some((e) => e.code === 'FILE_TOO_LARGE')).toBe(true);
  });

  it('returns valid=false with INVALID_FILE_TYPE error for disallowed type', () => {
    const file = makeFileInfo({
      mimetype: 'application/pdf',
      buffer: makePdfBuffer(),
    });
    const result = validateFile(file);
    expect(result.valid).toBe(false);
    expect(result.errors.some((e) => e.code === 'INVALID_FILE_TYPE')).toBe(true);
  });

  it('returns valid=false with MALICIOUS_CONTENT_DETECTED for mismatched magic bytes', () => {
    // Declared as PNG but buffer is JPEG
    const file = makeFileInfo({ mimetype: 'image/png', buffer: makeJpegBuffer() });
    const result = validateFile(file);
    expect(result.valid).toBe(false);
    expect(
      result.errors.some((e) => e.code === 'MALICIOUS_CONTENT_DETECTED'),
    ).toBe(true);
  });

  it('returns valid=false with MALICIOUS_CONTENT_DETECTED for dangerous file type', () => {
    const file = makeFileInfo({ mimetype: 'image/jpeg', buffer: makeExeBuffer() });
    const result = validateFile(file);
    expect(result.valid).toBe(false);
    expect(
      result.errors.some((e) => e.code === 'MALICIOUS_CONTENT_DETECTED'),
    ).toBe(true);
  });

  it('collects multiple errors when multiple validations fail', () => {
    // Too large AND wrong type AND dangerous content
    const file = makeFileInfo({
      size: 10 * 1024 * 1024,
      mimetype: 'application/pdf',
      buffer: makePdfBuffer(),
    });
    const result = validateFile(file);
    expect(result.valid).toBe(false);
    expect(result.errors.length).toBeGreaterThanOrEqual(2);
  });

  it('respects custom maxSizeBytes option', () => {
    const file = makeFileInfo({ size: 1024 });
    // Custom limit of 512 bytes
    const result = validateFile(file, { maxSizeBytes: 512 });
    expect(result.valid).toBe(false);
    expect(result.errors.some((e) => e.code === 'FILE_TOO_LARGE')).toBe(true);
  });

  it('respects custom allowedMimeTypes option', () => {
    const file = makeFileInfo({
      mimetype: 'application/pdf',
      buffer: makePdfBuffer(),
    });
    // Allow PDF explicitly
    const result = validateFile(file, {
      allowedMimeTypes: ['application/pdf'],
    });
    // PDF is still dangerous via magic bytes
    expect(result.valid).toBe(false);
    expect(result.errors.some((e) => e.code === 'INVALID_FILE_TYPE')).toBe(false);
    expect(
      result.errors.some((e) => e.code === 'MALICIOUS_CONTENT_DETECTED'),
    ).toBe(true);
  });
});

// ─── Middleware Unit Tests ────────────────────────────────────────────────────

describe('createFileUploadValidationMiddleware', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('calls next() when no file is present', () => {
    const middleware = createFileUploadValidationMiddleware();
    const req = makeReq(undefined, undefined);
    const mock = makeRes();

    middleware(req, mock.res, noopNext);

    expect(noopNext).toHaveBeenCalledTimes(1);
    expect(mock.statusCode()).toBe(200);
  });

  it('calls next() for a valid single file (req.file)', () => {
    const middleware = createFileUploadValidationMiddleware();
    const req = makeReq(makeFileInfo());
    const mock = makeRes();

    middleware(req, mock.res, noopNext);

    expect(noopNext).toHaveBeenCalledTimes(1);
  });

  it('calls next() for a valid file array (req.files)', () => {
    const middleware = createFileUploadValidationMiddleware();
    const req = makeReq(undefined, [makeFileInfo()]);
    const mock = makeRes();

    middleware(req, mock.res, noopNext);

    expect(noopNext).toHaveBeenCalledTimes(1);
  });

  it('calls next() for valid files in req.files as object (multer .fields())', () => {
    const middleware = createFileUploadValidationMiddleware();
    const req = makeReq(undefined, { image: [makeFileInfo()] });
    const mock = makeRes();

    middleware(req, mock.res, noopNext);

    expect(noopNext).toHaveBeenCalledTimes(1);
  });

  it('returns 400 for an invalid file', () => {
    const middleware = createFileUploadValidationMiddleware();
    const req = makeReq(
      makeFileInfo({ size: 10 * 1024 * 1024 }), // too large
    );
    const mock = makeRes();

    middleware(req, mock.res, noopNext);

    expect(noopNext).not.toHaveBeenCalled();
    expect(mock.statusCode()).toBe(400);
  });

  it('returns the correct error shape on validation failure', () => {
    const middleware = createFileUploadValidationMiddleware();
    const req = makeReq(makeFileInfo({ size: 10 * 1024 * 1024 }));
    const mock = makeRes();

    middleware(req, mock.res, noopNext);

    const body = mock.body() as {
      error: {
        code: string;
        message: string;
        details: Array<{ field: string; message: string; code: string }>;
        timestamp: string;
        requestId: string;
      };
    };

    expect(body.error.code).toBe('FILE_VALIDATION_ERROR');
    expect(body.error.message).toBe('檔案驗證失敗，請檢查並修正以下問題');
    expect(Array.isArray(body.error.details)).toBe(true);
    expect(body.error.details.length).toBeGreaterThan(0);
    expect(typeof body.error.timestamp).toBe('string');
    expect(body.error.requestId).toBe('test-req-id');
  });

  it('does not call next() when file validation fails', () => {
    const middleware = createFileUploadValidationMiddleware();
    const req = makeReq(
      makeFileInfo({ mimetype: 'application/pdf', buffer: makePdfBuffer() }),
    );
    const mock = makeRes();

    middleware(req, mock.res, noopNext);

    expect(noopNext).not.toHaveBeenCalled();
  });
});

// ─── Property-Based Tests (Property 18) ──────────────────────────────────────

/**
 * Property 18: 檔案上傳驗證
 *
 * For any file upload request, the validator should check whether the file
 * type is in the allowed list, and the file size does not exceed 5MB.
 *
 * **Validates: Requirement 3.4**
 */
describe('Property 18: 檔案上傳驗證 (File Upload Validation)', () => {
  const MAX_SIZE = 5 * 1024 * 1024; // 5MB
  const ALLOWED_TYPES = ['image/jpeg', 'image/png', 'image/webp'];

  /**
   * Property 18a: For any file with size > 5MB, validateFileSize always returns an error.
   */
  it('Property 18a: any file with size > 5MB always produces a FILE_TOO_LARGE error', () => {
    fc.assert(
      fc.property(
        fc.integer({ min: MAX_SIZE + 1, max: MAX_SIZE * 10 }),
        (size) => {
          const error = validateFileSize(size, MAX_SIZE);
          expect(error).not.toBeNull();
          expect(error?.code).toBe('FILE_TOO_LARGE');
        },
      ),
      { numRuns: 100 },
    );
  });

  /**
   * Property 18b: For any file with size ≤ 5MB, validateFileSize always returns null.
   */
  it('Property 18b: any file with size ≤ 5MB never produces a size error', () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 0, max: MAX_SIZE }),
        (size) => {
          const error = validateFileSize(size, MAX_SIZE);
          expect(error).toBeNull();
        },
      ),
      { numRuns: 100 },
    );
  });

  /**
   * Property 18c: For any MIME type not in the allowed list, validateFileType always returns an error.
   */
  it('Property 18c: any MIME type not in the allowed list always produces an INVALID_FILE_TYPE error', () => {
    // Generate MIME types that are definitely not in the allowed list
    const disallowedMimeArb = fc
      .string({ minLength: 1, maxLength: 50 })
      .filter((s) => !ALLOWED_TYPES.includes(s) && s.length > 0);

    fc.assert(
      fc.property(disallowedMimeArb, (mimetype) => {
        const error = validateFileType(mimetype, ALLOWED_TYPES);
        expect(error).not.toBeNull();
        expect(error?.code).toBe('INVALID_FILE_TYPE');
      }),
      { numRuns: 100 },
    );
  });

  /**
   * Property 18d: For any MIME type in the allowed list, validateFileType always returns null.
   */
  it('Property 18d: any MIME type in the allowed list never produces a type error', () => {
    fc.assert(
      fc.property(
        fc.constantFrom(...ALLOWED_TYPES),
        (mimetype) => {
          const error = validateFileType(mimetype, ALLOWED_TYPES);
          expect(error).toBeNull();
        },
      ),
      { numRuns: 100 },
    );
  });

  /**
   * Property 18e: For any buffer whose magic bytes indicate a dangerous file type
   * (EXE/PE = 4D 5A, ZIP = 50 4B 03 04, PDF = 25 50 44 46),
   * validateMagicBytes always returns an error regardless of the declared MIME type.
   */
  it('Property 18e: dangerous magic bytes always produce a MALICIOUS_CONTENT_DETECTED error', () => {
    // Generators for dangerous buffers with arbitrary trailing bytes
    const dangerousBufferArb = fc.oneof(
      // EXE/PE: starts with 4D 5A
      fc.uint8Array({ minLength: 0, maxLength: 20 }).map((extra) => {
        const buf = Buffer.alloc(2 + extra.length);
        buf[0] = 0x4d;
        buf[1] = 0x5a;
        Buffer.from(extra).copy(buf, 2);
        return buf;
      }),
      // ZIP: starts with 50 4B 03 04
      fc.uint8Array({ minLength: 0, maxLength: 20 }).map((extra) => {
        const buf = Buffer.alloc(4 + extra.length);
        buf[0] = 0x50;
        buf[1] = 0x4b;
        buf[2] = 0x03;
        buf[3] = 0x04;
        Buffer.from(extra).copy(buf, 4);
        return buf;
      }),
      // PDF: starts with 25 50 44 46
      fc.uint8Array({ minLength: 0, maxLength: 20 }).map((extra) => {
        const buf = Buffer.alloc(4 + extra.length);
        buf[0] = 0x25;
        buf[1] = 0x50;
        buf[2] = 0x44;
        buf[3] = 0x46;
        Buffer.from(extra).copy(buf, 4);
        return buf;
      }),
    );

    // Any declared MIME type (including allowed ones)
    const mimeTypeArb = fc.constantFrom(...ALLOWED_TYPES, 'application/octet-stream', 'text/plain');

    fc.assert(
      fc.property(dangerousBufferArb, mimeTypeArb, (buffer, declaredMimeType) => {
        const error = validateMagicBytes(buffer, declaredMimeType);
        expect(error).not.toBeNull();
        expect(error?.code).toBe('MALICIOUS_CONTENT_DETECTED');
      }),
      { numRuns: 100 },
    );
  });

  /**
   * Property 18f: validateFile result is always either { valid: true, errors: [] }
   * or { valid: false, errors: [...] } where errors array is non-empty.
   * Never { valid: false, errors: [] } or { valid: true, errors: [...] }.
   */
  it('Property 18f: validateFile result is always internally consistent', () => {
    const MAX = 5 * 1024 * 1024;

    // Generate arbitrary file info with varying sizes, types, and buffers
    const fileInfoArb = fc.record({
      originalname: fc.string({ minLength: 1, maxLength: 50 }),
      mimetype: fc.oneof(
        fc.constantFrom('image/jpeg', 'image/png', 'image/webp'),
        fc.string({ minLength: 1, maxLength: 30 }),
      ),
      size: fc.integer({ min: 0, max: MAX * 2 }),
      buffer: fc.oneof(
        // Valid image buffers
        fc.constant(makeJpegBuffer()),
        fc.constant(makePngBuffer()),
        fc.constant(makeWebpBuffer()),
        // Dangerous buffers
        fc.constant(makePdfBuffer()),
        fc.constant(makeZipBuffer()),
        fc.constant(makeExeBuffer()),
        // Random buffers
        fc.uint8Array({ minLength: 4, maxLength: 20 }).map((arr) => Buffer.from(arr)),
      ),
    });

    fc.assert(
      fc.property(fileInfoArb, (file) => {
        const result = validateFile(file);

        if (result.valid) {
          // valid=true must have empty errors
          expect(result.errors).toHaveLength(0);
        } else {
          // valid=false must have at least one error
          expect(result.errors.length).toBeGreaterThan(0);
        }

        // Never valid=false with empty errors
        expect(result.valid === false && result.errors.length === 0).toBe(false);
        // Never valid=true with non-empty errors
        expect(result.valid === true && result.errors.length > 0).toBe(false);
      }),
      { numRuns: 100 },
    );
  });
});
