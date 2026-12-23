import { Router } from 'express';
import QRCode from 'qrcode';
import {
  isAdminRole,
  PASSWORD_RESET_GENERIC_MESSAGE,
  PASSWORD_RESET_LIMIT_MESSAGE,
} from '../config/constants.ts';
import { db } from '../db/repository.ts';
import {
  consumeEmailVerificationToken,
  consumePasswordResetToken,
  consumeRecoveryCode,
  countRemainingRecoveryCodes,
  createEmailVerificationToken,
  createNotification,
  createPasswordResetToken,
  createSession,
  deleteMfaData,
  getMfaCredential,
  getSessionById,
  invalidateUserResetTokens,
  listUserLoginActivity,
  listUserSessions,
  recordLoginActivity,
  replaceRecoveryCodes,
  revokeUserSessions,
  updateSession,
  upsertMfaCredential,
} from '../db/storeHelpers.ts';
import { sanitizeUserPublic } from '../db/types.ts';
import {
  buildOtpAuthUri,
  decryptSecret,
  encryptSecret,
  generateRecoveryCodes,
  generateSecureToken,
  generateTotpSecret,
  hashPassword,
  normalizeRecoveryCode,
  sha256Hex,
  verifyPassword,
  verifyTotpCode,
} from '../security/crypto.ts';
import {
  bootstrapAdminSchema,
  changePasswordSchema,
  forgotPasswordSchema,
  isDisposableEmail,
  loginSchema,
  mfaVerifySchema,
  normalizeEmail,
  registerSchema,
  resetPasswordSchema,
  sanitizePlainText,
} from '../security/validators.ts';
import { emailService } from '../services/emailService.ts';
import { rateLimiter } from '../services/rateLimiter.ts';
import { verifyCaptchaToken } from '../services/captchaService.ts';
import {
  clearSessionCookie,
  requireAuth,
  setSessionCookie,
} from '../middleware/auth.ts';
import { getClientIp, verifyCsrf } from '../middleware/security.ts';

export const authRouter = Router();

function summarizeUserAgent(ua: string): string {
  if (!ua) return 'Unknown device';
  const browser = /Edg/i.test(ua)
    ? 'Edge'
    : /Chrome/i.test(ua)
    ? 'Chrome'
    : /Firefox/i.test(ua)
    ? 'Firefox'
    : /Safari/i.test(ua)
    ? 'Safari'
    : 'Browser';
  const os = /Windows/i.test(ua)
    ? 'Windows'
    : /Mac OS/i.test(ua)
    ? 'macOS'
    : /Linux/i.test(ua)
    ? 'Linux'
    : /Android/i.test(ua)
    ? 'Android'
    : /iPhone|iPad/i.test(ua)
    ? 'iOS'
    : 'OS';
  return `${browser} on ${os}`;
}

async function issueSession(req: import('express').Request, res: import('express').Response, userId: string, mfaVerified: boolean) {
  const sec = await db.getSecuritySettings();
  const rawToken = generateSecureToken(32);
  const csrfToken = generateSecureToken(24);
  const ttlMs = sec.sessionTtlHours * 3600_000;
  const ua = (req.header('User-Agent') || '').slice(0, 400);
  const ip = getClientIp(req);

  const session = await createSession({
    userId,
    tokenHash: sha256Hex(rawToken),
    csrfTokenHash: sha256Hex(csrfToken),
    ipAddress: ip,
    userAgent: ua,
    deviceLabel: summarizeUserAgent(ua),
    mfaVerified,
    reauthAt: new Date().toISOString(),
    expiresAt: new Date(Date.now() + ttlMs).toISOString(),
  });

  setSessionCookie(req, res, rawToken, ttlMs);
  return { session, csrfToken };
}

// --- First-Run Bootstrap Status (no hardcoded passwords!) ---
authRouter.get('/bootstrap-status', async (_req, res, next) => {
  try {
    const count = await db.countUsers();
    res.json({ bootstrapRequired: count === 0 });
  } catch (err) {
    next(err);
  }
});

