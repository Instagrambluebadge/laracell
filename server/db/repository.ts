import crypto from 'node:crypto';
import pg from 'pg';
import { env } from '../config/env.ts';
import {
  DEFAULT_PLATFORM_SETTINGS,
  DEFAULT_SECURITY_SETTINGS,
  PlatformSettingsConfig,
  SecuritySettings,
  UserRole,
} from '../config/constants.ts';
import { INITIAL_COUNTRIES, INITIAL_SERVICES } from '../../src/services/sms/catalogData.ts';
import {
  DbAdminAuditLog,
  DbApiKey,
  DbBlockedIp,
  DbCountry,
  DbDeposit,
  DbEmailVerificationToken,
  DbLedgerEntry,
  DbLoginActivity,
  DbMfaCredential,
  DbMfaRecoveryCode,
  DbNotification,
  DbPasswordResetRequest,
  DbPasswordResetToken,
  DbProviderCredential,
  DbReferralRecord,
  DbSecurityEvent,
  DbServiceItem,
  DbSession,
  DbSmsMessage,
  DbSmsOrder,
  DbSmsProvider,
  DbSupportTicket,
  DbTicketReply,
  DbTransaction,
  DbUser,
  DbWallet,
  DbWebhookEvent,
  DbWithdrawal,
} from './types.ts';

const { Pool } = pg;

function newId(prefix: string): string {
  return `${prefix}_${crypto.randomBytes(12).toString('base64url')}`;
}

/**
 * Unified Database Layer
 * - Production (DATABASE_URL configured): Uses PostgreSQL Pool with parameterized queries,
 *   BEGIN/COMMIT/ROLLBACK transactions, advisory locks, and SELECT ... FOR UPDATE row locking.
 * - Development/Test ONLY (never in production): Uses an in-process transactional store
 *   implementing the exact same constraints, atomicity, and audit append-only rules.
 */
export class LaracellDatabase {
  public readonly mode: 'postgres' | 'memory_dev';
  private pool: pg.Pool | null = null;

  // In-memory store (STRICTLY disabled in production)
  public users = new Map<string, DbUser>();
  public wallets = new Map<string, DbWallet>();
  public ledgerEntries: DbLedgerEntry[] = [];
  public sessions = new Map<string, DbSession>();
  public emailVerifications = new Map<string, DbEmailVerificationToken>();
  public passwordResetRequests: DbPasswordResetRequest[] = [];
  public passwordResetTokens = new Map<string, DbPasswordResetToken>();
  public mfaCredentials = new Map<string, DbMfaCredential>();
  public mfaRecoveryCodes: DbMfaRecoveryCode[] = [];
  public loginActivities: DbLoginActivity[] = [];
  public securityEvents: DbSecurityEvent[] = [];
  public blockedIps = new Map<string, DbBlockedIp>();
  public rateLimits = new Map<string, { count: number; resetAt: number }>();
  public transactions: DbTransaction[] = [];
  public deposits = new Map<string, DbDeposit>();
  public withdrawals = new Map<string, DbWithdrawal>();
  public webhookEvents = new Map<string, DbWebhookEvent>();
  public countries = new Map<string, DbCountry>();
  public services = new Map<string, DbServiceItem>();
  public smsProviders = new Map<string, DbSmsProvider>();
  public providerCredentials = new Map<string, DbProviderCredential>();
  public smsOrders = new Map<string, DbSmsOrder>();
  public smsMessages: DbSmsMessage[] = [];
  public apiKeys = new Map<string, DbApiKey>();
  public supportTickets = new Map<string, DbSupportTicket>();
  public ticketReplies: DbTicketReply[] = [];
  public notifications: DbNotification[] = [];
  public referrals: DbReferralRecord[] = [];
  public auditLogs: DbAdminAuditLog[] = [];
  public platformSettings: PlatformSettingsConfig = { ...DEFAULT_PLATFORM_SETTINGS };
  public securitySettings: SecuritySettings = { ...DEFAULT_SECURITY_SETTINGS };

  // Async mutex lock for atomic critical sections in non-production memory mode
  private lockChains = new Map<string, Promise<unknown>>();

  constructor() {
    if (env.databaseUrl) {
      this.mode = 'postgres';
      this.pool = new Pool({
        connectionString: env.databaseUrl,
        max: 20,
        idleTimeoutMillis: 30_000,
        connectionTimeoutMillis: 5_000,
      });
    } else if (env.isProduction) {
      throw new Error('CRITICAL: PostgreSQL DATABASE_URL is required in production. Refusing fallback.');
    } else {
      this.mode = 'memory_dev';
      this.seedCatalogDefaults();
    }
  }

