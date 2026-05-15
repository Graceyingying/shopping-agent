/**
 * Product Service Authentication Middleware
 * 
 * Simplified version for Product Service (token verification only)
 */

import type { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PUBLIC_KEY_PATH = process.env.JWT_PUBLIC_KEY_PATH || path.join(__dirname, '../../keys/jwt-public.pem');
let publicKey: string;

try {
  publicKey = fs.readFileSync(PUBLIC_KEY_PATH, 'utf8');
} catch (err) {
  console.warn('⚠️ JWT Public Key not found, falling back to dummy validation (for development only)');
}

export interface AuthenticatedUser {
  userId: string;
  role: 'buyer' | 'seller' | 'admin';
  email: string;
}

declare global {
  namespace Express {
    interface Request {
      user?: AuthenticatedUser;
    }
  }
}

export const authenticate = (req: Request, res: Response, next: NextFunction) => {
  const authHeader = req.headers.authorization;

  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ error: { code: 'UNAUTHORIZED', message: 'Authentication required' } });
  }

  const token = authHeader.split(' ')[1];

  try {
    // In a real microservice, we should use the shared public key
    // For this demo, if publicKey is missing, we might need to handle it
    if (!publicKey) {
       // Mock for development if key is missing
       // next(); return; 
       throw new Error('Public key missing');
    }

    const decoded = jwt.verify(token, publicKey, { algorithms: ['RS256'] }) as any;
    req.user = {
      userId: decoded.userId,
      role: decoded.role,
      email: decoded.email,
    };
    next();
  } catch (err) {
    return res.status(401).json({ error: { code: 'UNAUTHORIZED', message: 'Invalid token' } });
  }
};

export const requireRole = (roles: string[]) => {
  return (req: Request, res: Response, next: NextFunction) => {
    if (!req.user || !roles.includes(req.user.role)) {
      return res.status(403).json({ error: { code: 'FORBIDDEN', message: 'Access denied' } });
    }
    next();
  };
};