// Atomically creates the very first Super Admin ONLY when the database has zero users.
// Permanently locks itself once any account exists.
authRouter.post('/bootstrap-admin', async (req, res, next) => {
  try {
    const count = await db.countUsers();
    if (count > 0) {
      return res.status(403).json({
        error: 'Initial administrator setup is already complete and permanently disabled.',
      });
    }

    const parsed = bootstrapAdminSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid input.' });
    }

    const normalizedEmail = normalizeEmail(parsed.data.email);
    const passwordHash = await hashPassword(parsed.data.password);
    const { user, wallet } = await db.createUserWithWallet({
      email: normalizedEmail,
      normalizedEmail,
      passwordHash,
      fullName: sanitizePlainText(parsed.data.fullName, 120),
      role: 'super_admin',
      ipAddress: getClientIp(req),
    });

    await db.recordSecurityEvent({
      eventType: 'admin_bootstrap',
      severity: 'high',
      userId: user.id,
      ipAddress: getClientIp(req),
      summary: 'Initial Super Administrator account created via first-run bootstrap.',
    });

    const { csrfToken } = await issueSession(req, res, user.id, false);
    res.status(201).json({
      user: sanitizeUserPublic(user, wallet.balanceCents, false),
      csrfToken,
      mfaEnrollmentRequired: true,
    });
  } catch (err) {
    const maybeErr = err as { code?: string };
    if (maybeErr.code === 'UNIQUE_VIOLATION' || maybeErr.code === '23505') {
      return res.status(409).json({ error: 'Bootstrap already completed.' });
    }
    next(err);
  }
});

// --- Registration ---
authRouter.post('/register', async (req, res, next) => {
  try {
    const sec = await db.getSecuritySettings();
    if (!sec.registrationEnabled) {
      return res.status(403).json({ error: 'New account registrations are temporarily paused.' });
    }

    const ip = getClientIp(req);
    const rl = await rateLimiter.consume('register_ip', ip, sec.registrationRateLimitPerHour, 3600_000);
    if (!rl.allowed) {
      await db.recordSecurityEvent({
        eventType: 'registration_rate_limited',
        severity: 'medium',
        userId: null,
        ipAddress: ip,
        summary: `IP exceeded registration rate limit (${rl.count}/${sec.registrationRateLimitPerHour} per hour).`,
      });
      return res.status(429).json({
        error: 'Too many registration attempts from this network. Please try again later.',
      });
    }

    const parsed = registerSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid registration data.' });
    }

    const normalizedEmail = normalizeEmail(parsed.data.email);
    if (sec.blockDisposableEmails && isDisposableEmail(normalizedEmail)) {
      await db.recordSecurityEvent({
        eventType: 'disposable_email_blocked',
        severity: 'low',
        userId: null,
        ipAddress: ip,
        summary: `Blocked disposable email registration attempt from domain ${normalizedEmail.split('@')[1]}.`,
      });
      return res.status(400).json({
        error: 'Disposable or temporary email addresses are not permitted. Please use a permanent email address.',
      });
    }

    if (sec.captchaEnabled) {
      const cap = await verifyCaptchaToken(parsed.data.captchaToken, ip, sec);
      if (!cap.valid) {
        return res.status(400).json({ error: cap.reason || 'CAPTCHA verification failed.' });
      }
    }

    const existing = await db.getUserByEmail(normalizedEmail);
    if (existing) {
      return res.status(409).json({ error: 'An account with this email address already exists.' });
    }

    let referrerUserId: string | undefined;
    const plat = await db.getPlatformSettings();
    if (parsed.data.referralCode) {
      const referrer = await db.getUserByReferralCode(parsed.data.referralCode);
      if (referrer) {
        referrerUserId = referrer.id;
      }
    }

    const passwordHash = await hashPassword(parsed.data.password);
    // Always enforce role = 'customer' on public registration (ignore any client role field)
    const { user, wallet } = await db.createUserWithWallet({
      email: normalizedEmail,
      normalizedEmail,
      passwordHash,
      fullName: sanitizePlainText(parsed.data.fullName, 120),
      role: 'customer',
      referredBy: referrerUserId ? parsed.data.referralCode?.trim().toUpperCase() : undefined,
      referrerUserId,
      commissionRatePct: plat.referralCommissionPercent,
      ipAddress: ip,
    });

    await db.recordSecurityEvent({
      eventType: 'registration',
      severity: 'low',
      userId: user.id,
      ipAddress: ip,
      summary: 'New customer account registered.',
    });

    // Email verification token (24h expiry, single-use, SHA-256 hashed)
    const rawVerifyToken = generateSecureToken(32);
    await createEmailVerificationToken(
      user.id,
      sha256Hex(rawVerifyToken),
      new Date(Date.now() + 24 * 3600_000).toISOString()
    );
    await emailService.sendEmailVerification(user.email, rawVerifyToken);

    await createNotification({
      userId: user.id,
      title: 'Welcome to LARACELL',
      message: 'Please verify your email address and consider enabling Two-Factor Authentication for added protection.',
      type: 'info',
      actionUrl: '/profile',
    });

    const { csrfToken } = await issueSession(req, res, user.id, false);
    res.status(201).json({
      user: sanitizeUserPublic(user, wallet.balanceCents, false),
      csrfToken,
      message: 'Account created. Please check your email to verify your address.',
    });
  } catch (err) {
    const maybeErr = err as { code?: string };
    if (maybeErr.code === 'UNIQUE_VIOLATION' || maybeErr.code === '23505') {
      return res.status(409).json({ error: 'An account with this email address already exists.' });
    }
    next(err);
  }
});

