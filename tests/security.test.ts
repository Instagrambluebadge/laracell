import assert from 'node:assert/strict';
import http from 'node:http';
import { spawnSync } from 'node:child_process';
import { after, before, beforeEach, describe, test } from 'node:test';

// Ensure test environment and webhook signing secret are set BEFORE importing server modules
process.env.NODE_ENV = 'test';
process.env.DATABASE_URL = '';
process.env.REDIS_URL = '';
process.env.FIMIPAY_WEBHOOK_SECRET = 'whsec_test_laracell_hmac_secret_2026_!@#';
process.env.CREDENTIALS_ENCRYPTION_KEY = '0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef';
process.env.SESSION_SECRET = 'test_session_secret_at_least_32_characters_long';
process.env.APP_URL = 'http://127.0.0.1:3000';

const { createApp } = await import('../server/app.ts');
const { db } = await import('../server/db/repository.ts');
const { PASSWORD_RESET_GENERIC_MESSAGE, PASSWORD_RESET_LIMIT_MESSAGE } = await import('../server/config/constants.ts');
const { computeHmacSha256, generateTotpCode, sha256Hex } = await import('../server/security/crypto.ts');
const { testEmailOutbox } = await import('../server/services/emailService.ts');
const { createSmsOrder, updateSession } = await import('../server/db/storeHelpers.ts');

let server: http.Server;
let baseUrl = '';

interface ApiResponse<T = any> {
  status: number;
  headers: Headers;
  cookie: string;
  body: T;
  text: string;
}

function extractCookie(headers: Headers): string {
  const raw = headers.getSetCookie?.() || [];
  const match = raw.find(c => c.startsWith('laracell_sid='));
  return match ? match.split(';')[0] : '';
}

async function api<T = any>(
  method: string,
  path: string,
  opts: {
    body?: unknown;
    rawBody?: string;
    cookie?: string;
    csrf?: string;
    headers?: Record<string, string>;
  } = {}
): Promise<ApiResponse<T>> {
  const reqHeaders: Record<string, string> = { ...(opts.headers || {}) };
  if (opts.cookie) reqHeaders['Cookie'] = opts.cookie;
  if (opts.csrf) reqHeaders['X-CSRF-Token'] = opts.csrf;
  let payload: string | undefined;
  if (opts.rawBody !== undefined) {
    payload = opts.rawBody;
    if (!reqHeaders['Content-Type']) reqHeaders['Content-Type'] = 'application/json';
  } else if (opts.body !== undefined) {
    payload = JSON.stringify(opts.body);
    reqHeaders['Content-Type'] = 'application/json';
  }

  const res = await fetch(`${baseUrl}${path}`, {
    method,
    headers: reqHeaders,
    body: payload,
  });
  const text = await res.text();
  let parsed: any = text;
  try {
    parsed = JSON.parse(text);
  } catch {
    // leave as text
  }
  return {
    status: res.status,
    headers: res.headers,
    cookie: extractCookie(res.headers),
    body: parsed as T,
    text,
  };
}

function extractResetTokenFromEmail(email: string): string {
  const found = [...testEmailOutbox]
    .reverse()
    .find(m => m.to.toLowerCase() === email.toLowerCase() && m.subject.includes('Reset your password'));
  assert.ok(found, `Expected password reset email to ${email}`);
  const match = found.text.match(/token=([A-Za-z0-9%_-]+)/);
  assert.ok(match, 'Expected token query param in reset email');
  return decodeURIComponent(match[1]);
}

async function registerCustomer(email = 'alice@example.com', password = 'StrongPassword!2026', extra: Record<string, unknown> = {}) {
  const res = await api('POST', '/api/v1/auth/register', {
    body: {
      fullName: 'Alice Test',
      email,
      password,
      ...extra,
    },
  });
  assert.equal(res.status, 201, `Register failed: ${res.text}`);
  return {
    user: res.body.user,
    cookie: res.cookie,
    csrf: res.body.csrfToken as string,
  };
}

