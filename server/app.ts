import express from 'express';
import cookieParser from 'cookie-parser';
import { env } from './config/env.ts';
import { db } from './db/repository.ts';
import { rateLimiter } from './services/rateLimiter.ts';
import {
  apiErrorHandler,
  blockBannedIps,
  corsMiddleware,
  getClientIp,
  restrictHttpMethods,
  securityHeaders,
} from './middleware/security.ts';
import { authRouter } from './routes/authRoutes.ts';
import { customerRouter } from './routes/walletAndOrdersRoutes.ts';
import { adminRouter } from './routes/adminRoutes.ts';

export function createApp() {
  const app = express();

  app.disable('x-powered-by');
  if (env.trustProxy) {
    app.set('trust proxy', 1);
  }

  app.use(securityHeaders);
  app.use(restrictHttpMethods);
  app.use(corsMiddleware);
  app.use(cookieParser());

  // Preserve raw JSON body strictly for webhook HMAC-SHA256 verification
  app.use(
    express.json({
      limit: '1mb',
      verify: (req, _res, buf) => {
        if (req.url?.includes('/webhooks/')) {
          (req as express.Request).rawBody = buf.toString('utf8');
        }
      },
    })
  );
  app.use(express.urlencoded({ extended: false, limit: '256kb' }));

  // Global IP ban check for API routes
  app.use('/api', blockBannedIps);

  // Global API rate limiter (Redis first, PostgreSQL fallback)
  app.use('/api/v1', async (req, res, next) => {
    try {
      // Do not throttle health check
      if (req.path === '/health') return next();
      const sec = await db.getSecuritySettings();
      const ip = getClientIp(req);
      const limit = await rateLimiter.consume('api_global', ip, sec.apiRateLimitPerMinute, 60_000);
      if (!limit.allowed) {
        return res.status(429).json({
          error: 'API rate limit exceeded. Please wait before sending more requests.',
          retryAfterSeconds: limit.retryAfterSeconds,
        });
      }
      next();
    } catch (err) {
      next(err);
    }
  });

  app.get('/api/v1/health', (_req, res) => {
    res.json({
      status: 'ok',
      version: '1.0.0',
      databaseMode: env.isProduction ? 'postgres' : db.mode,
    });
  });

  // Versioned API v1 routes
  app.use('/api/v1/auth', authRouter);
  app.use('/api/v1/admin', adminRouter);
  app.use('/api/v1', customerRouter);

  // Unknown API route handler (never leaks HTML or internals)
  app.use('/api', (_req, res) => {
    res.status(404).json({ error: 'API endpoint not found.' });
  });

  app.use(apiErrorHandler);

  return app;
}