  private seedCatalogDefaults() {
    for (const c of INITIAL_COUNTRIES) {
      this.countries.set(c.id, {
        id: c.id,
        name: c.name,
        code: c.code,
        dialCode: c.dialCode,
        flag: c.flag,
        providerCode: c.providerCode,
        basePriceCents: Math.round(c.basePrice * 100),
        markupPercent: c.markupPercent,
        active: c.active,
        availableCount: c.availableCount,
      });
    }
    for (const s of INITIAL_SERVICES) {
      this.services.set(s.id, {
        id: s.id,
        name: s.name,
        category: s.category,
        iconKey: s.iconKey,
        basePriceCents: Math.round(s.basePrice * 100),
        markupPercent: s.markupPercent,
        active: s.active,
        popular: Boolean(s.popular),
      });
    }
    // No demo users, no hardcoded passwords, no fake balances!
  }

  public resetForTest() {
    if (!env.isTest) {
      throw new Error('resetForTest is strictly restricted to NODE_ENV=test');
    }
    this.users.clear();
    this.wallets.clear();
    this.ledgerEntries = [];
    this.sessions.clear();
    this.emailVerifications.clear();
    this.passwordResetRequests = [];
    this.passwordResetTokens.clear();
    this.mfaCredentials.clear();
    this.mfaRecoveryCodes = [];
    this.loginActivities = [];
    this.securityEvents = [];
    this.blockedIps.clear();
    this.rateLimits.clear();
    this.transactions = [];
    this.deposits.clear();
    this.withdrawals.clear();
    this.webhookEvents.clear();
    this.smsProviders.clear();
    this.providerCredentials.clear();
    this.smsOrders.clear();
    this.smsMessages = [];
    this.apiKeys.clear();
    this.supportTickets.clear();
    this.ticketReplies = [];
    this.notifications = [];
    this.referrals = [];
    this.auditLogs = [];
    this.platformSettings = { ...DEFAULT_PLATFORM_SETTINGS };
    this.securitySettings = { ...DEFAULT_SECURITY_SETTINGS };
    this.seedCatalogDefaults();
  }

  public getPgPool(): pg.Pool | null {
    return this.pool;
  }

  private async withMemoryLock<T>(key: string, fn: () => Promise<T>): Promise<T> {
    const prev = this.lockChains.get(key) || Promise.resolve();
    let release!: () => void;
    const next = new Promise<void>(resolve => {
      release = resolve;
    });
    this.lockChains.set(key, prev.then(() => next));
    await prev;
    try {
      return await fn();
    } finally {
      release();
      if (this.lockChains.get(key) === next) {
        this.lockChains.delete(key);
      }
    }
  }

  async withPgTransaction<T>(fn: (client: pg.PoolClient) => Promise<T>): Promise<T> {
    if (!this.pool) throw new Error('PostgreSQL pool not initialized');
    const client = await this.pool.connect();
    try {
      await client.query('BEGIN');
      const result = await fn(client);
      await client.query('COMMIT');
      return result;
    } catch (err) {
      await client.query('ROLLBACK');
      throw err;
    } finally {
      client.release();
    }
  }

  // --- Rate Limit Bucket (PostgreSQL backed when Redis unavailable) ---
  async incrementRateLimit(key: string, windowMs: number): Promise<{ count: number; resetAt: number }> {
    const now = Date.now();
    if (this.mode === 'postgres' && this.pool) {
      const resetAt = new Date(now + windowMs);
      const res = await this.pool.query(
        `INSERT INTO rate_limit_buckets (key, count, reset_at, updated_at)
         VALUES ($1, 1, $2, NOW())
         ON CONFLICT (key) DO UPDATE SET
           count = CASE WHEN rate_limit_buckets.reset_at <= NOW() THEN 1 ELSE rate_limit_buckets.count + 1 END,
           reset_at = CASE WHEN rate_limit_buckets.reset_at <= NOW() THEN $2 ELSE rate_limit_buckets.reset_at END,
           updated_at = NOW()
         RETURNING count, EXTRACT(EPOCH FROM reset_at) * 1000 AS reset_ms`,
        [key, resetAt]
      );
      return {
        count: Number(res.rows[0].count),
        resetAt: Number(res.rows[0].reset_ms),
      };
    }

    const existing = this.rateLimits.get(key);
    if (!existing || existing.resetAt <= now) {
      const fresh = { count: 1, resetAt: now + windowMs };
      this.rateLimits.set(key, fresh);
      return fresh;
    }
    existing.count += 1;
    return { ...existing };
  }

