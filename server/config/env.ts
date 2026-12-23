import crypto from 'node:crypto';

export interface ServerEnv {
  nodeEnv: 'development' | 'test' | 'production';
  isProduction: boolean;
  isTest: boolean;
  port: number;
  appUrl: string;
  corsAllowedOrigins: string[];
  databaseUrl: string;
  redisUrl: string;
  sessionSecret: string;
  credentialsEncryptionKey: Buffer;
  smtpHost: string;
  smtpPort: number;
  smtpSecure: boolean;
  smtpUser: string;
  smtpPass: string;
  smtpFrom: string;
  fimipayBaseUrl: string;
  fimipaySecretKey: string;
  fimipayWebhookSecret: string;
  captchaSecretKey: string;
  allowDevMemoryStore: boolean;
  trustProxy: boolean;
}

function parseEncryptionKey(raw: string | undefined, isProd: boolean): Buffer {
  if (!raw || !raw.trim()) {
    if (isProd) {
      throw new Error('CRITICAL CONFIG ERROR: CREDENTIALS_ENCRYPTION_KEY (64-char hex or 32-byte key) is required in production.');
    }
    return crypto.randomBytes(32);
  }
  const trimmed = raw.trim();
  if (/^[0-9a-fA-F]{64}$/.test(trimmed)) {
    return Buffer.from(trimmed, 'hex');
  }
  const b64 = Buffer.from(trimmed, 'base64');
  if (b64.length === 32) {
    return b64;
  }
  return crypto.createHash('sha256').update(trimmed).digest();
}

export function loadEnv(): ServerEnv {
  const rawEnv = process.env.NODE_ENV || 'development';
  const nodeEnv: ServerEnv['nodeEnv'] =
    rawEnv === 'production' ? 'production' : rawEnv === 'test' ? 'test' : 'development';
  const isProduction = nodeEnv === 'production';
  const isTest = nodeEnv === 'test';

  const databaseUrl = (process.env.DATABASE_URL || '').trim();
  const rawSessionSecret = (process.env.SESSION_SECRET || '').trim();
  const rawAppUrl = (process.env.APP_URL || 'http://localhost:3000').trim();
  const rawCors = (process.env.CORS_ALLOWED_ORIGINS || '').trim();

  // Fail closed in production when critical configuration is missing
  if (isProduction) {
    const missing: string[] = [];
    if (!databaseUrl) missing.push('DATABASE_URL');
    if (!rawSessionSecret || rawSessionSecret.length < 32) missing.push('SESSION_SECRET (min 32 chars)');
    if (!process.env.CREDENTIALS_ENCRYPTION_KEY) missing.push('CREDENTIALS_ENCRYPTION_KEY');
    if (!process.env.APP_URL) missing.push('APP_URL');
    if (!process.env.SMTP_HOST) missing.push('SMTP_HOST');
    if (!process.env.SMTP_FROM) missing.push('SMTP_FROM');
    if (missing.length > 0) {
      throw new Error(
        `CRITICAL PRODUCTION CONFIGURATION MISSING: ${missing.join(', ')}. Refusing to start in unsafe state.`
      );
    }
  }

  const corsAllowedOrigins = rawCors
    ? rawCors.split(',').map(s => s.trim()).filter(Boolean)
    : [rawAppUrl, 'http://localhost:3000', 'http://127.0.0.1:3000'];

  const port = Math.max(1, Math.min(65535, Number.parseInt(process.env.PORT || '3000', 10) || 3000));

  return {
    nodeEnv,
    isProduction,
    isTest,
    port,
    appUrl: rawAppUrl.replace(/\/+$/, ''),
    corsAllowedOrigins,
    databaseUrl,
    redisUrl: (process.env.REDIS_URL || '').trim(),
    sessionSecret: rawSessionSecret || crypto.randomBytes(32).toString('hex'),
    credentialsEncryptionKey: parseEncryptionKey(process.env.CREDENTIALS_ENCRYPTION_KEY, isProduction),
    smtpHost: (process.env.SMTP_HOST || '').trim(),
    smtpPort: Number.parseInt(process.env.SMTP_PORT || '587', 10) || 587,
    smtpSecure: process.env.SMTP_SECURE === 'true',
    smtpUser: (process.env.SMTP_USER || '').trim(),
    smtpPass: (process.env.SMTP_PASS || '').trim(),
    smtpFrom: (process.env.SMTP_FROM || 'no-reply@laracell.com').trim(),
    fimipayBaseUrl: (process.env.FIMIPAY_BASE_URL || 'https://fimipay.com/api/v1').trim(),
    fimipaySecretKey: (process.env.FIMIPAY_SECRET_KEY || '').trim(),
    fimipayWebhookSecret: (process.env.FIMIPAY_WEBHOOK_SECRET || '').trim(),
    captchaSecretKey: (process.env.CAPTCHA_SECRET_KEY || '').trim(),
    allowDevMemoryStore: !isProduction && !databaseUrl,
    trustProxy: process.env.TRUST_PROXY === 'true' || isProduction,
  };
}

export const env = loadEnv();