// --- Login (Throttling + Progressive Delay + CAPTCHA + Suspicious Activity + 2FA) ---
authRouter.post('/login', async (req, res, next) => {
  try {
    const parsed = loginSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: 'Please enter a valid email address and password.' });
    }

    const sec = await db.getSecuritySettings();
    const ip = getClientIp(req);
    const ua = (req.header('User-Agent') || '').slice(0, 400);
    const normalizedEmail = normalizeEmail(parsed.data.email);

    // IP-based login rate limit (protects against credential stuffing)
    const ipRl = await rateLimiter.consume(
      'login_ip',
      ip,
      sec.loginMaxFailedAttempts * 4,
      sec.loginWindowMinutes * 60_000
    );
    if (!ipRl.allowed) {
      await db.recordSecurityEvent({
        eventType: 'login_ip_throttled',
        severity: 'high',
        userId: null,
        ipAddress: ip,
        summary: `IP exceeded login attempt threshold (${ipRl.count} attempts).`,
      });
      return res.status(429).json({
        error: 'Too many login attempts from your network. Please wait before trying again.',
        retryAfterSeconds: ipRl.retryAfterSeconds,
      });
    }

    const user = await db.getUserByEmail(normalizedEmail);
    if (!user) {
      // Constant-ish delay against email enumeration
      await new Promise(r => setTimeout(r, 150));
      await recordLoginActivity({
        userId: null,
        emailAttempt: normalizedEmail,
        ipAddress: ip,
        userAgent: ua,
        success: false,
        failureReason: 'unknown_account',
        suspicious: false,
      });
      return res.status(401).json({ error: 'Invalid email address or password.' });
    }

    if (user.status === 'suspended' || user.status === 'banned') {
      return res.status(403).json({
        error: 'This account has been suspended. Please contact support for assistance.',
      });
    }

    // Check temporary account throttle (NOT permanent lockout!)
    if (user.loginThrottledUntil && new Date(user.loginThrottledUntil).getTime() > Date.now()) {
      const waitSec = Math.ceil((new Date(user.loginThrottledUntil).getTime() - Date.now()) / 1000);
      await recordLoginActivity({
        userId: user.id,
        emailAttempt: normalizedEmail,
        ipAddress: ip,
        userAgent: ua,
        success: false,
        failureReason: 'account_throttled',
        suspicious: true,
      });
      return res.status(429).json({
        error: `Too many consecutive failed login attempts. Please wait ${Math.ceil(waitSec / 60)} minute(s) before trying again.`,
        retryAfterSeconds: waitSec,
        requiresCaptcha: true,
      });
    }

    // Require CAPTCHA after suspicious failed login streak when enabled
    if (sec.captchaEnabled && (user.requiresCaptcha || user.failedLoginAttempts >= sec.captchaAfterFailedLogins)) {
      const cap = await verifyCaptchaToken(parsed.data.captchaToken, ip, sec);
      if (!cap.valid) {
        return res.status(400).json({
          error: cap.reason || 'CAPTCHA verification required.',
          requiresCaptcha: true,
        });
      }
    }

    const passwordValid = await verifyPassword(user.passwordHash, parsed.data.password);
    if (!passwordValid) {
      const withinWindow =
        user.lastFailedLoginAt &&
        Date.now() - new Date(user.lastFailedLoginAt).getTime() < sec.loginWindowMinutes * 60_000;
      const newCount = withinWindow ? user.failedLoginAttempts + 1 : 1;
      const shouldThrottle = newCount >= sec.loginMaxFailedAttempts;
      const throttleUntil = shouldThrottle
        ? new Date(Date.now() + sec.loginThrottleMinutes * 60_000).toISOString()
        : undefined;

      await db.updateUserFields(user.id, {
        failedLoginAttempts: newCount,
        lastFailedLoginAt: new Date().toISOString(),
        loginThrottledUntil: throttleUntil,
        requiresCaptcha: newCount >= sec.captchaAfterFailedLogins,
      });

      await recordLoginActivity({
        userId: user.id,
        emailAttempt: normalizedEmail,
        ipAddress: ip,
        userAgent: ua,
        success: false,
        failureReason: 'invalid_password',
        suspicious: newCount >= 3,
      });

      if (shouldThrottle) {
        await db.recordSecurityEvent({
          eventType: 'login_throttled',
          severity: isAdminRole(user.role) ? 'critical' : 'high',
          userId: user.id,
          ipAddress: ip,
          summary: `Account temporarily throttled after ${newCount} consecutive failed logins in ${sec.loginWindowMinutes} minutes.`,
        });
        if (sec.securityNotificationsEnabled) {
          await emailService.sendSecurityAlertEmail(
            user.email,
            'Multiple Failed Login Attempts',
            `We detected ${newCount} consecutive failed sign-in attempts from IP ${ip}. Temporary login protection is active for ${sec.loginThrottleMinutes} minutes.`
          );
        }
        return res.status(429).json({
          error: `Too many failed login attempts. Your account is temporarily protected for ${sec.loginThrottleMinutes} minutes.`,
          retryAfterSeconds: sec.loginThrottleMinutes * 60,
          requiresCaptcha: true,
        });
      }

      // Progressive delay for repeated failures (capped so request stays responsive)
      const delayMs = Math.min(200 * Math.pow(2, newCount - 1), 1500);
      await new Promise(r => setTimeout(r, delayMs));

      return res.status(401).json({
        error: 'Invalid email address or password.',
        requiresCaptcha: newCount >= sec.captchaAfterFailedLogins,
      });
    }

    // Check TOTP 2FA if enabled
    const mfa = await getMfaCredential(user.id);
    let mfaVerified = false;
    if (mfa && mfa.enabled) {
      const providedCode = (parsed.data.totpCode || '').trim();
      if (!providedCode) {
        return res.status(200).json({
          mfaRequired: true,
          message: 'Enter the 6-digit code from your authenticator app or a backup recovery code.',
        });
      }

      const secret = decryptSecret(mfa.secretEncrypted);
      const totpOk = verifyTotpCode(secret, providedCode);
      let recoveryOk = false;
      if (!totpOk) {
        const normalizedRecovery = normalizeRecoveryCode(providedCode);
        recoveryOk = await consumeRecoveryCode(user.id, sha256Hex(normalizedRecovery));
      }

      if (!totpOk && !recoveryOk) {
        await recordLoginActivity({
          userId: user.id,
          emailAttempt: normalizedEmail,
          ipAddress: ip,
          userAgent: ua,
          success: false,
          failureReason: 'invalid_mfa_code',
          suspicious: true,
        });
        return res.status(401).json({ error: 'Invalid authenticator or recovery code.', mfaRequired: true });
      }
      mfaVerified = true;

      if (recoveryOk) {
        await db.recordSecurityEvent({
          eventType: 'mfa_recovery_used',
          severity: 'medium',
          userId: user.id,
          ipAddress: ip,
          summary: 'Backup MFA recovery code was used to sign in.',
        });
      }
    }

    // Unusual login activity check (new IP address)
    const unusualIp = Boolean(user.lastLoginIp && user.lastLoginIp !== ip);
    await db.updateUserFields(user.id, {
      failedLoginAttempts: 0,
      loginThrottledUntil: undefined,
      requiresCaptcha: false,
      lastLoginAt: new Date().toISOString(),
      lastLoginIp: ip,
    });

    await recordLoginActivity({
      userId: user.id,
      emailAttempt: normalizedEmail,
      ipAddress: ip,
      userAgent: ua,
      success: true,
      suspicious: unusualIp,
    });

    if (isAdminRole(user.role)) {
      await db.recordAuditLog({
        adminId: user.id,
        adminEmail: user.email,
        adminRole: user.role,
        action: 'admin_login',
        reason: mfaVerified ? 'Authenticated with password and 2FA' : 'Authenticated with password (MFA pending enrollment)',
        ipAddress: ip,
      });
    }

    if (unusualIp && sec.securityNotificationsEnabled) {
      await db.recordSecurityEvent({
        eventType: 'unusual_login_ip',
        severity: isAdminRole(user.role) ? 'high' : 'low',
        userId: user.id,
        ipAddress: ip,
        summary: `Login from new IP address (${ip}, previous ${user.lastLoginIp}).`,
      });
      await emailService.sendSecurityAlertEmail(
        user.email,
        'New Sign-In Detected',
        `A successful sign-in occurred from IP ${ip} (${summarizeUserAgent(ua)}). Previous IP was ${user.lastLoginIp}.`
      );
    }

    const wallet = await db.getWalletByUserId(user.id);
    const { csrfToken } = await issueSession(req, res, user.id, mfaVerified);
    const mfaEnrollmentRequired = isAdminRole(user.role) && sec.requireAdminMfa && !mfa?.enabled;

    res.json({
      user: sanitizeUserPublic(user, wallet?.balanceCents ?? 0, Boolean(mfa?.enabled)),
      csrfToken,
      mfaEnrollmentRequired,
    });
  } catch (err) {
    next(err);
  }
});