  // --- Settings ---
  async getSecuritySettings(): Promise<SecuritySettings> {
    if (this.mode === 'postgres' && this.pool) {
      const res = await this.pool.query(`SELECT value_json FROM platform_settings WHERE key = 'security'`);
      if (res.rows[0]?.value_json) {
        return { ...DEFAULT_SECURITY_SETTINGS, ...res.rows[0].value_json };
      }
      return { ...DEFAULT_SECURITY_SETTINGS };
    }
    return { ...this.securitySettings };
  }

  async updateSecuritySettings(updates: Partial<SecuritySettings>, adminId: string): Promise<SecuritySettings> {
    const merged = { ...(await this.getSecuritySettings()), ...updates };
    if (this.mode === 'postgres' && this.pool) {
      await this.pool.query(
        `INSERT INTO platform_settings (key, value_json, updated_by, updated_at)
         VALUES ('security', $1::jsonb, $2, NOW())
         ON CONFLICT (key) DO UPDATE SET value_json = $1::jsonb, updated_by = $2, updated_at = NOW()`,
        [JSON.stringify(merged), adminId]
      );
    } else {
      this.securitySettings = merged;
    }
    return merged;
  }

  async getPlatformSettings(): Promise<PlatformSettingsConfig> {
    if (this.mode === 'postgres' && this.pool) {
      const res = await this.pool.query(`SELECT value_json FROM platform_settings WHERE key = 'platform'`);
      if (res.rows[0]?.value_json) {
        return { ...DEFAULT_PLATFORM_SETTINGS, ...res.rows[0].value_json };
      }
      return { ...DEFAULT_PLATFORM_SETTINGS };
    }
    return { ...this.platformSettings };
  }

  async updatePlatformSettings(updates: Partial<PlatformSettingsConfig>, adminId: string): Promise<PlatformSettingsConfig> {
    const merged = { ...(await this.getPlatformSettings()), ...updates };
    if (this.mode === 'postgres' && this.pool) {
      await this.pool.query(
        `INSERT INTO platform_settings (key, value_json, updated_by, updated_at)
         VALUES ('platform', $1::jsonb, $2, NOW())
         ON CONFLICT (key) DO UPDATE SET value_json = $1::jsonb, updated_by = $2, updated_at = NOW()`,
        [JSON.stringify(merged), adminId]
      );
    } else {
      this.platformSettings = merged;
    }
    return merged;
  }

  // --- Security Events & Audit Logs (Append-only) ---
  async recordSecurityEvent(event: Omit<DbSecurityEvent, 'id' | 'resolved' | 'createdAt'>): Promise<DbSecurityEvent> {
    const record: DbSecurityEvent = {
      id: newId('sec'),
      ...event,
      resolved: false,
      createdAt: new Date().toISOString(),
    };
    if (this.mode === 'postgres' && this.pool) {
      await this.pool.query(
        `INSERT INTO security_events (id, event_type, severity, user_id, ip_address, summary, metadata_json)
         VALUES ($1, $2, $3, $4, $5, $6, $7::jsonb)`,
        [
          record.id,
          record.eventType,
          record.severity,
          record.userId,
          record.ipAddress || null,
          record.summary,
          JSON.stringify(record.metadata || {}),
        ]
      );
    } else {
      this.securityEvents.unshift(record);
      if (this.securityEvents.length > 5000) this.securityEvents.pop();
    }
    return record;
  }

  async recordAuditLog(log: Omit<DbAdminAuditLog, 'id' | 'createdAt'>): Promise<DbAdminAuditLog> {
    const entry: DbAdminAuditLog = {
      id: newId('aud'),
      ...log,
      createdAt: new Date().toISOString(),
    };
    if (this.mode === 'postgres' && this.pool) {
      await this.pool.query(
        `INSERT INTO admin_audit_logs (id, admin_id, admin_email, admin_role, action, target_user_id, target_user_email, old_value, new_value, reason, ip_address)
         VALUES ($1, $2, $3, $4::user_role, $5, $6, $7, $8, $9, $10, $11)`,
        [
          entry.id,
          entry.adminId,
          entry.adminEmail,
          entry.adminRole,
          entry.action,
          entry.targetUserId || null,
          entry.targetUserEmail || null,
          entry.oldValue || null,
          entry.newValue || null,
          entry.reason,
          entry.ipAddress,
        ]
      );
    } else {
      this.auditLogs.unshift(entry);
    }
    return entry;
  }

