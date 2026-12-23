import net from 'node:net';
import { z } from 'zod';
import { DISPOSABLE_EMAIL_DOMAINS } from '../config/constants.ts';

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

export function isDisposableEmail(email: string): boolean {
  const normalized = normalizeEmail(email);
  const domain = normalized.split('@')[1] || '';
  return DISPOSABLE_EMAIL_DOMAINS.has(domain);
}

// Strip dangerous script tags & control chars from plain text inputs
export function sanitizePlainText(input: string, maxLen: number = 2000): string {
  return input
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '')
    .replace(/<\s*script[^>]*>[\s\S]*?<\s*\/\s*script\s*>/gi, '')
    .replace(/[<>]/g, ch => (ch === '<' ? '&lt;' : '&gt;'))
    .trim()
    .slice(0, maxLen);
}

// Strong SSRF guard for admin-configured SMS provider / webhook URLs
export function isSafeExternalUrl(rawUrl: string): { safe: boolean; reason?: string } {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    return { safe: false, reason: 'Invalid URL format' };
  }

  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    return { safe: false, reason: 'Only http:// and https:// URLs are allowed' };
  }

  const hostname = parsed.hostname.toLowerCase();
  if (
    hostname === 'localhost' ||
    hostname === '127.0.0.1' ||
    hostname === '::1' ||
    hostname === '0.0.0.0' ||
    hostname.endsWith('.localhost') ||
    hostname.endsWith('.local') ||
    hostname.endsWith('.internal')
  ) {
    return { safe: false, reason: 'Loopback and internal hostnames are blocked' };
  }

  // Block private, loopback, link-local, and cloud metadata IP ranges
  if (net.isIPv4(hostname)) {
    const parts = hostname.split('.').map(Number);
    if (
      parts[0] === 10 ||
      parts[0] === 127 ||
      parts[0] === 0 ||
      (parts[0] === 169 && parts[1] === 254) ||
      (parts[0] === 172 && parts[1] >= 16 && parts[1] <= 31) ||
      (parts[0] === 192 && parts[1] === 168) ||
      (parts[0] === 100 && parts[1] >= 64 && parts[1] <= 127)
    ) {
      return { safe: false, reason: 'Private or link-local IP addresses are blocked' };
    }
  } else if (net.isIPv6(hostname)) {
    const lower = hostname.toLowerCase();
    if (lower === '::1' || lower.startsWith('fc') || lower.startsWith('fd') || lower.startsWith('fe80:')) {
      return { safe: false, reason: 'Private or loopback IPv6 addresses are blocked' };
    }
  }

  return { safe: true };
}

export const passwordSchema = z
  .string()
  .min(10, 'Password must be at least 10 characters long')
  .max(128, 'Password cannot exceed 128 characters')
  .refine(val => /[A-Z]/.test(val) && /[a-z]/.test(val) && /[0-9]/.test(val), {
    message: 'Password must include uppercase, lowercase, and at least one number',
  });

export const registerSchema = z.object({
  fullName: z.string().min(2).max(120),
  email: z.string().email().max(254),
  password: passwordSchema,
  referralCode: z.string().max(40).optional(),
  captchaToken: z.string().max(2048).optional(),
});

export const loginSchema = z.object({
  email: z.string().email().max(254),
  password: z.string().min(1).max(128),
  totpCode: z.string().max(16).optional(),
  captchaToken: z.string().max(2048).optional(),
});

export const bootstrapAdminSchema = z.object({
  fullName: z.string().min(2).max(120),
  email: z.string().email().max(254),
  password: passwordSchema,
});

export const forgotPasswordSchema = z.object({
  email: z.string().email().max(254),
  captchaToken: z.string().max(2048).optional(),
});

export const resetPasswordSchema = z.object({
  token: z.string().min(20).max(256),
  newPassword: passwordSchema,
});

export const changePasswordSchema = z.object({
  currentPassword: z.string().min(1).max(128),
  newPassword: passwordSchema,
});

export const mfaVerifySchema = z.object({
  code: z.string().min(6).max(16),
});