// --- Logout ---
authRouter.post('/logout', requireAuth, verifyCsrf, async (req, res, next) => {
  try {
    if (req.authSession) {
      await updateSession(req.authSession.id, {
        revokedAt: new Date().toISOString(),
        revokedReason: 'user_logout',
      });
    }
    clearSessionCookie(req, res);
    res.json({ success: true });
  } catch (err) {
    next(err);
  }
});

// --- Current Authenticated User (hydrates session + CSRF token in memory) ---
authRouter.get('/me', requireAuth, async (req, res, next) => {
  try {
    const user = req.authUser!;
    const wallet = await db.getWalletByUserId(user.id);
    const mfa = await getMfaCredential(user.id);
    const sec = await db.getSecuritySettings();
    const csrfToken = generateSecureToken(24);
    // Rotate CSRF token hash on explicit session hydration only when requested? No — keep stable across tabs via header return.
    // To avoid breaking concurrent tabs, only return existing token validity flag unless missing.
    void csrfToken;
    res.json({
      user: sanitizeUserPublic(user, wallet?.balanceCents ?? 0, Boolean(mfa?.enabled)),
      mfaEnabled: Boolean(mfa?.enabled),
      mfaVerified: Boolean(req.authSession?.mfaVerified),
      mfaEnrollmentRequired: isAdminRole(user.role) && sec.requireAdminMfa && !mfa?.enabled,
      remainingRecoveryCodes: mfa?.enabled ? await countRemainingRecoveryCodes(user.id) : 0,
    });
  } catch (err) {
    next(err);
  }
});