  async isIpBlocked(ipAddress: string): Promise<boolean> {
    if (this.mode === 'postgres' && this.pool) {
      const res = await this.pool.query(
        `SELECT 1 FROM blocked_ips WHERE ip_address = $1 AND (expires_at IS NULL OR expires_at > NOW()) LIMIT 1`,
        [ipAddress]
      );
      return res.rowCount !== null && res.rowCount > 0;
    }
    const row = this.blockedIps.get(ipAddress);
    if (!row) return false;
    if (row.expiresAt && new Date(row.expiresAt).getTime() <= Date.now()) {
      this.blockedIps.delete(ipAddress);
      return false;
    }
    return true;
  }

  async blockIp(ipAddress: string, reason: string, blockedBy: string, ttlHours?: number): Promise<DbBlockedIp> {
    const record: DbBlockedIp = {
      id: newId('bip'),
      ipAddress,
      reason,
      blockedBy,
      expiresAt: ttlHours ? new Date(Date.now() + ttlHours * 3600_000).toISOString() : undefined,
      createdAt: new Date().toISOString(),
    };
    if (this.mode === 'postgres' && this.pool) {
      await this.pool.query(
        `INSERT INTO blocked_ips (id, ip_address, reason, blocked_by, expires_at)
         VALUES ($1, $2, $3, $4, $5)
         ON CONFLICT (ip_address) DO UPDATE SET reason = $3, blocked_by = $4, expires_at = $5`,
        [record.id, record.ipAddress, record.reason, record.blockedBy, record.expiresAt || null]
      );
    } else {
      this.blockedIps.set(ipAddress, record);
    }
    return record;
  }

  async unblockIp(ipAddress: string): Promise<void> {
    if (this.mode === 'postgres' && this.pool) {
      await this.pool.query(`DELETE FROM blocked_ips WHERE ip_address = $1`, [ipAddress]);
    } else {
      this.blockedIps.delete(ipAddress);
    }
  }

  // --- Users & Wallets ---
  async countUsers(): Promise<number> {
    if (this.mode === 'postgres' && this.pool) {
      const res = await this.pool.query(`SELECT COUNT(*)::int AS cnt FROM users`);
      return res.rows[0].cnt;
    }
    return this.users.size;
  }

  async getUserById(id: string): Promise<DbUser | null> {
    if (this.mode === 'postgres' && this.pool) {
      const res = await this.pool.query(`SELECT * FROM users WHERE id = $1`, [id]);
      return res.rows[0] ? this.mapPgUser(res.rows[0]) : null;
    }
    return this.users.get(id) || null;
  }

  async getUserByEmail(normalizedEmail: string): Promise<DbUser | null> {
    if (this.mode === 'postgres' && this.pool) {
      const res = await this.pool.query(`SELECT * FROM users WHERE normalized_email = $1`, [normalizedEmail]);
      return res.rows[0] ? this.mapPgUser(res.rows[0]) : null;
    }
    for (const u of this.users.values()) {
      if (u.normalizedEmail === normalizedEmail) return u;
    }
    return null;
  }

  async getUserByReferralCode(code: string): Promise<DbUser | null> {
    const upper = code.trim().toUpperCase();
    if (this.mode === 'postgres' && this.pool) {
      const res = await this.pool.query(`SELECT * FROM users WHERE referral_code = $1`, [upper]);
      return res.rows[0] ? this.mapPgUser(res.rows[0]) : null;
    }
    for (const u of this.users.values()) {
      if (u.referralCode.toUpperCase() === upper) return u;
    }
    return null;
  }