async function bootstrapAdminWithMfa(email = 'owner@laracell.com', password = 'OwnerStrongPassword!2026') {
  const boot = await api('POST', '/api/v1/auth/bootstrap-admin', {
    body: { fullName: 'Platform Owner', email, password },
  });
  assert.equal(boot.status, 201, `Bootstrap failed: ${boot.text}`);
  const cookie = boot.cookie;
  const csrf = boot.body.csrfToken as string;

  const setup = await api('POST', '/api/v1/auth/mfa/setup', { cookie, csrf });
  assert.equal(setup.status, 200);
  const secret = setup.body.secret as string;
  const code = generateTotpCode(secret);

  const verify = await api('POST', '/api/v1/auth/mfa/verify-enable', {
    cookie,
    csrf,
    body: { code },
  });
  assert.equal(verify.status, 200);
  return {
    user: boot.body.user,
    cookie,
    csrf,
    secret,
    recoveryCodes: verify.body.recoveryCodes as string[],
  };
}

describe('LARACELL Security Audit Suite (All Phases)', () => {
  before(async () => {
    const app = createApp();
    await new Promise<void>(resolve => {
      server = app.listen(0, '127.0.0.1', () => resolve());
    });
    const addr = server.address();
    assert.ok(addr && typeof addr === 'object');
    baseUrl = `http://127.0.0.1:${addr.port}`;
  });

  beforeEach(() => {
    db.resetForTest();
    testEmailOutbox.length = 0;
  });

  after(async () => {
    await new Promise<void>(resolve => server.close(() => resolve()));
  });

  // 1. Password Reset Rate Limit (4 per rolling 24h)
  test('1. Password reset allows exactly 4 requests per rolling 24h and rejects the 5th with exact message', async () => {
    await registerCustomer('resetuser@example.com');
    for (let i = 1; i <= 4; i++) {
      const r = await api('POST', '/api/v1/auth/forgot-password', {
        body: { email: 'resetuser@example.com' },
      });
      assert.equal(r.status, 200, `Request #${i} should succeed`);
      assert.equal(r.body.message, PASSWORD_RESET_GENERIC_MESSAGE);
    }

    // 5th request must fail with exact required message
    const fifth = await api('POST', '/api/v1/auth/forgot-password', {
      body: { email: 'ResetUser@Example.COM' }, // test case-insensitive normalization
    });
    assert.equal(fifth.status, 429);
    assert.equal(fifth.body.error, PASSWORD_RESET_LIMIT_MESSAGE);
    assert.equal(fifth.body.code, 'PASSWORD_RESET_LIMIT_EXCEEDED');
  });

  // 2. Concurrent Burst Password Reset Requests
  test('2. Concurrent burst of 6 password reset requests cannot bypass the 4-request atomic limit', async () => {
    await registerCustomer('burst@example.com');
    const results = await Promise.all(
      Array.from({ length: 6 }, () =>
        api('POST', '/api/v1/auth/forgot-password', {
          body: { email: 'burst@example.com' },
        })
      )
    );
    const okCount = results.filter(r => r.status === 200).length;
    const blockedCount = results.filter(r => r.status === 429).length;
    assert.equal(okCount, 4, `Expected exactly 4 allowed, got ${okCount}`);
    assert.equal(blockedCount, 2, `Expected exactly 2 rejected, got ${blockedCount}`);
    const emailsSent = testEmailOutbox.filter(e => e.to === 'burst@example.com' && e.subject.includes('Reset')).length;
    assert.equal(emailsSent, 4);
  });

  // 3. Logout / Device Change Cannot Bypass Limit
  test('3. Logging out and changing User-Agent/device does not reset password reset counter', async () => {
    const alice = await registerCustomer('device@example.com');
    await api('POST', '/api/v1/auth/forgot-password', {
      body: { email: 'device@example.com' },
      headers: { 'User-Agent': 'Chrome/120 Windows' },
    });
    await api('POST', '/api/v1/auth/forgot-password', {
      body: { email: 'device@example.com' },
      headers: { 'User-Agent': 'Safari/17 iPhone' },
    });
    await api('POST', '/api/v1/auth/logout', { cookie: alice.cookie, csrf: alice.csrf });

    await api('POST', '/api/v1/auth/forgot-password', {
      body: { email: 'device@example.com' },
      headers: { 'User-Agent': 'Firefox/122 Linux' },
    });
    await api('POST', '/api/v1/auth/forgot-password', {
      body: { email: 'device@example.com' },
      headers: { 'User-Agent': 'Edge/120 macOS' },
    });

    const fifth = await api('POST', '/api/v1/auth/forgot-password', {
      body: { email: 'device@example.com' },
      headers: { 'User-Agent': 'MobileApp/9.9 Android' },
    });
    assert.equal(fifth.status, 429);
    assert.equal(fifth.body.error, PASSWORD_RESET_LIMIT_MESSAGE);
  });

  // 4. Rolling 24h Window Expiration
  test('4. Reset request older than 24 hours automatically stops counting in rolling window', async () => {
    await registerCustomer('rolling@example.com');
    for (let i = 0; i < 4; i++) {
      const r = await api('POST', '/api/v1/auth/forgot-password', { body: { email: 'rolling@example.com' } });
      assert.equal(r.status, 200);
    }
    // Age the oldest request beyond 24 hours
    const oldest = db.passwordResetRequests.find(r => r.normalizedEmail === 'rolling@example.com');
    assert.ok(oldest);
    oldest.createdAt = new Date(Date.now() - 24 * 3600_000 - 5_000).toISOString();

    const retry = await api('POST', '/api/v1/auth/forgot-password', { body: { email: 'rolling@example.com' } });
    assert.equal(retry.status, 200);
    assert.equal(retry.body.message, PASSWORD_RESET_GENERIC_MESSAGE);
  });

  // 5. No Email Enumeration on Forgot Password
  test('5. Forgot password returns identical privacy-safe message and enforces limit for unregistered email', async () => {
    for (let i = 0; i < 4; i++) {
      const r = await api('POST', '/api/v1/auth/forgot-password', { body: { email: 'nobody@example.com' } });
      assert.equal(r.status, 200);
      assert.equal(r.body.message, PASSWORD_RESET_GENERIC_MESSAGE);
    }
    assert.equal(testEmailOutbox.filter(e => e.to === 'nobody@example.com').length, 0);
    const fifth = await api('POST', '/api/v1/auth/forgot-password', { body: { email: 'nobody@example.com' } });
    assert.equal(fifth.status, 429);
    assert.equal(fifth.body.error, PASSWORD_RESET_LIMIT_MESSAGE);
  });

  // 6. Reset Token Expiration, Single-Use & Session/Token Invalidation
  test('6. Reset tokens are hashed, expire after 15m, are single-use, and invalidate outstanding tokens & sessions', async () => {
    const alice = await registerCustomer('tokens@example.com', 'OldPassword!2026');
    await api('POST', '/api/v1/auth/forgot-password', { body: { email: 'tokens@example.com' } });
    const token1 = extractResetTokenFromEmail('tokens@example.com');

    // Stored token must be SHA-256 hashed, never plaintext
    assert.equal(db.passwordResetTokens.has(token1), false);
    assert.equal(db.passwordResetTokens.has(sha256Hex(token1)), true);

    await api('POST', '/api/v1/auth/forgot-password', { body: { email: 'tokens@example.com' } });
    const token2 = extractResetTokenFromEmail('tokens@example.com');
    assert.notEqual(token1, token2);

    // Expire token1 and confirm rejection
    const rec1 = db.passwordResetTokens.get(sha256Hex(token1))!;
    rec1.expiresAt = new Date(Date.now() - 1000).toISOString();
    const expiredRes = await api('POST', '/api/v1/auth/reset-password', {
      body: { token: token1, newPassword: 'NewPassword!2026' },
    });
    assert.equal(expiredRes.status, 400);

    // Use token2 successfully
    const okRes = await api('POST', '/api/v1/auth/reset-password', {
      body: { token: token2, newPassword: 'NewPassword!2026' },
    });
    assert.equal(okRes.status, 200);

    // Replay token2 must fail
    const reuseRes = await api('POST', '/api/v1/auth/reset-password', {
      body: { token: token2, newPassword: 'AnotherPassword!2026' },
    });
    assert.equal(reuseRes.status, 400);

    // Existing session cookie must now be revoked
    const meRes = await api('GET', '/api/v1/auth/me', { cookie: alice.cookie });
    assert.equal(meRes.status, 401);

    // Restore token1 expiry to verify it was also invalidated by the password reset
    rec1.expiresAt = new Date(Date.now() + 600_000).toISOString();
    const oldTokenRes = await api('POST', '/api/v1/auth/reset-password', {
      body: { token: token1, newPassword: 'ThirdPassword!2026' },
    });
    assert.equal(oldTokenRes.status, 400);
  });

  // 7. Login Throttling (5 failures in 15m, temporary not permanent)
  test('7. Login throttles temporarily after 5 consecutive failed attempts and recovers after window expires', async () => {
    await registerCustomer('brute@example.com', 'CorrectPass!2026');
    for (let i = 1; i <= 4; i++) {
      const fail = await api('POST', '/api/v1/auth/login', {
        body: { email: 'brute@example.com', password: 'WrongPassword!' },
      });
      assert.equal(fail.status, 401);
    }
    const fifth = await api('POST', '/api/v1/auth/login', {
      body: { email: 'brute@example.com', password: 'WrongPassword!' },
    });
    assert.equal(fifth.status, 429);

    // Even valid password rejected while temporary throttle is active
    const blockedGood = await api('POST', '/api/v1/auth/login', {
      body: { email: 'brute@example.com', password: 'CorrectPass!2026' },
    });
    assert.equal(blockedGood.status, 429);

    // Simulate throttle expiration — account is NOT permanently locked
    const user = await db.getUserByEmail('brute@example.com');
    assert.ok(user);
    await db.updateUserFields(user.id, {
      loginThrottledUntil: new Date(Date.now() - 1000).toISOString(),
    });

    const recovered = await api('POST', '/api/v1/auth/login', {
      body: { email: 'brute@example.com', password: 'CorrectPass!2026' },
    });
    assert.equal(recovered.status, 200);
    assert.ok(recovered.cookie);
  });

  // 8. Admin Mandatory 2FA Enforcement + TOTP Challenge
  test('8. Admin endpoints block access until mandatory 2FA is enrolled and reject invalid TOTP codes', async () => {
    const boot = await api('POST', '/api/v1/auth/bootstrap-admin', {
      body: { fullName: 'Admin One', email: 'admin@laracell.com', password: 'AdminPassword!2026' },
    });
    assert.equal(boot.status, 201);
    assert.equal(boot.body.mfaEnrollmentRequired, true);

    // Accessing admin route before enrolling 2FA must fail with MFA_ENROLLMENT_REQUIRED
    const blocked = await api('GET', '/api/v1/admin/overview', { cookie: boot.cookie });
    assert.equal(blocked.status, 403);
    assert.equal(blocked.body.code, 'MFA_ENROLLMENT_REQUIRED');

    // Enroll TOTP
    const setup = await api('POST', '/api/v1/auth/mfa/setup', { cookie: boot.cookie, csrf: boot.body.csrfToken });
    const secret = setup.body.secret as string;
    const enable = await api('POST', '/api/v1/auth/mfa/verify-enable', {
      cookie: boot.cookie,
      csrf: boot.body.csrfToken,
      body: { code: generateTotpCode(secret) },
    });
    assert.equal(enable.status, 200);
    assert.equal(enable.body.recoveryCodes.length, 8);

    // Admin cannot disable mandatory 2FA
    const disable = await api('POST', '/api/v1/auth/mfa/disable', {
      cookie: boot.cookie,
      csrf: boot.body.csrfToken,
      body: { password: 'AdminPassword!2026' },
    });
    assert.equal(disable.status, 403);

    // Admin login without TOTP prompts for 2FA
    const challenge = await api('POST', '/api/v1/auth/login', {
      body: { email: 'admin@laracell.com', password: 'AdminPassword!2026' },
    });
    assert.equal(challenge.status, 200);
    assert.equal(challenge.body.mfaRequired, true);
    assert.equal(challenge.cookie, '');

    // Wrong TOTP rejected
    const badTotp = await api('POST', '/api/v1/auth/login', {
      body: { email: 'admin@laracell.com', password: 'AdminPassword!2026', totpCode: '000000' },
    });
    assert.equal(badTotp.status, 401);

    // Valid TOTP succeeds and unlocks admin routes
    const goodLogin = await api('POST', '/api/v1/auth/login', {
      body: { email: 'admin@laracell.com', password: 'AdminPassword!2026', totpCode: generateTotpCode(secret) },
    });
    assert.equal(goodLogin.status, 200);
    const overview = await api('GET', '/api/v1/admin/overview', { cookie: goodLogin.cookie });
    assert.equal(overview.status, 200);
  });

  // 9. Bootstrap Locks Permanently After First User
  test('9. First-run bootstrap-admin permanently locks itself once any account exists', async () => {
    await registerCustomer('first@example.com');
    const attempt = await api('POST', '/api/v1/auth/bootstrap-admin', {
      body: { fullName: 'Attacker', email: 'evil@example.com', password: 'EvilPassword!2026' },
    });
    assert.equal(attempt.status, 403);
  });

  // 10. RBAC, Unauth Access, Privilege Escalation & Self-Role Change Blocked
  test('10. RBAC blocks unauthenticated users, customers on admin endpoints, client role injection, and self-role edits', async () => {
    const admin = await bootstrapAdminWithMfa();
    const customer = await registerCustomer('cust@example.com', 'CustomerPass!2026', {
      role: 'super_admin', // attempted privilege escalation
    });
    assert.equal(customer.user.role, 'customer');

    // Unauthenticated
    const unauth = await api('GET', '/api/v1/admin/overview');
    assert.equal(unauth.status, 401);

    // Customer hitting admin endpoints
    const forbid = await api('GET', '/api/v1/admin/users', { cookie: customer.cookie });
    assert.equal(forbid.status, 403);

    // Admin attempting to modify their own role
    const selfRole = await api('PATCH', `/api/v1/admin/users/${admin.user.id}/role`, {
      cookie: admin.cookie,
      csrf: admin.csrf,
      body: { role: 'customer', reason: 'Trying self edit' },
    });
    assert.equal(selfRole.status, 403);
  });

  // 11. Step-Up Re-Authentication Enforced on Sensitive Admin Operations
  test('11. Sensitive admin actions require recent re-authentication', async () => {
    const admin = await bootstrapAdminWithMfa();
    const customer = await registerCustomer('target@example.com');

    // Age session reauthAt beyond 10 minutes
    const adminSession = [...db.sessions.values()].find(s => s.userId === admin.user.id)!;
    await updateSession(adminSession.id, { reauthAt: new Date(Date.now() - 20 * 60_000).toISOString() });

    const adjustBlocked = await api('POST', `/api/v1/admin/users/${customer.user.id}/adjust-balance`, {
      cookie: admin.cookie,
      csrf: admin.csrf,
      body: { amountUsd: 50, reason: 'Manual credit test' },
    });
    assert.equal(adjustBlocked.status, 403);
    assert.equal(adjustBlocked.body.code, 'REAUTH_REQUIRED');

    // Re-authenticate with password + TOTP
    const reauth = await api('POST', '/api/v1/auth/reauth', {
      cookie: admin.cookie,
      csrf: admin.csrf,
      body: { password: 'OwnerStrongPassword!2026', totpCode: generateTotpCode(admin.secret) },
    });
    assert.equal(reauth.status, 200);

    const adjustOk = await api('POST', `/api/v1/admin/users/${customer.user.id}/adjust-balance`, {
      cookie: admin.cookie,
      csrf: admin.csrf,
      body: { amountUsd: 50, reason: 'Verified bonus' },
    });
    assert.equal(adjustOk.status, 200);
    assert.equal(adjustOk.body.balanceCents, 5000);
  });

  // 12. CSRF Protection
  test('12. Cookie-authenticated state-changing requests reject missing or invalid X-CSRF-Token', async () => {
    const alice = await registerCustomer('csrf@example.com');
    const missing = await api('POST', '/api/v1/wallet/deposits', {
      cookie: alice.cookie,
      body: {
        amount: 20,
        paymentMethod: 'mobile_money',
        providerChannel: 'M-Pesa',
        idempotencyKey: 'idem_csrf_missing_001',
      },
    });
    assert.equal(missing.status, 403);

    const bad = await api('POST', '/api/v1/wallet/deposits', {
      cookie: alice.cookie,
      csrf: 'forged_csrf_token_value',
      body: {
        amount: 20,
        paymentMethod: 'mobile_money',
        providerChannel: 'M-Pesa',
        idempotencyKey: 'idem_csrf_bad_001',
      },
    });
    assert.equal(bad.status, 403);
  });

  // 13. Financial Integrity: Negative Balance Prevented + Idempotent Deposit/Withdrawal
  test('13. Wallet prevents negative balances and deduplicates deposit/withdrawal requests by idempotency key', async () => {
    const alice = await registerCustomer('money@example.com');

    // Withdrawal with $0 balance must fail
    const overdraft = await api('POST', '/api/v1/wallet/withdrawals', {
      cookie: alice.cookie,
      csrf: alice.csrf,
      body: {
        amount: 10,
        paymentMethod: 'mobile_money',
        destination: '+254700000000',
        idempotencyKey: 'idem_wdr_overdraft_001',
      },
    });
    assert.equal(overdraft.status, 400);

    // Duplicate deposit creation returns existing record
    const dep1 = await api('POST', '/api/v1/wallet/deposits', {
      cookie: alice.cookie,
      csrf: alice.csrf,
      body: {
        amount: 25,
        paymentMethod: 'mobile_money',
        providerChannel: 'M-Pesa',
        idempotencyKey: 'idem_dep_unique_001',
      },
    });
    assert.equal(dep1.status, 201);
    assert.equal(dep1.body.deposit.status, 'pending'); // never auto-completed!

    const dep2 = await api('POST', '/api/v1/wallet/deposits', {
      cookie: alice.cookie,
      csrf: alice.csrf,
      body: {
        amount: 25,
        paymentMethod: 'mobile_money',
        providerChannel: 'M-Pesa',
        idempotencyKey: 'idem_dep_unique_001',
      },
    });
    assert.equal(dep2.status, 200);
    assert.equal(dep2.body.duplicate, true);
    assert.equal(dep2.body.deposit.id, dep1.body.deposit.id);
  });

  // 14. FimiPay Webhook HMAC Verification, Amount/Currency Validation, Replay Protection & Double-Entry Ledger Balance
  test('14. FimiPay webhook rejects bad HMAC, rejects amount/currency mismatch, ignores replays, and balances double-entry ledger', async () => {
    const alice = await registerCustomer('hook@example.com');
    const dep = await api('POST', '/api/v1/wallet/deposits', {
      cookie: alice.cookie,
      csrf: alice.csrf,
      body: {
        amount: 40,
        paymentMethod: 'mobile_money',
        providerChannel: 'M-Pesa',
        idempotencyKey: 'idem_dep_hook_001',
      },
    });
    const ref = dep.body.deposit.referenceNumber as string;
    const secret = process.env.FIMIPAY_WEBHOOK_SECRET!;

    // Invalid HMAC signature
    const badSigPayload = JSON.stringify({ event_id: 'evt_bad_1', reference: ref, amount: 40, currency: 'USD', status: 'completed' });
    const badSigRes = await api('POST', '/api/v1/webhooks/fimipay', {
      rawBody: badSigPayload,
      headers: { 'X-FimiPay-Signature': 'deadbeef_invalid' },
    });
    assert.equal(badSigRes.status, 401);

    // Amount mismatch (valid HMAC, tampered amount)
    const mismatchPayload = JSON.stringify({ event_id: 'evt_mismatch_1', reference: ref, amount: 4000, currency: 'USD', status: 'completed' });
    const mismatchRes = await api('POST', '/api/v1/webhooks/fimipay', {
      rawBody: mismatchPayload,
      headers: { 'X-FimiPay-Signature': computeHmacSha256(mismatchPayload, secret) },
    });
    assert.equal(mismatchRes.status, 400);

    // Currency mismatch
    const currencyPayload = JSON.stringify({ event_id: 'evt_curr_1', reference: ref, amount: 40, currency: 'EUR', status: 'completed' });
    const currencyRes = await api('POST', '/api/v1/webhooks/fimipay', {
      rawBody: currencyPayload,
      headers: { 'X-FimiPay-Signature': computeHmacSha256(currencyPayload, secret) },
    });
    assert.equal(currencyRes.status, 400);

    // Legitimate signed webhook credits wallet once
    const goodPayload = JSON.stringify({ event_id: 'evt_good_1', reference: ref, amount: 40, currency: 'USD', status: 'completed' });
    const goodSig = computeHmacSha256(goodPayload, secret);
    const goodRes = await api('POST', '/api/v1/webhooks/fimipay', {
      rawBody: goodPayload,
      headers: { 'X-FimiPay-Signature': goodSig },
    });
    assert.equal(goodRes.status, 200);
    assert.equal(goodRes.body.status, 'processed');

    // Replay with same event_id ignored
    const replayRes = await api('POST', '/api/v1/webhooks/fimipay', {
      rawBody: goodPayload,
      headers: { 'X-FimiPay-Signature': goodSig },
    });
    assert.equal(replayRes.status, 200);
    assert.equal(replayRes.body.status, 'duplicate_ignored');

    // Duplicate event_id pointing to same already-completed deposit ignored
    const secondEventPayload = JSON.stringify({ event_id: 'evt_good_2', reference: ref, amount: 40, currency: 'USD', status: 'completed' });
    const secondEventRes = await api('POST', '/api/v1/webhooks/fimipay', {
      rawBody: secondEventPayload,
      headers: { 'X-FimiPay-Signature': computeHmacSha256(secondEventPayload, secret) },
    });
    assert.equal(secondEventRes.status, 200);
    assert.equal(secondEventRes.body.status, 'already_completed');

    // Wallet credited EXACTLY ONCE ($40.00)
    const wallet = await api('GET', '/api/v1/wallet/summary', { cookie: alice.cookie });
    assert.equal(wallet.body.balanceCents, 4000);

    // Double-entry ledger entries must balance (total debits === total credits)
    const totalDebits = db.ledgerEntries
      .filter(e => e.direction === 'debit')
      .reduce((sum, e) => sum + e.amountCents, 0);
    const totalCredits = db.ledgerEntries
      .filter(e => e.direction === 'credit')
      .reduce((sum, e) => sum + e.amountCents, 0);
    assert.equal(totalDebits, totalCredits);
    assert.ok(totalCredits > 0);
  });

  // 15. Cross-User Order & SMS Message Isolation + Server-Side Pricing
  test('15. Customer B cannot read or cancel Customer A orders/messages, and client-supplied prices are ignored', async () => {
    const alice = await registerCustomer('alice_ord@example.com');
    const bob = await registerCustomer('bob_ord@example.com');

    const aliceOrder = await createSmsOrder({
      userId: alice.user.id,
      serviceId: 'whatsapp',
      countryId: 'us',
      phoneNumber: '+15550001111',
      priceCents: 250,
      currency: 'USD',
      numberType: 'activation',
      status: 'waiting_sms',
      idempotencyKey: 'idem_order_alice_001',
      canCancelUntil: new Date(Date.now() + 900_000).toISOString(),
      expiresAt: new Date(Date.now() + 1200_000).toISOString(),
    });

    db.smsMessages.push({
      id: 'msg_alice_secret',
      orderId: aliceOrder.id,
      userId: alice.user.id,
      sender: 'WhatsApp',
      code: '987654',
      fullMessage: 'Your verification code is 987654',
      isRead: false,
      receivedAt: new Date().toISOString(),
    });

    // Bob cannot view Alice's order
    const getOrder = await api('GET', `/api/v1/orders/${aliceOrder.id}`, { cookie: bob.cookie });
    assert.equal(getOrder.status, 404);

    // Bob cannot cancel Alice's order
    const cancelOrder = await api('POST', `/api/v1/orders/${aliceOrder.id}/cancel`, {
      cookie: bob.cookie,
      csrf: bob.csrf,
    });
    assert.equal(cancelOrder.status, 404);

    // Bob cannot see Alice's SMS messages or mark them read
    const bobInbox = await api('GET', '/api/v1/sms/messages', { cookie: bob.cookie });
    assert.equal(bobInbox.body.messages.length, 0);

    const markRead = await api('POST', '/api/v1/sms/messages/msg_alice_secret/read', {
      cookie: bob.cookie,
      csrf: bob.csrf,
    });
    assert.equal(markRead.status, 404);

    // Client-supplied price of $0.01 must be ignored (Bob has $0 balance -> 400 Insufficient)
    const buySpoof = await api('POST', '/api/v1/orders/buy', {
      cookie: bob.cookie,
      csrf: bob.csrf,
      body: {
        serviceId: 'whatsapp',
        countryId: 'us',
        numberType: 'activation',
        price: 0.01,
        idempotencyKey: 'idem_spoof_price_001',
      },
    });
    assert.equal(buySpoof.status, 400);
  });

  // 16. Disposable Email Blocking
  test('16. Registration blocks known disposable email domains', async () => {
    const res = await api('POST', '/api/v1/auth/register', {
      body: {
        fullName: 'Spam Bot',
        email: 'throwaway@mailinator.com',
        password: 'ValidPassword!2026',
      },
    });
    assert.equal(res.status, 400);
    assert.match(res.body.error, /disposable/i);
  });

  // 17. SSRF Guard on Admin SMS Provider Creation
  test('17. Admin SMS provider endpoint blocks SSRF targets (cloud metadata and loopback)', async () => {
    const admin = await bootstrapAdminWithMfa();
    for (const badUrl of ['http://169.254.169.254/latest/meta-data', 'http://127.0.0.1:5432/api', 'http://localhost:3000/internal']) {
      const res = await api('POST', '/api/v1/admin/providers', {
        cookie: admin.cookie,
        csrf: admin.csrf,
        body: {
          name: 'Evil Provider',
          apiUrl: badUrl,
          protocol: 'generic_rest',
          status: 'active',
          priority: 1,
          timeoutMs: 5000,
          maxRetries: 1,
        },
      });
      assert.equal(res.status, 400, `Expected SSRF block for ${badUrl}, got ${res.status}`);
    }
  });

  // 18. Security Headers, Blocked IPs & Sanitized Errors
  test('18. Helmet security headers are present, blocked IPs receive 403, and malformed JSON leaks no stack traces', async () => {
    const health = await api('GET', '/api/v1/health');
    assert.equal(health.status, 200);
    assert.ok(health.headers.get('content-security-policy'));
    assert.equal(health.headers.get('x-content-type-options'), 'nosniff');
    assert.equal(health.headers.get('x-powered-by'), null);

    const badJson = await api('POST', '/api/v1/auth/login', {
      rawBody: '{invalid-json',
    });
    assert.equal(badJson.status, 400);
    assert.equal(badJson.body.stack, undefined);

    // Block loopback IP and verify 403
    await db.blockIp('127.0.0.1', 'Security test ban', 'test_admin', 1);
    const banned = await api('GET', '/api/v1/health');
    assert.equal(banned.status, 403);
  });

  // 19. Production Fail-Closed Configuration Check
  test('19. Production startup fails closed when required environment variables are missing', () => {
    const proc = spawnSync(
      'npx',
      ['tsx', '-e', "import './server/config/env.ts'"],
      {
        env: {
          PATH: process.env.PATH || '',
          NODE_ENV: 'production',
        },
        encoding: 'utf8',
      }
    );
    assert.notEqual(proc.status, 0, 'Expected production env loader to exit non-zero when config is missing');
    assert.match(`${proc.stderr}${proc.stdout}`, /CRITICAL PRODUCTION CONFIGURATION MISSING/i);
  });
});