// Refresh CSRF token bound to active session
authRouter.post('/csrf-refresh', requireAuth, async (req, res, next) => {
  try {
    const newCsrf = generateSecureToken(24);
    const pool = db.getPgPool();
    const hash = sha256Hex(newCsrf);
    if (db.mode === 'postgres' && pool) {
      await pool.query(`UPDATE auth_sessions SET csrf_token_hash = $1 WHERE id = $2`, [hash, req.authSession!.id]);
    } else {
      const s = db.sessions.get(req.authSession!.id);
      if (s) s.csrfTokenHash = hash;
    }
    res.json({ csrfToken: newCsrf });
  } catch (err) {
    next(err);
  }
});

// --- Re-authentication for Sensitive Actions ---
authRouter.post('/reauth', requireAuth, verifyCsrf, async (req, res, next) => {
  try {
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    const totpCode = typeof req.body?.totpCode === 'string' ? req.body.totpCode : '';
    const user = req.authUser!;

    const ok = await verifyPassword(user.passwordHash, password);
    if (!ok) {
      return res.status(401).json({ error: 'Incorrect password.' });
    }

    const mfa = await getMfaCredential(user.id);
    if (mfa?.enabled) {
      const secret = decryptSecret(mfa.secretEncrypted);
      if (!verifyTotpCode(secret, totpCode)) {
        return res.status(401).json({ error: 'Valid 6-digit authenticator code required.' });
      }
    }

    await updateSession(req.authSession!.id, { reauthAt: new Date().toISOString() });
    res.json({ success: true });
  } catch (err) {
    next(err);
  }
});