  async createUserWithWallet(params: {
    email: string;
    normalizedEmail: string;
    passwordHash: string;
    fullName: string;
    role: UserRole;
    referredBy?: string;
    referrerUserId?: string;
    commissionRatePct?: number;
    ipAddress?: string;
  }): Promise<{ user: DbUser; wallet: DbWallet }> {
    const now = new Date().toISOString();
    const userId = newId('usr');
    const walletId = newId('wal');
    const referralCode = `LRC${crypto.randomBytes(4).toString('hex').toUpperCase()}`;

    const user: DbUser = {
      id: userId,
      email: params.email,
      normalizedEmail: params.normalizedEmail,
      passwordHash: params.passwordHash,
      fullName: params.fullName,
      role: params.role,
      status: 'active',
      currency: 'USD',
      referralCode,
      referredBy: params.referredBy,
      emailVerified: false,
      failedLoginAttempts: 0,
      requiresCaptcha: false,
      createdAt: now,
      updatedAt: now,
    };

    const wallet: DbWallet = {
      id: walletId,
      userId,
      currency: 'USD',
      balanceCents: 0, // Always starts strictly at 0.00! No fake free bonuses!
      version: 0,
      createdAt: now,
      updatedAt: now,
    };

    if (this.mode === 'postgres') {
      await this.withPgTransaction(async client => {
        await client.query(
          `INSERT INTO users (id, email, normalized_email, password_hash, full_name, role, status, currency, referral_code, referred_by)
           VALUES ($1, $2, $3, $4, $5, $6::user_role, 'active', 'USD', $7, $8)`,
          [user.id, user.email, user.normalizedEmail, user.passwordHash, user.fullName, user.role, user.referralCode, user.referredBy || null]
        );
        await client.query(
          `INSERT INTO wallets (id, user_id, currency, balance_cents) VALUES ($1, $2, 'USD', 0)`,
          [wallet.id, user.id]
        );
        if (params.referrerUserId && params.referrerUserId !== user.id) {
          await client.query(
            `INSERT INTO referral_records (id, referrer_user_id, referee_user_id, commission_rate_pct)
             VALUES ($1, $2, $3, $4)
             ON CONFLICT (referee_user_id) DO NOTHING`,
            [newId('ref'), params.referrerUserId, user.id, params.commissionRatePct ?? 10]
          );
        }
      });
      return { user, wallet };
    }

    return this.withMemoryLock('users:create', async () => {
      for (const existing of this.users.values()) {
        if (existing.normalizedEmail === params.normalizedEmail) {
          const err = new Error('An account with this email already exists') as Error & { code?: string };
          err.code = 'UNIQUE_VIOLATION';
          throw err;
        }
      }
      this.users.set(user.id, user);
      this.wallets.set(user.id, wallet);
      if (params.referrerUserId && params.referrerUserId !== user.id) {
        this.referrals.push({
          id: newId('ref'),
          referrerUserId: params.referrerUserId,
          refereeUserId: user.id,
          commissionRatePct: params.commissionRatePct ?? 10,
          totalBonusCents: 0,
          flaggedSuspicious: false,
          createdAt: now,
        });
      }
      return { user, wallet };
    });
  }

  async updateUserFields(userId: string, updates: Partial<DbUser>): Promise<DbUser | null> {
    if (this.mode === 'postgres' && this.pool) {
      const sets: string[] = [];
      const vals: unknown[] = [];
      const push = (col: string, val: unknown, cast: string = '') => {
        vals.push(val);
        sets.push(`${col} = $${vals.length}${cast}`);
      };
      if (updates.fullName !== undefined) push('full_name', updates.fullName);
      if (updates.phone !== undefined) push('phone', updates.phone);
      if (updates.passwordHash !== undefined) push('password_hash', updates.passwordHash);
      if (updates.role !== undefined) push('role', updates.role, '::user_role');
      if (updates.status !== undefined) push('status', updates.status, '::user_status');
      if (updates.emailVerified !== undefined) push('email_verified', updates.emailVerified);
      if (updates.emailVerifiedAt !== undefined) push('email_verified_at', updates.emailVerifiedAt);
      if (updates.failedLoginAttempts !== undefined) push('failed_login_attempts', updates.failedLoginAttempts);
      if (updates.lastFailedLoginAt !== undefined) push('last_failed_login_at', updates.lastFailedLoginAt);
      if (updates.loginThrottledUntil !== undefined) push('login_throttled_until', updates.loginThrottledUntil);
      if (updates.requiresCaptcha !== undefined) push('requires_captcha', updates.requiresCaptcha);
      if (updates.deletionRequestedAt !== undefined) push('deletion_requested_at', updates.deletionRequestedAt);
      if (updates.deletionReason !== undefined) push('deletion_reason', updates.deletionReason);
      if (updates.lastLoginAt !== undefined) push('last_login_at', updates.lastLoginAt);
      if (updates.lastLoginIp !== undefined) push('last_login_ip', updates.lastLoginIp);

      if (sets.length === 0) return this.getUserById(userId);
      vals.push(userId);
      const res = await this.pool.query(
        `UPDATE users SET ${sets.join(', ')}, updated_at = NOW() WHERE id = $${vals.length} RETURNING *`,
        vals
      );
      return res.rows[0] ? this.mapPgUser(res.rows[0]) : null;
    }

    const user = this.users.get(userId);
    if (!user) return null;
    const updated: DbUser = { ...user, ...updates, updatedAt: new Date().toISOString() };
    this.users.set(userId, updated);
    return updated;
  }

  async getWalletByUserId(userId: string): Promise<DbWallet | null> {
    if (this.mode === 'postgres' && this.pool) {
      const res = await this.pool.query(`SELECT * FROM wallets WHERE user_id = $1`, [userId]);
      return res.rows[0] ? this.mapPgWallet(res.rows[0]) : null;
    }
    return this.wallets.get(userId) || null;
  }

