import { NextFunction, Request, Response } from 'express';
import { env } from '../config/env.ts';
import { hasPermission, isAdminRole, Permission } from '../config/constants.ts';
import { db } from '../db/repository.ts';
import { getApiKeyByHash, getMfaCredential, getSessionByTokenHash, updateSession } from '../db/storeHelpers.ts';
import { DbSession, DbUser } from '../db/types.ts';
import { sha256Hex } from '../security/crypto.ts';

export const SESSION_COOKIE_NAME = 'laracell_sid';

declare global {
  namespace Express {
    interface Request {
      authUser?: DbUser;
      authSession?: DbSession;
      apiKeyUserId?: string;
      apiKeyPermissions?: string[];
      rawBody?: string;
    }
  }
}

export function setSessionCookie(req: Request, res: Response, rawToken: string, maxAgeMs: number) {
  const isHttps = req.secure || req.header('x-forwarded-proto') === 'https';
  res.cookie(SESSION_COOKIE_NAME, rawToken, {
    httpOnly: true,
    secure: env.isProduction || isHttps,
    sameSite: !env.isProduction && isHttps ? 'none' : 'lax',
    path: '/',
    maxAge: maxAgeMs,
  });
}

export function clearSessionCookie(req: Request, res: Response) {
  const isHttps = req.secure || req.header('x-forwarded-proto') === 'https';
  res.clearCookie(SESSION_COOKIE_NAME, {
    httpOnly: true,
    secure: env.isProduction || isHttps,
    sameSite: !env.isProduction && isHttps ? 'none' : 'lax',
    path: '/',
  });
}

export async function requireAuth(req: Request, res: Response, next: NextFunction) {
  try {
    const rawToken = req.cookies?.[SESSION_COOKIE_NAME];
    if (!rawToken || typeof rawToken !== 'string') {
      return res.status(401).json({ error: 'Authentication required. Please sign in.' });
    }

    const tokenHash = sha256Hex(rawToken);
    const session = await getSessionByTokenHash(tokenHash);
    if (!session || session.revokedAt) {
      clearSessionCookie(req, res);
      return res.status(401).json({ error: 'Your session has expired or been revoked. Please sign in again.' });
    }

    const now = Date.now();
    if (new Date(session.expiresAt).getTime() <= now) {
      await updateSession(session.id, { revokedAt: new Date(now).toISOString(), revokedReason: 'expired' });
      clearSessionCookie(req, res);
      return res.status(401).json({ error: 'Your session has expired. Please sign in again.' });
    }

    const sec = await db.getSecuritySettings();
    const idleMs = sec.sessionIdleTimeoutMinutes * 60_000;
    if (now - new Date(session.lastActiveAt).getTime() > idleMs) {
      await updateSession(session.id, { revokedAt: new Date(now).toISOString(), revokedReason: 'idle_timeout' });
      clearSessionCookie(req, res);
      return res.status(401).json({ error: 'Session timed out due to inactivity. Please sign in again.' });
    }

    const user = await db.getUserById(session.userId);
    if (!user || user.status === 'suspended' || user.status === 'banned') {
      clearSessionCookie(req, res);
      return res.status(403).json({ error: 'Account is suspended or unavailable.' });
    }

    // Update lastActiveAt periodically (every 60s) to avoid excessive DB writes
    if (now - new Date(session.lastActiveAt).getTime() > 60_000) {
      await updateSession(session.id, { lastActiveAt: new Date(now).toISOString() });
    }

    req.authUser = user;
    req.authSession = session;
    next();
  } catch (err) {
    next(err);
  }
}

export async function requireAdminAccess(req: Request, res: Response, next: NextFunction) {
  const user = req.authUser;
  const session = req.authSession;
  if (!user || !session) {
    return res.status(401).json({ error: 'Authentication required.' });
  }
  if (!isAdminRole(user.role)) {
    return res.status(403).json({ error: 'Administrator privileges are required for this action.' });
  }

  const sec = await db.getSecuritySettings();
  if (sec.requireAdminMfa) {
    const mfa = await getMfaCredential(user.id);
    if (!mfa || !mfa.enabled) {
      return res.status(403).json({
        error: 'Mandatory Two-Factor Authentication (2FA) must be enabled on administrator accounts before accessing admin tools.',
        code: 'MFA_ENROLLMENT_REQUIRED',
      });
    }
    if (!session.mfaVerified) {
      return res.status(403).json({
        error: 'Two-Factor Authentication verification is required for this session.',
        code: 'MFA_VERIFICATION_REQUIRED',
      });
    }
  }
  next();
}

export function requirePermission(permission: Permission) {
  return (req: Request, res: Response, next: NextFunction) => {
    const user = req.authUser;
    if (!user) return res.status(401).json({ error: 'Authentication required.' });
    if (!hasPermission(user.role, permission)) {
      return res.status(403).json({ error: `Missing required permission (${permission}).` });
    }
    next();
  };
}

export async function requireRecentReauth(req: Request, res: Response, next: NextFunction) {
  const session = req.authSession;
  if (!session) return res.status(401).json({ error: 'Authentication required.' });
  const sec = await db.getSecuritySettings();
  const maxAgeMs = sec.reauthMaxAgeMinutes * 60_000;
  if (!session.reauthAt || Date.now() - new Date(session.reauthAt).getTime() > maxAgeMs) {
    return res.status(403).json({
      error: 'Please confirm your password to perform this sensitive action.',
      code: 'REAUTH_REQUIRED',
    });
  }
  next();
}

export async function requireApiKey(req: Request, res: Response, next: NextFunction) {
  try {
    const authHeader = req.header('Authorization') || '';
    const match = authHeader.match(/^Bearer\s+(lrc_live_[A-Za-z0-9_-]+)$/);
    if (!match) {
      return res.status(401).json({ error: 'Valid Bearer API key required.' });
    }
    const keyHash = sha256Hex(match[1]);
    const keyRecord = await getApiKeyByHash(keyHash);
    if (!keyRecord || keyRecord.status !== 'active') {
      return res.status(401).json({ error: 'API key is invalid or revoked.' });
    }
    const user = await db.getUserById(keyRecord.userId);
    if (!user || user.status !== 'active') {
      return res.status(403).json({ error: 'Account associated with this API key is inactive.' });
    }
    req.apiKeyUserId = user.id;
    req.apiKeyPermissions = keyRecord.permissions;
    next();
  } catch (err) {
    next(err);
  }
}