// --- Email Verification ---
authRouter.post('/resend-verification', requireAuth, verifyCsrf, async (req, res, next) => {
  try {
    const user = req.authUser!;
    if (user.emailVerified) {
      return res.json({ message: 'Email address is already verified.' });
    }
    const rl = await rateLimiter.consume('verify_email', user.id, 3, 3600_000);
    if (!rl.allowed) {
      return res.status(429).json({ error: 'Too many verification emails requested. Please try again later.' });
    }
    const rawToken = generateSecureToken(32);
    await createEmailVerificationToken(
      user.id,
      sha256Hex(rawToken),
      new Date(Date.now() + 24 * 3600_000).toISOString()
    );
    await emailService.sendEmailVerification(user.email, rawToken);
    res.json({ message: 'Verification link sent to your email address.' });
  } catch (err) {
    next(err);
  }
});

authRouter.post('/verify-email', async (req, res, next) => {
  try {
    const token = typeof req.body?.token === 'string' ? req.body.token : '';
    if (token.length < 20) {
      return res.status(400).json({ error: 'Invalid verification token.' });
    }
    const record = await consumeEmailVerificationToken(sha256Hex(token));
    if (!record) {
      return res.status(400).json({ error: 'Verification link is invalid or has expired.' });
    }
    await db.updateUserFields(record.userId, {
      emailVerified: true,
      emailVerifiedAt: new Date().toISOString(),
    });
    res.json({ success: true, message: 'Your email address has been verified.' });
  } catch (err) {
    next(err);
  }
});

// --- STRICT PASSWORD RESET REQUEST POLICY (MAX 4 PER ROLLING 24H WINDOW) ---
authRouter.post('/forgot-password', async (req, res, next) => {
  try {
    const parsed = forgotPasswordSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: 'Please provide a valid email address.' });
    }

    const sec = await db.getSecuritySettings();
    const ip = getClientIp(req);
    const ua = (req.header('User-Agent') || '').slice(0, 400);
    const normalizedEmail = normalizeEmail(parsed.data.email);

    if (sec.captchaEnabled) {
      const cap = await verifyCaptchaToken(parsed.data.captchaToken, ip, sec);
      if (!cap.valid) {
        return res.status(400).json({ error: cap.reason || 'CAPTCHA verification failed.' });
      }
    }

    const user = await db.getUserByEmail(normalizedEmail);

    // Atomic reservation per normalized email (tracks EVEN unregistered emails to prevent enumeration)
    const reservation = await db.reservePasswordResetRequest({
      normalizedEmail,
      userId: user?.id || null,
      ipAddress: ip,
      userAgent: ua,
      maxRequests: sec.passwordResetMaxRequests,
      windowHours: sec.passwordResetWindowHours,
      ipMaxRequests: sec.passwordResetIpMaxRequests,
    });

    if (!reservation.allowed) {
      await db.recordSecurityEvent({
        eventType: 'password_reset_limit_reached',
        severity: 'medium',
        userId: user?.id || null,
        ipAddress: ip,
        summary: `Password reset blocked (${reservation.reason}) for normalized account email.`,
        metadata: { reason: reservation.reason, countInWindow: reservation.countInWindow },
      });

      if (reservation.reason === 'email_limit') {
        return res.status(429).json({
          error: PASSWORD_RESET_LIMIT_MESSAGE,
          code: 'PASSWORD_RESET_LIMIT_EXCEEDED',
        });
      }
      return res.status(429).json({
        error: 'Too many password reset requests from your network. Please try again later.',
        code: 'PASSWORD_RESET_IP_LIMIT',
      });
    }

    // Only issue token and send email if the user exists & is not banned
    if (user && user.status !== 'banned') {
      const rawToken = generateSecureToken(32);
      const tokenHash = sha256Hex(rawToken);
      const expiresAt = new Date(Date.now() + sec.passwordResetTokenMinutes * 60_000).toISOString();

      await createPasswordResetToken({
        userId: user.id,
        tokenHash,
        expiresAt,
        ipAddress: ip,
      });

      await emailService.sendPasswordResetEmail(user.email, rawToken, sec.passwordResetTokenMinutes);
      await db.recordSecurityEvent({
        eventType: 'password_reset_requested',
        severity: reservation.countInWindow >= sec.passwordResetMaxRequests ? 'medium' : 'low',
        userId: user.id,
        ipAddress: ip,
        summary: `Password reset email issued (${reservation.countInWindow}/${sec.passwordResetMaxRequests} in rolling ${sec.passwordResetWindowHours}h window).`,
      });
    }

    // Privacy-safe response: never reveals whether email is registered
    res.json({ message: PASSWORD_RESET_GENERIC_MESSAGE });
  } catch (err) {
    next(err);
  }
});