  /**
   * ATOMIC PASSWORD-RESET REQUEST RESERVATION (STRICT ROLLING 24-HOUR WINDOW)
   * Uses PostgreSQL advisory transaction lock per normalized email so concurrent requests
   * can NEVER bypass the maximum-4 limit.
   */
  async reservePasswordResetRequest(params: {
    normalizedEmail: string;
    userId: string | null;
    ipAddress: string;
    userAgent?: string;
    maxRequests: number;
    windowHours: number;
    ipMaxRequests: number;
  }): Promise<{ allowed: boolean; countInWindow: number; reason?: 'email_limit' | 'ip_limit' }> {
    const windowMs = params.windowHours * 3600_000;
    const cutoff = new Date(Date.now() - windowMs);

    if (this.mode === 'postgres') {
      return this.withPgTransaction(async client => {
        // Atomic advisory lock on normalized email prevents race-condition bypasses
        await client.query(`SELECT pg_advisory_xact_lock(hashtext($1))`, [`pwd_reset:${params.normalizedEmail}`]);

        const emailCountRes = await client.query(
          `SELECT COUNT(*)::int AS cnt FROM password_reset_requests
           WHERE normalized_email = $1 AND accepted = TRUE AND created_at > $2`,
          [params.normalizedEmail, cutoff]
        );
        const emailCount = emailCountRes.rows[0].cnt;

        if (emailCount >= params.maxRequests) {
          await client.query(
            `INSERT INTO password_reset_requests (id, user_id, normalized_email, ip_address, user_agent, accepted, blocked_reason)
             VALUES ($1, $2, $3, $4, $5, FALSE, 'email_limit')`,
            [newId('prr'), params.userId, params.normalizedEmail, params.ipAddress, params.userAgent || null]
          );
          return { allowed: false, countInWindow: emailCount, reason: 'email_limit' };
        }

        const ipCountRes = await client.query(
          `SELECT COUNT(*)::int AS cnt FROM password_reset_requests
           WHERE ip_address = $1 AND accepted = TRUE AND created_at > $2`,
          [params.ipAddress, cutoff]
        );
        const ipCount = ipCountRes.rows[0].cnt;

        if (ipCount >= params.ipMaxRequests) {
          await client.query(
            `INSERT INTO password_reset_requests (id, user_id, normalized_email, ip_address, user_agent, accepted, blocked_reason)
             VALUES ($1, $2, $3, $4, $5, FALSE, 'ip_limit')`,
            [newId('prr'), params.userId, params.normalizedEmail, params.ipAddress, params.userAgent || null]
          );
          return { allowed: false, countInWindow: emailCount, reason: 'ip_limit' };
        }

        await client.query(
          `INSERT INTO password_reset_requests (id, user_id, normalized_email, ip_address, user_agent, accepted)
           VALUES ($1, $2, $3, $4, $5, TRUE)`,
          [newId('prr'), params.userId, params.normalizedEmail, params.ipAddress, params.userAgent || null]
        );
        return { allowed: true, countInWindow: emailCount + 1 };
      });
    }

    return this.withMemoryLock(`pwd_reset:${params.normalizedEmail}`, async () => {
      const cutoffMs = cutoff.getTime();
      const emailCount = this.passwordResetRequests.filter(
        r => r.normalizedEmail === params.normalizedEmail && r.accepted && new Date(r.createdAt).getTime() > cutoffMs
      ).length;

      if (emailCount >= params.maxRequests) {
        this.passwordResetRequests.push({
          id: newId('prr'),
          userId: params.userId,
          normalizedEmail: params.normalizedEmail,
          ipAddress: params.ipAddress,
          userAgent: params.userAgent,
          accepted: false,
          blockedReason: 'email_limit',
          createdAt: new Date().toISOString(),
        });
        return { allowed: false, countInWindow: emailCount, reason: 'email_limit' };
      }

      const ipCount = this.passwordResetRequests.filter(
        r => r.ipAddress === params.ipAddress && r.accepted && new Date(r.createdAt).getTime() > cutoffMs
      ).length;

      if (ipCount >= params.ipMaxRequests) {
        this.passwordResetRequests.push({
          id: newId('prr'),
          userId: params.userId,
          normalizedEmail: params.normalizedEmail,
          ipAddress: params.ipAddress,
          userAgent: params.userAgent,
          accepted: false,
          blockedReason: 'ip_limit',
          createdAt: new Date().toISOString(),
        });
        return { allowed: false, countInWindow: emailCount, reason: 'ip_limit' };
      }

      this.passwordResetRequests.push({
        id: newId('prr'),
        userId: params.userId,
        normalizedEmail: params.normalizedEmail,
        ipAddress: params.ipAddress,
        userAgent: params.userAgent,
        accepted: true,
        createdAt: new Date().toISOString(),
      });
      return { allowed: true, countInWindow: emailCount + 1 };
    });
  }