export const depositInitSchema = z.object({
  amount: z.number().positive().max(100_000),
  paymentMethod: z.enum(['card', 'mobile_money', 'bank', 'crypto']),
  providerChannel: z.string().min(2).max(120),
  phoneNumberOrAccount: z.string().max(80).optional(),
  idempotencyKey: z.string().min(8).max(128),
});

export const withdrawalRequestSchema = z.object({
  amount: z.number().positive().max(50_000),
  paymentMethod: z.enum(['card', 'mobile_money', 'bank', 'crypto']),
  destination: z.string().min(5).max(180),
  idempotencyKey: z.string().min(8).max(128),
});

export const buyNumberSchema = z.object({
  serviceId: z.string().min(1).max(64),
  countryId: z.string().min(1).max(64),
  numberType: z.enum(['activation', 'rental']).default('activation'),
  idempotencyKey: z.string().min(8).max(128),
});

export const adminAdjustBalanceSchema = z.object({
  amountUsd: z.number().finite().refine(v => v !== 0 && Math.abs(v) <= 50_000, 'Invalid adjustment amount'),
  reason: z.string().min(5).max(500),
});

export const adminRoleUpdateSchema = z.object({
  role: z.enum(['super_admin', 'admin', 'support_agent', 'finance_manager', 'customer']),
  reason: z.string().min(5).max(500),
});

export const adminProviderSchema = z.object({
  name: z.string().min(2).max(100),
  apiUrl: z.string().url().max(300),
  protocol: z.enum(['rest_bearer', 'query_token', 'basic_auth', 'custom']).default('rest_bearer'),
  apiKey: z.string().min(1).max(500).optional(),
  apiSecret: z.string().max(500).optional(),
  status: z.enum(['active', 'inactive', 'degraded']).default('inactive'),
  priority: z.number().int().min(1).max(100).default(1),
  timeoutMs: z.number().int().min(1000).max(30000).default(8000),
  maxRetries: z.number().int().min(0).max(5).default(2),
  supportedCountriesCount: z.number().int().min(0).max(300).default(0),
  notes: z.string().max(500).optional(),
});

export const securitySettingsUpdateSchema = z.object({
  passwordResetMaxRequests: z.number().int().min(1).max(20).optional(),
  passwordResetWindowHours: z.number().int().min(1).max(168).optional(),
  passwordResetTokenMinutes: z.number().int().min(5).max(60).optional(),
  passwordResetIpMaxRequests: z.number().int().min(2).max(100).optional(),
  loginMaxFailedAttempts: z.number().int().min(3).max(20).optional(),
  loginWindowMinutes: z.number().int().min(5).max(60).optional(),
  loginThrottleMinutes: z.number().int().min(1).max(120).optional(),
  sessionTtlHours: z.number().int().min(1).max(168).optional(),
  sessionIdleTimeoutMinutes: z.number().int().min(5).max(1440).optional(),
  reauthMaxAgeMinutes: z.number().int().min(2).max(60).optional(),
  requireAdminMfa: z.boolean().optional(),
  captchaEnabled: z.boolean().optional(),
  captchaProvider: z.enum(['none', 'turnstile', 'hcaptcha']).optional(),
  captchaAfterFailedLogins: z.number().int().min(1).max(10).optional(),
  registrationEnabled: z.boolean().optional(),
  registrationRateLimitPerHour: z.number().int().min(1).max(200).optional(),
  blockDisposableEmails: z.boolean().optional(),
  apiRateLimitPerMinute: z.number().int().min(10).max(5000).optional(),
  smsPurchaseRateLimitPerMinute: z.number().int().min(1).max(100).optional(),
  largeWithdrawalReviewThresholdUsd: z.number().positive().max(100_000).optional(),
  largeDepositAlertThresholdUsd: z.number().positive().max(500_000).optional(),
  securityNotificationsEnabled: z.boolean().optional(),
  securityAlertEmail: z.union([z.literal(''), z.string().email()]).optional(),
});

export const supportTicketCreateSchema = z.object({
  subject: z.string().min(4).max(160),
  category: z.enum(['billing', 'number_issue', 'api', 'account', 'general']),
  priority: z.enum(['low', 'medium', 'high', 'urgent']).default('medium'),
  message: z.string().min(10).max(3000),
});

export const supportReplySchema = z.object({
  message: z.string().min(1).max(3000),
});