// --- Confirm Password Reset (single-use, 15m TTL, invalidates tokens & sessions) ---
authRouter.post('/reset-password', async (req, res, next) => {
  try {
    const parsed = resetPasswordSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid reset request.' });
    }

    const tokenHash = sha256Hex(parsed.data.token);
    const consumed = await consumePasswordResetToken(tokenHash);
    if (!consumed) {
      return res.status(400).json({ error: 'This password reset link is invalid, expired, or has already been used.' });
    }

    const newHash = await hashPassword(parsed.data.newPassword);
    await db.updateUserFields(consumed.userId, {
      passwordHash: newHash,
      failedLoginAttempts: 0,
      loginThrottledUntil: undefined,
      requiresCaptcha: false,
    });

    // Invalidate ALL outstanding reset tokens AND revoke all active sessions
    await invalidateUserResetTokens(consumed.userId);
    await revokeUserSessions(consumed.userId, 'password_reset');

    const user = await db.getUserById(consumed.userId);
    await db.recordSecurityEvent({
      eventType: 'password_reset_completed',
      severity: 'medium',
      userId: consumed.userId,
      ipAddress: getClientIp(req),
      summary: 'Account password reset completed; all active sessions revoked.',
    });

    if (user) {
      await emailService.sendSecurityAlertEmail(
        user.email,
        'Password Reset Completed',
        `Your LARACELL password was changed via a reset link from IP ${getClientIp(req)}. All previous sessions have been signed out.`
      );
    }

    clearSessionCookie(req, res);
    res.json({ success: true, message: 'Password updated successfully. You can now sign in with your new password.' });
  } catch (err) {
    next(err);
  }
});

// --- Authenticated Password Change ---
authRouter.post('/change-password', requireAuth, verifyCsrf, async (req, res, next) => {
  try {
    const parsed = changePasswordSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid password input.' });
    }

    const user = req.authUser!;
    const ok = await verifyPassword(user.passwordHash, parsed.data.currentPassword);
    if (!ok) {
      return res.status(401).json({ error: 'Current password is incorrect.' });
    }

    if (parsed.data.currentPassword === parsed.data.newPassword) {
      return res.status(400).json({ error: 'New password must be different from your current password.' });
    }

    const newHash = await hashPassword(parsed.data.newPassword);
    await db.updateUserFields(user.id, { passwordHash: newHash });
    await invalidateUserResetTokens(user.id);
    // Revoke all other sessions, keep current session active
    await revokeUserSessions(user.id, 'password_changed', req.authSession!.id);

    await db.recordSecurityEvent({
      eventType: 'password_changed',
      severity: 'medium',
      userId: user.id,
      ipAddress: getClientIp(req),
      summary: 'User changed password; all other sessions and pending reset tokens invalidated.',
    });

    await emailService.sendSecurityAlertEmail(
      user.email,
      'Password Changed',
      `Your password was changed from IP ${getClientIp(req)}. Other active devices have been signed out.`
    );

    res.json({ success: true, message: 'Password changed. All other active sessions have been signed out.' });
  } catch (err) {
    next(err);
  }
});

// --- Session & Device Management ---
authRouter.get('/sessions', requireAuth, async (req, res, next) => {
  try {
    const sessions = await listUserSessions(req.authUser!.id);
    res.json({
      sessions: sessions.map(s => ({
        id: s.id,
        deviceLabel: s.deviceLabel || 'Unknown device',
        ipAddress: s.ipAddress,
        mfaVerified: s.mfaVerified,
        lastActiveAt: s.lastActiveAt,
        createdAt: s.createdAt,
        isCurrent: s.id === req.authSession!.id,
      })),
    });
  } catch (err) {
    next(err);
  }
});

authRouter.delete('/sessions/:id', requireAuth, verifyCsrf, async (req, res, next) => {
  try {
    const target = await getSessionById(req.params.id);
    if (!target || target.userId !== req.authUser!.id) {
      return res.status(404).json({ error: 'Session not found.' });
    }
    await updateSession(target.id, {
      revokedAt: new Date().toISOString(),
      revokedReason: 'user_revoked',
    });
    if (target.id === req.authSession!.id) {
      clearSessionCookie(req, res);
    }
    res.json({ success: true });
  } catch (err) {
    next(err);
  }
});

authRouter.post('/sessions/revoke-all', requireAuth, verifyCsrf, async (req, res, next) => {
  try {
    await revokeUserSessions(req.authUser!.id, 'user_revoked_all', req.authSession!.id);
    res.json({ success: true, message: 'All other device sessions have been revoked.' });
  } catch (err) {
    next(err);
  }
});