  // --- Atomic Double-Entry Wallet Mutation ---
  async applyWalletMutation(params: {
    userId: string;
    deltaCents: number; // positive credit, negative debit
    counterAccountCode: string; // e.g. 'gateway_clearing', 'platform_revenue', 'admin_adjustment', 'referral_expense'
    txType: DbTransaction['type'];
    referenceType: string;
    referenceId: string;
    description: string;
    paymentMethod?: string;
    idempotencyKey?: string;
  }): Promise<{ wallet: DbWallet; transaction: DbTransaction; journalId: string }> {
    if (!Number.isInteger(params.deltaCents) || params.deltaCents === 0) {
      throw new Error('Invalid wallet mutation amount');
    }

    const journalId = newId('jrn');
    const txId = newId('tx');
    const now = new Date().toISOString();
    const absCents = Math.abs(params.deltaCents);

    if (this.mode === 'postgres') {
      return this.withPgTransaction(async client => {
        if (params.idempotencyKey) {
          const dup = await client.query(`SELECT * FROM transactions WHERE idempotency_key = $1`, [params.idempotencyKey]);
          if (dup.rows[0]) {
            const err = new Error('Duplicate idempotent financial request') as Error & { code?: string };
            err.code = 'DUPLICATE_TX';
            throw err;
          }
        }

        const wRes = await client.query(`SELECT * FROM wallets WHERE user_id = $1 FOR UPDATE`, [params.userId]);
        if (!wRes.rows[0]) throw new Error('Wallet not found');
        const currentBalance = Number(wRes.rows[0].balance_cents);
        const newBalance = currentBalance + params.deltaCents;
        if (newBalance < 0) {
          const err = new Error('Insufficient wallet balance') as Error & { code?: string };
          err.code = 'INSUFFICIENT_FUNDS';
          throw err;
        }

        const updatedRes = await client.query(
          `UPDATE wallets SET balance_cents = $1, version = version + 1, updated_at = NOW() WHERE id = $2 RETURNING *`,
          [newBalance, wRes.rows[0].id]
        );
        const wallet = this.mapPgWallet(updatedRes.rows[0]);

        // Double-entry journal: sum(debits) === sum(credits)
        const userDir = params.deltaCents > 0 ? 'credit' : 'debit';
        const counterDir = params.deltaCents > 0 ? 'debit' : 'credit';

        await client.query(
          `INSERT INTO wallet_ledger_entries (id, journal_id, wallet_id, account_code, direction, amount_cents, currency, balance_after_cents, reference_type, reference_id, description)
           VALUES ($1, $2, $3, 'user_wallet', $4::ledger_direction, $5, $6, $7, $8, $9, $10)`,
          [newId('lde'), journalId, wallet.id, userDir, absCents, wallet.currency, newBalance, params.referenceType, params.referenceId, params.description]
        );
        await client.query(
          `INSERT INTO wallet_ledger_entries (id, journal_id, wallet_id, account_code, direction, amount_cents, currency, balance_after_cents, reference_type, reference_id, description)
           VALUES ($1, $2, NULL, $3, $4::ledger_direction, $5, $6, NULL, $7, $8, $9)`,
          [newId('lde'), journalId, params.counterAccountCode, counterDir, absCents, wallet.currency, params.referenceType, params.referenceId, params.description]
        );

        const txRes = await client.query(
          `INSERT INTO transactions (id, user_id, amount_cents, currency, type, status, description, reference_id, payment_method, idempotency_key)
           VALUES ($1, $2, $3, $4, $5::transaction_type, 'completed', $6, $7, $8, $9)
           RETURNING *`,
          [txId, params.userId, params.deltaCents, wallet.currency, params.txType, params.description, params.referenceId, params.paymentMethod || null, params.idempotencyKey || null]
        );

        return { wallet, transaction: this.mapPgTransaction(txRes.rows[0]), journalId };
      });
    }

    return this.withMemoryLock(`wallet:${params.userId}`, async () => {
      if (params.idempotencyKey && this.transactions.some(t => t.idempotencyKey === params.idempotencyKey)) {
        const err = new Error('Duplicate idempotent financial request') as Error & { code?: string };
        err.code = 'DUPLICATE_TX';
        throw err;
      }

      const wallet = this.wallets.get(params.userId);
      if (!wallet) throw new Error('Wallet not found');

      const newBalance = wallet.balanceCents + params.deltaCents;
      if (newBalance < 0) {
        const err = new Error('Insufficient wallet balance') as Error & { code?: string };
        err.code = 'INSUFFICIENT_FUNDS';
        throw err;
      }

      wallet.balanceCents = newBalance;
      wallet.version += 1;
      wallet.updatedAt = now;

      const userDir = params.deltaCents > 0 ? 'credit' : 'debit';
      const counterDir = params.deltaCents > 0 ? 'debit' : 'credit';

      this.ledgerEntries.unshift(
        {
          id: newId('lde'),
          journalId,
          walletId: wallet.id,
          accountCode: 'user_wallet',
          direction: userDir,
          amountCents: absCents,
          currency: wallet.currency,
          balanceAfterCents: newBalance,
          referenceType: params.referenceType,
          referenceId: params.referenceId,
          description: params.description,
          createdAt: now,
        },
        {
          id: newId('lde'),
          journalId,
          walletId: null,
          accountCode: params.counterAccountCode,
          direction: counterDir,
          amountCents: absCents,
          currency: wallet.currency,
          balanceAfterCents: null,
          referenceType: params.referenceType,
          referenceId: params.referenceId,
          description: params.description,
          createdAt: now,
        }
      );

      const transaction: DbTransaction = {
        id: txId,
        userId: params.userId,
        amountCents: params.deltaCents,
        currency: wallet.currency,
        type: params.txType,
        status: 'completed',
        description: params.description,
        referenceId: params.referenceId,
        paymentMethod: params.paymentMethod,
        idempotencyKey: params.idempotencyKey,
        createdAt: now,
      };
      this.transactions.unshift(transaction);

      return { wallet: { ...wallet }, transaction, journalId };
    });
  }

