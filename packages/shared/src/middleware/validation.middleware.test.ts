/**
 * Unit tests for the input validation middleware
 *
 * Requirements:
 * - 3.1: Validate data types and formats for all form submissions
 * - 15.4: Return specific validation error messages for invalid input
 * - 15.6: Set appropriate HTTP status codes for all API responses
 */

import { z } from 'zod';
import type { Request, Response, NextFunction } from 'express';
import {
  validateRequest,
  type ValidationErrorResponse,
} from './validation.middleware.js';

// ─── Helpers ──────────────────────────────────────────────────────────────────

function makeReq(overrides: Partial<Request> = {}): Request {
  return {
    headers: { 'x-request-id': 'test-req-id' },
    body: {},
    query: {},
    params: {},
    ...overrides,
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

  return {
    res,
    statusCode: () => _statusCode,
    body: () => _body,
  };
}

// ─── Tests ────────────────────────────────────────────────────────────────────

describe('validateRequest middleware', () => {
  const next: NextFunction = jest.fn();

  beforeEach(() => {
    jest.clearAllMocks();
  });

  // ── Body validation ────────────────────────────────────────────────────────

  describe('body validation', () => {
    const bodySchema = z.object({
      email: z.string().email(),
      age: z.number().int().positive(),
    });

    it('calls next() when body is valid', () => {
      const req = makeReq({ body: { email: 'user@example.com', age: 25 } });
      const mock = makeRes();

      validateRequest({ body: bodySchema })(req, mock.res, next);

      expect(next).toHaveBeenCalledTimes(1);
    });

    it('returns 400 when body has invalid email', () => {
      const req = makeReq({ body: { email: 'not-an-email', age: 25 } });
      const mock = makeRes();

      validateRequest({ body: bodySchema })(req, mock.res, next);

      expect(next).not.toHaveBeenCalled();
      expect(mock.statusCode()).toBe(400);
    });

    it('returns VALIDATION_ERROR code in response', () => {
      const req = makeReq({ body: { email: 'bad', age: -1 } });
      const mock = makeRes();

      validateRequest({ body: bodySchema })(req, mock.res, next);

      const body = mock.body() as ValidationErrorResponse;
      expect(body.error.code).toBe('VALIDATION_ERROR');
    });

    it('includes field-level errors with field path prefixed by "body."', () => {
      const req = makeReq({ body: { email: 'bad', age: -1 } });
      const mock = makeRes();

      validateRequest({ body: bodySchema })(req, mock.res, next);

      const body = mock.body() as ValidationErrorResponse;
      const fields = body.error.details.map((d) => d.field);
      expect(fields.every((f) => f.startsWith('body.'))).toBe(true);
    });

    it('includes a non-empty message for each field error', () => {
      const req = makeReq({ body: { email: 'bad', age: -1 } });
      const mock = makeRes();

      validateRequest({ body: bodySchema })(req, mock.res, next);

      const body = mock.body() as ValidationErrorResponse;
      body.error.details.forEach((d) => {
        expect(d.message.length).toBeGreaterThan(0);
      });
    });

    it('includes a timestamp in ISO 8601 format', () => {
      const req = makeReq({ body: { email: 'bad' } });
      const mock = makeRes();

      validateRequest({ body: bodySchema })(req, mock.res, next);

      const body = mock.body() as ValidationErrorResponse;
      expect(() => new Date(body.error.timestamp)).not.toThrow();
      expect(body.error.timestamp).toMatch(/^\d{4}-\d{2}-\d{2}T/);
    });

    it('includes the requestId from the request header', () => {
      const req = makeReq({
        body: { email: 'bad' },
        headers: { 'x-request-id': 'my-request-123' },
      });
      const mock = makeRes();

      validateRequest({ body: bodySchema })(req, mock.res, next);

      const body = mock.body() as ValidationErrorResponse;
      expect(body.error.requestId).toBe('my-request-123');
    });

    it('falls back to "unknown" requestId when header is absent', () => {
      const req = makeReq({ body: { email: 'bad' }, headers: {} });
      const mock = makeRes();

      validateRequest({ body: bodySchema })(req, mock.res, next);

      const body = mock.body() as ValidationErrorResponse;
      expect(body.error.requestId).toBe('unknown');
    });

    it('writes transformed values back to req.body on success', () => {
      const schema = z.object({ value: z.string().trim() });
      const req = makeReq({ body: { value: '  hello  ' } });
      const mock = makeRes();

      validateRequest({ body: schema })(req, mock.res, next);

      expect((req as Request & { body: { value: string } }).body.value).toBe('hello');
    });

    it('returns 400 when required body field is missing', () => {
      const req = makeReq({ body: {} });
      const mock = makeRes();

      validateRequest({ body: bodySchema })(req, mock.res, next);

      expect(mock.statusCode()).toBe(400);
    });
  });

  // ── Query validation ───────────────────────────────────────────────────────

  describe('query validation', () => {
    const querySchema = z.object({
      page: z.coerce.number().int().positive().optional(),
      limit: z.coerce.number().int().min(1).max(100).optional(),
    });

    it('calls next() when query is valid', () => {
      const req = makeReq({ query: { page: '1', limit: '20' } as Record<string, string> });
      const mock = makeRes();

      validateRequest({ query: querySchema })(req, mock.res, next);

      expect(next).toHaveBeenCalledTimes(1);
    });

    it('returns 400 when query has invalid value', () => {
      const req = makeReq({ query: { page: '-5' } as Record<string, string> });
      const mock = makeRes();

      validateRequest({ query: querySchema })(req, mock.res, next);

      expect(mock.statusCode()).toBe(400);
    });

    it('prefixes field errors with "query."', () => {
      const req = makeReq({ query: { limit: '999' } as Record<string, string> });
      const mock = makeRes();

      validateRequest({ query: querySchema })(req, mock.res, next);

      const body = mock.body() as ValidationErrorResponse;
      const fields = body.error.details.map((d) => d.field);
      expect(fields.every((f) => f.startsWith('query.'))).toBe(true);
    });
  });

  // ── Params validation ──────────────────────────────────────────────────────

  describe('params validation', () => {
    const paramsSchema = z.object({
      id: z.string().uuid('ID 必須是有效的 UUID'),
    });

    it('calls next() when params are valid', () => {
      const req = makeReq({
        params: { id: '550e8400-e29b-41d4-a716-446655440000' } as Record<string, string>,
      });
      const mock = makeRes();

      validateRequest({ params: paramsSchema })(req, mock.res, next);

      expect(next).toHaveBeenCalledTimes(1);
    });

    it('returns 400 when params are invalid', () => {
      const req = makeReq({ params: { id: 'not-a-uuid' } as Record<string, string> });
      const mock = makeRes();

      validateRequest({ params: paramsSchema })(req, mock.res, next);

      expect(mock.statusCode()).toBe(400);
    });

    it('prefixes field errors with "params."', () => {
      const req = makeReq({ params: { id: 'bad' } as Record<string, string> });
      const mock = makeRes();

      validateRequest({ params: paramsSchema })(req, mock.res, next);

      const body = mock.body() as ValidationErrorResponse;
      const fields = body.error.details.map((d) => d.field);
      expect(fields.every((f) => f.startsWith('params.'))).toBe(true);
    });
  });

  // ── Combined validation ────────────────────────────────────────────────────

  describe('combined body + query + params validation', () => {
    const bodySchema = z.object({ name: z.string().min(1) });
    const querySchema = z.object({ active: z.enum(['true', 'false']).optional() });
    const paramsSchema = z.object({ id: z.string().uuid() });

    it('collects errors from all three sources', () => {
      const req = makeReq({
        body: { name: '' },
        query: { active: 'maybe' } as Record<string, string>,
        params: { id: 'bad' } as Record<string, string>,
      });
      const mock = makeRes();

      validateRequest({ body: bodySchema, query: querySchema, params: paramsSchema })(
        req,
        mock.res,
        next,
      );

      const body = mock.body() as ValidationErrorResponse;
      const fields = body.error.details.map((d) => d.field);
      expect(fields.some((f) => f.startsWith('body.'))).toBe(true);
      expect(fields.some((f) => f.startsWith('query.'))).toBe(true);
      expect(fields.some((f) => f.startsWith('params.'))).toBe(true);
    });

    it('calls next() when all three are valid', () => {
      const req = makeReq({
        body: { name: 'Alice' },
        query: { active: 'true' } as Record<string, string>,
        params: { id: '550e8400-e29b-41d4-a716-446655440000' } as Record<string, string>,
      });
      const mock = makeRes();

      validateRequest({ body: bodySchema, query: querySchema, params: paramsSchema })(
        req,
        mock.res,
        next,
      );

      expect(next).toHaveBeenCalledTimes(1);
    });
  });

  // ── No schemas ─────────────────────────────────────────────────────────────

  describe('no schemas provided', () => {
    it('calls next() immediately when no schemas are given', () => {
      const req = makeReq({ body: { anything: 'goes' } });
      const mock = makeRes();

      validateRequest({})(req, mock.res, next);

      expect(next).toHaveBeenCalledTimes(1);
    });
  });
});
