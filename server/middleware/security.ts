import { NextFunction, Request, Response } from 'express';
import helmet from 'helmet';
import cors from 'cors';
import { env } from '../config/env.ts';
import { db } from '../db/repository.ts';
import { sha256Hex, timingSafeEqualStr } from '../security/crypto.ts';

export function getClientIp(req: Request): string {
  const raw = (req.ip || req.socket.remoteAddress || 'unknown').trim();
  return raw.replace(/^::ffff:/, '');
}

export const securityHeaders = helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      scriptSrc: env.isProduction ? ["'self'"] : ["'self'", "'unsafe-inline'", "'unsafe-eval'"],
      styleSrc: ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com'],
      fontSrc: ["'self'", 'https://fonts.gstatic.com', 'data:'],
      imgSrc: ["'self'", 'data:', 'https:'],
      connectSrc: ["'self'", ...env.corsAllowedOrigins],
      frameAncestors: env.isProduction ? ["'self'"] : ["'self'", 'https://*.google.com', 'https://aistudio.google.com'],
      objectSrc: ["'none'"],
      baseUri: ["'self'"],
      formAction: ["'self'"],
    },
  },
  hsts: env.isProduction
    ? { maxAge: 31536000, includeSubDomains: true, preload: true }
    : false,
  crossOriginEmbedderPolicy: false,
  referrerPolicy: { policy: 'strict-origin-when-cross-origin' },
  xFrameOptions: env.isProduction ? { action: 'sameorigin' } : false,
});

export const corsMiddleware = cors({
  origin(origin, callback) {
    // Allow non-browser requests (webhooks, curl, same-origin server checks)
    if (!origin) return callback(null, true);
    if (env.corsAllowedOrigins.includes(origin)) return callback(null, true);
    // In non-production AI Studio preview allow *.run.app origin matching current host
    if (!env.isProduction && /^https:\/\/[a-z0-9-]+\.run\.app$/i.test(origin)) {
      return callback(null, true);
    }
    return callback(new Error('Origin not allowed by CORS policy'));
  },
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'X-CSRF-Token', 'X-Idempotency-Key', 'X-FimiPay-Signature'],
  exposedHeaders: ['X-Request-Id'],
});

export async function blockBannedIps(req: Request, res: Response, next: NextFunction) {
  try {
    const ip = getClientIp(req);
    if (await db.isIpBlocked(ip)) {
      return res.status(403).json({
        error: 'Access from this IP address has been temporarily restricted for security reasons.',
      });
    }
    next();
  } catch (err) {
    next(err);
  }
}

export function restrictHttpMethods(req: Request, res: Response, next: NextFunction) {
  const allowed = new Set(['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS', 'HEAD']);
  if (!allowed.has(req.method.toUpperCase())) {
    return res.status(405).json({ error: 'HTTP method not allowed' });
  }
  next();
}

const STATE_CHANGING_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

export function verifyCsrf(req: Request, res: Response, next: NextFunction) {
  if (!STATE_CHANGING_METHODS.has(req.method.toUpperCase())) return next();
  // Skip CSRF only when request is authenticated via Bearer API key (not cookies) or webhook HMAC
  if (req.authSession === undefined) return next();

  const headerToken = req.header('X-CSRF-Token') || '';
  if (!headerToken) {
    return res.status(403).json({ error: 'Missing CSRF security token. Please refresh the page and try again.' });
  }

  const providedHash = sha256Hex(headerToken);
  if (!timingSafeEqualStr(providedHash, req.authSession.csrfTokenHash)) {
    return res.status(403).json({ error: 'Invalid CSRF security token.' });
  }
  next();
}

export function apiErrorHandler(err: unknown, _req: Request, res: Response, _next: NextFunction) {
  const maybeErr = err as { message?: string; status?: number; type?: string };
  if (maybeErr?.type === 'entity.too.large') {
    return res.status(413).json({ error: 'Request payload is too large.' });
  }
  if (maybeErr?.message === 'Origin not allowed by CORS policy') {
    return res.status(403).json({ error: 'Origin not permitted.' });
  }
  if (err instanceof SyntaxError) {
    return res.status(400).json({ error: 'Malformed JSON request body.' });
  }
  if (!env.isProduction && !env.isTest) {
    console.error('[API ERROR]', maybeErr?.message || err);
  }
  return res.status(maybeErr?.status && maybeErr.status >= 400 && maybeErr.status < 600 ? maybeErr.status : 500).json({
    error: env.isProduction ? 'An unexpected server error occurred. Please try again later.' : (maybeErr?.message || 'Internal server error'),
  });
}