authRouter.get('/login-activity', requireAuth, async (req, res, next) => {
  try {
    const history = await listUserLoginActivity(req.authUser!.id, 30);
    res.json({ history });
  } catch (err) {
    next(err);
  }
});

// --- Account Deletion Request ---
authRouter.post('/account/request-deletion', requireAuth, verifyCsrf, async (req, res, next) => {
  try {
    const reason = sanitizePlainText(typeof req.body?.reason === 'string' ? req.body.reason : 'User requested deletion', 500);
    const user = req.authUser!;
    await db.updateUserFields(user.id, {
      status: 'pending_deletion',
      deletionRequestedAt: new Date().toISOString(),
      deletionReason: reason,
    });
    await db.recordSecurityEvent({
      eventType: 'account_deletion_requested',
      severity: 'medium',
      userId: user.id,
      ipAddress: getClientIp(req),
      summary: 'User submitted an account deletion request.',
    });
    res.json({
      success: true,
      message: 'Account deletion request submitted. Our compliance team will process it after verifying pending balances and orders.',
    });
  } catch (err) {
    next(err);
  }
});

// --- Two-Factor Authentication (TOTP QR + Recovery Codes) ---
authRouter.post('/mfa/setup', requireAuth, verifyCsrf, async (req, res, next) => {
  try {
    const user = req.authUser!;
    const secret = generateTotpSecret();
    const otpauthUri = buildOtpAuthUri(secret, user.email, 'LARACELL');
    const qrCodeDataUrl = await QRCode.toDataURL(otpauthUri, { width: 220, margin: 1 });

    await upsertMfaCredential(user.id, encryptSecret(secret), false);
    res.json({
      secret,
      otpauthUri,
      qrCodeDataUrl,
    });
  } catch (err) {
    next(err);
  }
});

authRouter.post('/mfa/verify-enable', requireAuth, verifyCsrf, async (req, res, next) => {
  try {
    const parsed = mfaVerifySchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: 'Enter the 6-digit code from your authenticator app.' });
    }
    const user = req.authUser!;
    const mfa = await getMfaCredential(user.id);
    if (!mfa) {
      return res.status(400).json({ error: 'Please start 2FA setup first.' });
    }

    const secret = decryptSecret(mfa.secretEncrypted);
    if (!verifyTotpCode(secret, parsed.data.code)) {
      return res.status(400).json({ error: 'Invalid authenticator code. Please check your device clock and try again.' });
    }

    await upsertMfaCredential(user.id, mfa.secretEncrypted, true);
    const recoveryCodes = generateRecoveryCodes(8);
    await replaceRecoveryCodes(
      user.id,
      recoveryCodes.map(c => sha256Hex(normalizeRecoveryCode(c)))
    );

    await updateSession(req.authSession!.id, { mfaVerified: true, reauthAt: new Date().toISOString() });
    await db.recordSecurityEvent({
      eventType: 'mfa_enabled',
      severity: 'low',
      userId: user.id,
      ipAddress: getClientIp(req),
      summary: 'Two-factor authentication enabled with 8 hashed recovery codes.',
    });

    res.json({
      success: true,
      recoveryCodes,
      message: 'Two-factor authentication is now enabled. Store these recovery codes safely — they will only be shown once.',
    });
  } catch (err) {
    next(err);
  }
});

authRouter.post('/mfa/disable', requireAuth, verifyCsrf, async (req, res, next) => {
  try {
    const user = req.authUser!;
    const sec = await db.getSecuritySettings();
    if (isAdminRole(user.role) && sec.requireAdminMfa) {
      return res.status(403).json({
        error: 'Administrators cannot disable Two-Factor Authentication while mandatory admin 2FA is active.',
      });
    }

    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    const ok = await verifyPassword(user.passwordHash, password);
    if (!ok) {
      return res.status(401).json({ error: 'Please confirm your current password to disable 2FA.' });
    }

    await deleteMfaData(user.id);
    await updateSession(req.authSession!.id, { mfaVerified: false });
    await db.recordSecurityEvent({
      eventType: 'mfa_disabled',
      severity: 'medium',
      userId: user.id,
      ipAddress: getClientIp(req),
      summary: 'Customer disabled two-factor authentication.',
    });
    res.json({ success: true, message: 'Two-factor authentication has been disabled.' });
  } catch (err) {
    next(err);
  }
});