  // Row mappers for PostgreSQL
  private mapPgUser(r: Record<string, unknown>): DbUser {
    return {
      id: String(r.id),
      email: String(r.email),
      normalizedEmail: String(r.normalized_email),
      passwordHash: String(r.password_hash),
      fullName: String(r.full_name),
      phone: r.phone ? String(r.phone) : undefined,
      role: r.role as UserRole,
      status: r.status as DbUser['status'],
      currency: String(r.currency),
      referralCode: String(r.referral_code),
      referredBy: r.referred_by ? String(r.referred_by) : undefined,
      emailVerified: Boolean(r.email_verified),
      emailVerifiedAt: r.email_verified_at ? new Date(String(r.email_verified_at)).toISOString() : undefined,
      failedLoginAttempts: Number(r.failed_login_attempts || 0),
      lastFailedLoginAt: r.last_failed_login_at ? new Date(String(r.last_failed_login_at)).toISOString() : undefined,
      loginThrottledUntil: r.login_throttled_until ? new Date(String(r.login_throttled_until)).toISOString() : undefined,
      requiresCaptcha: Boolean(r.requires_captcha),
      deletionRequestedAt: r.deletion_requested_at ? new Date(String(r.deletion_requested_at)).toISOString() : undefined,
      deletionReason: r.deletion_reason ? String(r.deletion_reason) : undefined,
      lastLoginAt: r.last_login_at ? new Date(String(r.last_login_at)).toISOString() : undefined,
      lastLoginIp: r.last_login_ip ? String(r.last_login_ip) : undefined,
      createdAt: new Date(String(r.created_at)).toISOString(),
      updatedAt: new Date(String(r.updated_at)).toISOString(),
    };
  }

  private mapPgWallet(r: Record<string, unknown>): DbWallet {
    return {
      id: String(r.id),
      userId: String(r.user_id),
      currency: String(r.currency),
      balanceCents: Number(r.balance_cents),
      version: Number(r.version),
      createdAt: new Date(String(r.created_at)).toISOString(),
      updatedAt: new Date(String(r.updated_at)).toISOString(),
    };
  }

  private mapPgTransaction(r: Record<string, unknown>): DbTransaction {
    return {
      id: String(r.id),
      userId: String(r.user_id),
      amountCents: Number(r.amount_cents),
      currency: String(r.currency),
      type: r.type as DbTransaction['type'],
      status: r.status as DbTransaction['status'],
      description: String(r.description),
      referenceId: r.reference_id ? String(r.reference_id) : undefined,
      paymentMethod: r.payment_method ? String(r.payment_method) : undefined,
      idempotencyKey: r.idempotency_key ? String(r.idempotency_key) : undefined,
      createdAt: new Date(String(r.created_at)).toISOString(),
    };
  }
}

export const db = new LaracellDatabase();
export { newId };
