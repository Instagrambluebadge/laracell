import { db, newId } from './repository.ts';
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
  DbWebhookEvent,
  DbWithdrawal,
} from './types.ts';
import { UserRole } from '../config/constants.ts';

function iso(v: unknown): string {
  return new Date(String(v)).toISOString();
}
function optIso(v: unknown): string | undefined {
  return v ? new Date(String(v)).toISOString() : undefined;
}
function optStr(v: unknown): string | undefined {
  return v !== null && v !== undefined && v !== '' ? String(v) : undefined;
}

function mapSession(r: Record<string, unknown>): DbSession {
  return {
    id: String(r.id),
    userId: String(r.user_id),
    tokenHash: String(r.token_hash),
    csrfTokenHash: String(r.csrf_token_hash),
    ipAddress: String(r.ip_address),
    userAgent: String(r.user_agent || ''),
    deviceLabel: optStr(r.device_label),
    mfaVerified: Boolean(r.mfa_verified),
    reauthAt: optIso(r.reauth_at),
    lastActiveAt: iso(r.last_active_at),
    expiresAt: iso(r.expires_at),
    revokedAt: optIso(r.revoked_at),
    revokedReason: optStr(r.revoked_reason),
    createdAt: iso(r.created_at),
  };
}

function mapDeposit(r: Record<string, unknown>): DbDeposit {
  return {
    id: String(r.id),
    userId: String(r.user_id),
    amountCents: Number(r.amount_cents),
    currency: String(r.currency),
    paymentMethod: r.payment_method as DbDeposit['paymentMethod'],
    providerChannel: String(r.provider_channel),
    gatewayProvider: String(r.gateway_provider),
    referenceNumber: String(r.reference_number),
    externalTxId: optStr(r.external_tx_id),
    idempotencyKey: String(r.idempotency_key),
    status: r.status as DbDeposit['status'],
    phoneNumberOrAccount: optStr(r.phone_number_or_account),
    checkoutUrl: optStr(r.checkout_url),
    flaggedSuspicious: Boolean(r.flagged_suspicious),
    flagReason: optStr(r.flag_reason),
    approvedBy: optStr(r.approved_by),
    completedAt: optIso(r.completed_at),
    adminNotes: optStr(r.admin_notes),
    createdAt: iso(r.created_at),
  };
}

function mapWithdrawal(r: Record<string, unknown>): DbWithdrawal {
  return {
    id: String(r.id),
    userId: String(r.user_id),
    amountCents: Number(r.amount_cents),
    currency: String(r.currency),
    paymentMethod: r.payment_method as DbWithdrawal['paymentMethod'],
    destination: String(r.destination),
    referenceNumber: String(r.reference_number),
    idempotencyKey: String(r.idempotency_key),
    status: r.status as DbWithdrawal['status'],
    requiresExtraReview: Boolean(r.requires_extra_review),
    reviewReason: optStr(r.review_reason),
    reviewedBy: optStr(r.reviewed_by),
    reviewedAt: optIso(r.reviewed_at),
    adminNotes: optStr(r.admin_notes),
    createdAt: iso(r.created_at),
  };
}

function mapOrder(r: Record<string, unknown>): DbSmsOrder {
  return {
    id: String(r.id),
    userId: String(r.user_id),
    serviceId: String(r.service_id),
    countryId: String(r.country_id),
    providerId: optStr(r.provider_id),
    providerOrderId: optStr(r.provider_order_id),
    phoneNumber: String(r.phone_number),
    priceCents: Number(r.price_cents),
    currency: String(r.currency),
    numberType: r.number_type as DbSmsOrder['numberType'],
    status: r.status as DbSmsOrder['status'],
    idempotencyKey: String(r.idempotency_key),
    smsCode: optStr(r.sms_code),
    fullSmsMessage: optStr(r.full_sms_message),
    rentalDurationHours: r.rental_duration_hours ? Number(r.rental_duration_hours) : undefined,
    canCancelUntil: iso(r.can_cancel_until),
    expiresAt: iso(r.expires_at),
    createdAt: iso(r.created_at),
    updatedAt: iso(r.updated_at),
  };
}

// --- Sessions ---
export async function createSession(params: Omit<DbSession, 'id' | 'createdAt' | 'lastActiveAt'>): Promise<DbSession> {
  const now = new Date().toISOString();
  const s: DbSession = { id: newId('ses'), ...params, lastActiveAt: now, createdAt: now };
  const pool = db.getPgPool();
  if (db.mode === 'postgres' && pool) {
    await pool.query(
      `INSERT INTO auth_sessions (id, user_id, token_hash, csrf_token_hash, ip_address, user_agent, device_label, mfa_verified, reauth_at, last_active_at, expires_at)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)`,
      [s.id, s.userId, s.tokenHash, s.csrfTokenHash, s.ipAddress, s.userAgent, s.deviceLabel || null, s.mfaVerified, s.reauthAt || null, s.lastActiveAt, s.expiresAt]
    );
    return s;
  }
  db.sessions.set(s.id, s);
  return s;
}

export async function getSessionByTokenHash(tokenHash: string): Promise<DbSession | null> {
  const pool = db.getPgPool();
  if (db.mode === 'postgres' && pool) {
    const res = await pool.query(`SELECT * FROM auth_sessions WHERE token_hash = $1 LIMIT 1`, [tokenHash]);
    return res.rows[0] ? mapSession(res.rows[0]) : null;
  }
  for (const s of db.sessions.values()) {
    if (s.tokenHash === tokenHash) return s;
  }
  return null;
}

export async function getSessionById(id: string): Promise<DbSession | null> {
  const pool = db.getPgPool();
  if (db.mode === 'postgres' && pool) {
    const res = await pool.query(`SELECT * FROM auth_sessions WHERE id = $1 LIMIT 1`, [id]);
    return res.rows[0] ? mapSession(res.rows[0]) : null;
  }
  return db.sessions.get(id) || null;
}

export async function updateSession(id: string, updates: Partial<DbSession>): Promise<void> {
  const pool = db.getPgPool();
  if (db.mode === 'postgres' && pool) {
    const sets: string[] = [];
    const vals: unknown[] = [];
    const push = (col: string, val: unknown) => {
      vals.push(val);
      sets.push(`${col} = $${vals.length}`);
    };
    if (updates.lastActiveAt !== undefined) push('last_active_at', updates.lastActiveAt);
    if (updates.mfaVerified !== undefined) push('mfa_verified', updates.mfaVerified);
    if (updates.reauthAt !== undefined) push('reauth_at', updates.reauthAt);
    if (updates.revokedAt !== undefined) push('revoked_at', updates.revokedAt);
    if (updates.revokedReason !== undefined) push('revoked_reason', updates.revokedReason);
    if (sets.length === 0) return;
    vals.push(id);
    await pool.query(`UPDATE auth_sessions SET ${sets.join(', ')} WHERE id = $${vals.length}`, vals);
    return;
  }
  const s = db.sessions.get(id);
  if (s) db.sessions.set(id, { ...s, ...updates });
}

export async function listUserSessions(userId: string): Promise<DbSession[]> {
  const pool = db.getPgPool();
  if (db.mode === 'postgres' && pool) {
    const res = await pool.query(
      `SELECT * FROM auth_sessions WHERE user_id = $1 AND revoked_at IS NULL AND expires_at > NOW() ORDER BY last_active_at DESC`,
      [userId]
    );
    return res.rows.map(mapSession);
  }
  const now = Date.now();
  return Array.from(db.sessions.values())
    .filter(s => s.userId === userId && !s.revokedAt && new Date(s.expiresAt).getTime() > now)
    .sort((a, b) => new Date(b.lastActiveAt).getTime() - new Date(a.lastActiveAt).getTime());
}

export async function revokeUserSessions(userId: string, reason: string, exceptSessionId?: string): Promise<void> {
  const now = new Date().toISOString();
  const pool = db.getPgPool();
  if (db.mode === 'postgres' && pool) {
    if (exceptSessionId) {
      await pool.query(
        `UPDATE auth_sessions SET revoked_at = $1, revoked_reason = $2 WHERE user_id = $3 AND id <> $4 AND revoked_at IS NULL`,
        [now, reason, userId, exceptSessionId]
      );
    } else {
      await pool.query(
        `UPDATE auth_sessions SET revoked_at = $1, revoked_reason = $2 WHERE user_id = $3 AND revoked_at IS NULL`,
        [now, reason, userId]
      );
    }
    return;
  }
  for (const [id, s] of db.sessions.entries()) {
    if (s.userId === userId && !s.revokedAt && id !== exceptSessionId) {
      db.sessions.set(id, { ...s, revokedAt: now, revokedReason: reason });
    }
  }
}

// --- Email Verification Tokens ---
export async function createEmailVerificationToken(userId: string, tokenHash: string, expiresAt: string): Promise<DbEmailVerificationToken> {
  const rec: DbEmailVerificationToken = { id: newId('evt'), userId, tokenHash, expiresAt, createdAt: new Date().toISOString() };
  const pool = db.getPgPool();
  if (db.mode === 'postgres' && pool) {
    await pool.query(
      `INSERT INTO email_verification_tokens (id, user_id, token_hash, expires_at) VALUES ($1,$2,$3,$4)`,
      [rec.id, rec.userId, rec.tokenHash, rec.expiresAt]
    );
    return rec;
  }
  db.emailVerifications.set(rec.tokenHash, rec);
  return rec;
}

export async function consumeEmailVerificationToken(tokenHash: string): Promise<DbEmailVerificationToken | null> {
  const now = new Date().toISOString();
  const pool = db.getPgPool();
  if (db.mode === 'postgres' && pool) {
    const res = await pool.query(
      `UPDATE email_verification_tokens SET used_at = $1
       WHERE token_hash = $2 AND used_at IS NULL AND expires_at > NOW()
       RETURNING *`,
      [now, tokenHash]
    );
    if (!res.rows[0]) return null;
    const r = res.rows[0];
    return { id: String(r.id), userId: String(r.user_id), tokenHash: String(r.token_hash), expiresAt: iso(r.expires_at), usedAt: optIso(r.used_at), createdAt: iso(r.created_at) };
  }
  const rec = db.emailVerifications.get(tokenHash);
  if (!rec || rec.usedAt || new Date(rec.expiresAt).getTime() <= Date.now()) return null;
  rec.usedAt = now;
  db.emailVerifications.set(tokenHash, rec);
  return rec;
}

// --- Password Reset Tokens (single-use, SHA-256 hashed, 15m TTL) ---
export async function createPasswordResetToken(params: {
  userId: string;
  tokenHash: string;
  expiresAt: string;
  ipAddress: string;
}): Promise<DbPasswordResetToken> {
  const rec: DbPasswordResetToken = { id: newId('prt'), ...params, createdAt: new Date().toISOString() };
  const pool = db.getPgPool();
  if (db.mode === 'postgres' && pool) {
    await pool.query(
      `INSERT INTO password_reset_tokens (id, user_id, token_hash, expires_at, ip_address) VALUES ($1,$2,$3,$4,$5)`,
      [rec.id, rec.userId, rec.tokenHash, rec.expiresAt, rec.ipAddress]
    );
    return rec;
  }
  db.passwordResetTokens.set(rec.tokenHash, rec);
  return rec;
}

export async function consumePasswordResetToken(tokenHash: string): Promise<DbPasswordResetToken | null> {
  const now = new Date().toISOString();
  const pool = db.getPgPool();
  if (db.mode === 'postgres' && pool) {
    const res = await pool.query(
      `UPDATE password_reset_tokens SET used_at = $1
       WHERE token_hash = $2 AND used_at IS NULL AND expires_at > NOW()
       RETURNING *`,
      [now, tokenHash]
    );
    if (!res.rows[0]) return null;
    const r = res.rows[0];
    return { id: String(r.id), userId: String(r.user_id), tokenHash: String(r.token_hash), expiresAt: iso(r.expires_at), usedAt: optIso(r.used_at), ipAddress: String(r.ip_address), createdAt: iso(r.created_at) };
  }
  const rec = db.passwordResetTokens.get(tokenHash);
  if (!rec || rec.usedAt || new Date(rec.expiresAt).getTime() <= Date.now()) return null;
  rec.usedAt = now;
  db.passwordResetTokens.set(tokenHash, rec);
  return rec;
}

export async function invalidateUserResetTokens(userId: string): Promise<void> {
  const now = new Date().toISOString();
  const pool = db.getPgPool();
  if (db.mode === 'postgres' && pool) {
    await pool.query(
      `UPDATE password_reset_tokens SET used_at = $1 WHERE user_id = $2 AND used_at IS NULL`,
      [now, userId]
    );
    return;
  }
  for (const [hash, rec] of db.passwordResetTokens.entries()) {
    if (rec.userId === userId && !rec.usedAt) {
      db.passwordResetTokens.set(hash, { ...rec, usedAt: now });
    }
  }
}

// --- MFA Credentials & Recovery Codes ---
export async function getMfaCredential(userId: string): Promise<DbMfaCredential | null> {
  const pool = db.getPgPool();
  if (db.mode === 'postgres' && pool) {
    const res = await pool.query(`SELECT * FROM mfa_credentials WHERE user_id = $1 LIMIT 1`, [userId]);
    if (!res.rows[0]) return null;
    const r = res.rows[0];
    return {
      id: String(r.id),
      userId: String(r.user_id),
      secretEncrypted: String(r.secret_encrypted),
      enabled: Boolean(r.enabled),
      verifiedAt: optIso(r.verified_at),
      createdAt: iso(r.created_at),
      updatedAt: iso(r.updated_at),
    };
  }
  return db.mfaCredentials.get(userId) || null;
}

export async function upsertMfaCredential(userId: string, secretEncrypted: string, enabled: boolean): Promise<DbMfaCredential> {
  const now = new Date().toISOString();
  const rec: DbMfaCredential = {
    id: newId('mfa'),
    userId,
    secretEncrypted,
    enabled,
    verifiedAt: enabled ? now : undefined,
    createdAt: now,
    updatedAt: now,
  };
  const pool = db.getPgPool();
  if (db.mode === 'postgres' && pool) {
    await pool.query(
      `INSERT INTO mfa_credentials (id, user_id, secret_encrypted, enabled, verified_at, updated_at)
       VALUES ($1,$2,$3,$4,$5,NOW())
       ON CONFLICT (user_id) DO UPDATE SET secret_encrypted = $3, enabled = $4, verified_at = $5, updated_at = NOW()`,
      [rec.id, userId, secretEncrypted, enabled, enabled ? now : null]
    );
    return rec;
  }
  db.mfaCredentials.set(userId, rec);
  return rec;
}

export async function deleteMfaData(userId: string): Promise<void> {
  const pool = db.getPgPool();
  if (db.mode === 'postgres' && pool) {
    await pool.query(`DELETE FROM mfa_recovery_codes WHERE user_id = $1`, [userId]);
    await pool.query(`DELETE FROM mfa_credentials WHERE user_id = $1`, [userId]);
    return;
  }
  db.mfaCredentials.delete(userId);
  db.mfaRecoveryCodes = db.mfaRecoveryCodes.filter(c => c.userId !== userId);
}

export async function replaceRecoveryCodes(userId: string, codeHashes: string[]): Promise<void> {
  const now = new Date().toISOString();
  const pool = db.getPgPool();
  if (db.mode === 'postgres' && pool) {
    await db.withPgTransaction(async client => {
      await client.query(`DELETE FROM mfa_recovery_codes WHERE user_id = $1`, [userId]);
      for (const hash of codeHashes) {
        await client.query(
          `INSERT INTO mfa_recovery_codes (id, user_id, code_hash) VALUES ($1,$2,$3)`,
          [newId('mrc'), userId, hash]
        );
      }
    });
    return;
  }
  db.mfaRecoveryCodes = db.mfaRecoveryCodes.filter(c => c.userId !== userId);
  for (const codeHash of codeHashes) {
    db.mfaRecoveryCodes.push({ id: newId('mrc'), userId, codeHash, createdAt: now });
  }
}

export async function consumeRecoveryCode(userId: string, codeHash: string): Promise<boolean> {
  const now = new Date().toISOString();
  const pool = db.getPgPool();
  if (db.mode === 'postgres' && pool) {
    const res = await pool.query(
      `UPDATE mfa_recovery_codes SET used_at = $1 WHERE user_id = $2 AND code_hash = $3 AND used_at IS NULL RETURNING id`,
      [now, userId, codeHash]
    );
    return (res.rowCount ?? 0) > 0;
  }
  const found = db.mfaRecoveryCodes.find(c => c.userId === userId && c.codeHash === codeHash && !c.usedAt);
  if (!found) return false;
  found.usedAt = now;
  return true;
}

export async function countRemainingRecoveryCodes(userId: string): Promise<number> {
  const pool = db.getPgPool();
  if (db.mode === 'postgres' && pool) {
    const res = await pool.query(`SELECT COUNT(*)::int AS cnt FROM mfa_recovery_codes WHERE user_id = $1 AND used_at IS NULL`, [userId]);
    return res.rows[0].cnt;
  }
  return db.mfaRecoveryCodes.filter(c => c.userId === userId && !c.usedAt).length;
}

// --- Login Activity ---
export async function recordLoginActivity(entry: Omit<DbLoginActivity, 'id' | 'createdAt'>): Promise<void> {
  const rec: DbLoginActivity = { id: newId('lga'), ...entry, createdAt: new Date().toISOString() };
  const pool = db.getPgPool();
  if (db.mode === 'postgres' && pool) {
    await pool.query(
      `INSERT INTO login_activity (id, user_id, email_attempt, ip_address, user_agent, success, failure_reason, suspicious)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8)`,
      [rec.id, rec.userId, rec.emailAttempt, rec.ipAddress, rec.userAgent, rec.success, rec.failureReason || null, rec.suspicious]
    );
    return;
  }
  db.loginActivities.unshift(rec);
  if (db.loginActivities.length > 5000) db.loginActivities.pop();
}

export async function listUserLoginActivity(userId: string, limit: number = 25): Promise<DbLoginActivity[]> {
  const pool = db.getPgPool();
  if (db.mode === 'postgres' && pool) {
    const res = await pool.query(
      `SELECT * FROM login_activity WHERE user_id = $1 ORDER BY created_at DESC LIMIT $2`,
      [userId, limit]
    );
    return res.rows.map(r => ({
      id: String(r.id),
      userId: optStr(r.user_id) || null,
      emailAttempt: String(r.email_attempt),
      ipAddress: String(r.ip_address),
      userAgent: String(r.user_agent || ''),
      success: Boolean(r.success),
      failureReason: optStr(r.failure_reason),
      suspicious: Boolean(r.suspicious),
      createdAt: iso(r.created_at),
    }));
  }
  return db.loginActivities.filter(l => l.userId === userId).slice(0, limit);
}

// --- Transactions & Ledger ---
export async function listTransactions(userId?: string, limit: number = 100): Promise<DbTransaction[]> {
  const pool = db.getPgPool();
  if (db.mode === 'postgres' && pool) {
    const res = userId
      ? await pool.query(`SELECT * FROM transactions WHERE user_id = $1 ORDER BY created_at DESC LIMIT $2`, [userId, limit])
      : await pool.query(`SELECT * FROM transactions ORDER BY created_at DESC LIMIT $1`, [limit]);
    return res.rows.map(r => ({
      id: String(r.id),
      userId: String(r.user_id),
      amountCents: Number(r.amount_cents),
      currency: String(r.currency),
      type: r.type as DbTransaction['type'],
      status: r.status as DbTransaction['status'],
      description: String(r.description),
      referenceId: optStr(r.reference_id),
      paymentMethod: optStr(r.payment_method),
      idempotencyKey: optStr(r.idempotency_key),
      createdAt: iso(r.created_at),
    }));
  }
  const items = userId ? db.transactions.filter(t => t.userId === userId) : db.transactions;
  return items.slice(0, limit);
}

export async function listLedgerEntries(walletId?: string, limit: number = 100): Promise<DbLedgerEntry[]> {
  const pool = db.getPgPool();
  if (db.mode === 'postgres' && pool) {
    const res = walletId
      ? await pool.query(`SELECT * FROM wallet_ledger_entries WHERE wallet_id = $1 ORDER BY created_at DESC LIMIT $2`, [walletId, limit])
      : await pool.query(`SELECT * FROM wallet_ledger_entries ORDER BY created_at DESC LIMIT $1`, [limit]);
    return res.rows.map(r => ({
      id: String(r.id),
      journalId: String(r.journal_id),
      walletId: optStr(r.wallet_id) || null,
      accountCode: String(r.account_code),
      direction: r.direction as 'debit' | 'credit',
      amountCents: Number(r.amount_cents),
      currency: String(r.currency),
      balanceAfterCents: r.balance_after_cents !== null ? Number(r.balance_after_cents) : null,
      referenceType: String(r.reference_type),
      referenceId: String(r.reference_id),
      description: String(r.description),
      createdAt: iso(r.created_at),
    }));
  }
  const items = walletId ? db.ledgerEntries.filter(e => e.walletId === walletId) : db.ledgerEntries;
  return items.slice(0, limit);
}

// --- Deposits ---
export async function createDeposit(d: Omit<DbDeposit, 'id' | 'createdAt'>): Promise<DbDeposit> {
  const rec: DbDeposit = { id: newId('dep'), ...d, createdAt: new Date().toISOString() };
  const pool = db.getPgPool();
  if (db.mode === 'postgres' && pool) {
    await pool.query(
      `INSERT INTO deposits (id, user_id, amount_cents, currency, payment_method, provider_channel, gateway_provider, reference_number, external_tx_id, idempotency_key, status, phone_number_or_account, checkout_url, flagged_suspicious, flag_reason)
       VALUES ($1,$2,$3,$4,$5::payment_method_type,$6,$7,$8,$9,$10,$11::transaction_status,$12,$13,$14,$15)`,
      [rec.id, rec.userId, rec.amountCents, rec.currency, rec.paymentMethod, rec.providerChannel, rec.gatewayProvider, rec.referenceNumber, rec.externalTxId || null, rec.idempotencyKey, rec.status, rec.phoneNumberOrAccount || null, rec.checkoutUrl || null, rec.flaggedSuspicious, rec.flagReason || null]
    );
    return rec;
  }
  db.deposits.set(rec.id, rec);
  return rec;
}

export async function getDepositById(id: string): Promise<DbDeposit | null> {
  const pool = db.getPgPool();
  if (db.mode === 'postgres' && pool) {
    const res = await pool.query(`SELECT * FROM deposits WHERE id = $1 LIMIT 1`, [id]);
    return res.rows[0] ? mapDeposit(res.rows[0]) : null;
  }
  return db.deposits.get(id) || null;
}

export async function getDepositByRef(ref: string): Promise<DbDeposit | null> {
  const pool = db.getPgPool();
  if (db.mode === 'postgres' && pool) {
    const res = await pool.query(`SELECT * FROM deposits WHERE reference_number = $1 LIMIT 1`, [ref]);
    return res.rows[0] ? mapDeposit(res.rows[0]) : null;
  }
  for (const d of db.deposits.values()) {
    if (d.referenceNumber === ref) return d;
  }
  return null;
}

export async function getDepositByIdempotencyKey(key: string): Promise<DbDeposit | null> {
  const pool = db.getPgPool();
  if (db.mode === 'postgres' && pool) {
    const res = await pool.query(`SELECT * FROM deposits WHERE idempotency_key = $1 LIMIT 1`, [key]);
    return res.rows[0] ? mapDeposit(res.rows[0]) : null;
  }
  for (const d of db.deposits.values()) {
    if (d.idempotencyKey === key) return d;
  }
  return null;
}

export async function updateDeposit(id: string, updates: Partial<DbDeposit>): Promise<DbDeposit | null> {
  const pool = db.getPgPool();
  if (db.mode === 'postgres' && pool) {
    const sets: string[] = [];
    const vals: unknown[] = [];
    const push = (col: string, val: unknown, cast = '') => {
      vals.push(val);
      sets.push(`${col} = $${vals.length}${cast}`);
    };
    if (updates.status !== undefined) push('status', updates.status, '::transaction_status');
    if (updates.approvedBy !== undefined) push('approved_by', updates.approvedBy);
    if (updates.completedAt !== undefined) push('completed_at', updates.completedAt);
    if (updates.adminNotes !== undefined) push('admin_notes', updates.adminNotes);
    if (updates.externalTxId !== undefined) push('external_tx_id', updates.externalTxId);
    if (updates.checkoutUrl !== undefined) push('checkout_url', updates.checkoutUrl);
    if (sets.length === 0) return getDepositById(id);
    vals.push(id);
    const res = await pool.query(`UPDATE deposits SET ${sets.join(', ')} WHERE id = $${vals.length} RETURNING *`, vals);
    return res.rows[0] ? mapDeposit(res.rows[0]) : null;
  }
  const existing = db.deposits.get(id);
  if (!existing) return null;
  const updated = { ...existing, ...updates };
  db.deposits.set(id, updated);
  return updated;
}

export async function listDeposits(userId?: string): Promise<DbDeposit[]> {
  const pool = db.getPgPool();
  if (db.mode === 'postgres' && pool) {
    const res = userId
      ? await pool.query(`SELECT * FROM deposits WHERE user_id = $1 ORDER BY created_at DESC LIMIT 200`, [userId])
      : await pool.query(`SELECT * FROM deposits ORDER BY created_at DESC LIMIT 300`);
    return res.rows.map(mapDeposit);
  }
  const items = Array.from(db.deposits.values());
  return (userId ? items.filter(d => d.userId === userId) : items).sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
  );
}

// --- Withdrawals ---
export async function createWithdrawal(w: Omit<DbWithdrawal, 'id' | 'createdAt'>): Promise<DbWithdrawal> {
  const rec: DbWithdrawal = { id: newId('wdr'), ...w, createdAt: new Date().toISOString() };
  const pool = db.getPgPool();
  if (db.mode === 'postgres' && pool) {
    await pool.query(
      `INSERT INTO withdrawals (id, user_id, amount_cents, currency, payment_method, destination, reference_number, idempotency_key, status, requires_extra_review, review_reason)
       VALUES ($1,$2,$3,$4,$5::payment_method_type,$6,$7,$8,$9::transaction_status,$10,$11)`,
      [rec.id, rec.userId, rec.amountCents, rec.currency, rec.paymentMethod, rec.destination, rec.referenceNumber, rec.idempotencyKey, rec.status, rec.requiresExtraReview, rec.reviewReason || null]
    );
    return rec;
  }
  db.withdrawals.set(rec.id, rec);
  return rec;
}

export async function getWithdrawalById(id: string): Promise<DbWithdrawal | null> {
  const pool = db.getPgPool();
  if (db.mode === 'postgres' && pool) {
    const res = await pool.query(`SELECT * FROM withdrawals WHERE id = $1 LIMIT 1`, [id]);
    return res.rows[0] ? mapWithdrawal(res.rows[0]) : null;
  }
  return db.withdrawals.get(id) || null;
}

export async function getWithdrawalByIdempotencyKey(key: string): Promise<DbWithdrawal | null> {
  const pool = db.getPgPool();
  if (db.mode === 'postgres' && pool) {
    const res = await pool.query(`SELECT * FROM withdrawals WHERE idempotency_key = $1 LIMIT 1`, [key]);
    return res.rows[0] ? mapWithdrawal(res.rows[0]) : null;
  }
  for (const w of db.withdrawals.values()) {
    if (w.idempotencyKey === key) return w;
  }
  return null;
}

export async function updateWithdrawal(id: string, updates: Partial<DbWithdrawal>): Promise<DbWithdrawal | null> {
  const pool = db.getPgPool();
  if (db.mode === 'postgres' && pool) {
    const sets: string[] = [];
    const vals: unknown[] = [];
    const push = (col: string, val: unknown, cast = '') => {
      vals.push(val);
      sets.push(`${col} = $${vals.length}${cast}`);
    };
    if (updates.status !== undefined) push('status', updates.status, '::transaction_status');
    if (updates.reviewedBy !== undefined) push('reviewed_by', updates.reviewedBy);
    if (updates.reviewedAt !== undefined) push('reviewed_at', updates.reviewedAt);
    if (updates.adminNotes !== undefined) push('admin_notes', updates.adminNotes);
    if (sets.length === 0) return getWithdrawalById(id);
    vals.push(id);
    const res = await pool.query(`UPDATE withdrawals SET ${sets.join(', ')} WHERE id = $${vals.length} RETURNING *`, vals);
    return res.rows[0] ? mapWithdrawal(res.rows[0]) : null;
  }
  const existing = db.withdrawals.get(id);
  if (!existing) return null;
  const updated = { ...existing, ...updates };
  db.withdrawals.set(id, updated);
  return updated;
}

export async function listWithdrawals(userId?: string): Promise<DbWithdrawal[]> {
  const pool = db.getPgPool();
  if (db.mode === 'postgres' && pool) {
    const res = userId
      ? await pool.query(`SELECT * FROM withdrawals WHERE user_id = $1 ORDER BY created_at DESC LIMIT 200`, [userId])
      : await pool.query(`SELECT * FROM withdrawals ORDER BY created_at DESC LIMIT 300`);
    return res.rows.map(mapWithdrawal);
  }
  const items = Array.from(db.withdrawals.values());
  return (userId ? items.filter(w => w.userId === userId) : items).sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
  );
}

// --- Webhook Deduplication ---
export async function recordWebhookEventOnce(e: Omit<DbWebhookEvent, 'id' | 'createdAt'>): Promise<{ duplicate: boolean; event: DbWebhookEvent }> {
  const rec: DbWebhookEvent = { id: newId('whk'), ...e, createdAt: new Date().toISOString() };
  const pool = db.getPgPool();
  if (db.mode === 'postgres' && pool) {
    try {
      await pool.query(
        `INSERT INTO payment_webhook_events (id, gateway, event_id, reference_number, signature_valid, payload_hash, processed)
         VALUES ($1,$2,$3,$4,$5,$6,$7)`,
        [rec.id, rec.gateway, rec.eventId, rec.referenceNumber, rec.signatureValid, rec.payloadHash, rec.processed]
      );
      return { duplicate: false, event: rec };
    } catch (err) {
      const pgErr = err as { code?: string };
      if (pgErr.code === '23505') return { duplicate: true, event: rec };
      throw err;
    }
  }
  const key = `${e.gateway}:${e.eventId}`;
  if (db.webhookEvents.has(key)) return { duplicate: true, event: db.webhookEvents.get(key)! };
  db.webhookEvents.set(key, rec);
  return { duplicate: false, event: rec };
}

export async function markWebhookProcessed(gateway: string, eventId: string): Promise<void> {
  const pool = db.getPgPool();
  if (db.mode === 'postgres' && pool) {
    await pool.query(`UPDATE payment_webhook_events SET processed = TRUE WHERE gateway = $1 AND event_id = $2`, [gateway, eventId]);
    return;
  }
  const key = `${gateway}:${eventId}`;
  const existing = db.webhookEvents.get(key);
  if (existing) existing.processed = true;
}

// --- Catalog ---
export async function listCountries(): Promise<DbCountry[]> {
  const pool = db.getPgPool();
  if (db.mode === 'postgres' && pool) {
    const res = await pool.query(`SELECT * FROM countries ORDER BY name ASC`);
    return res.rows.map(r => ({
      id: String(r.id),
      name: String(r.name),
      code: String(r.code),
      dialCode: String(r.dial_code),
      flag: String(r.flag),
      providerCode: String(r.provider_code),
      basePriceCents: Number(r.base_price_cents),
      markupPercent: Number(r.markup_percent),
      active: Boolean(r.active),
      availableCount: Number(r.available_count),
    }));
  }
  return Array.from(db.countries.values());
}

export async function getCountryById(id: string): Promise<DbCountry | null> {
  const pool = db.getPgPool();
  if (db.mode === 'postgres' && pool) {
    const res = await pool.query(`SELECT * FROM countries WHERE id = $1 LIMIT 1`, [id]);
    if (!res.rows[0]) return null;
    const r = res.rows[0];
    return {
      id: String(r.id),
      name: String(r.name),
      code: String(r.code),
      dialCode: String(r.dial_code),
      flag: String(r.flag),
      providerCode: String(r.provider_code),
      basePriceCents: Number(r.base_price_cents),
      markupPercent: Number(r.markup_percent),
      active: Boolean(r.active),
      availableCount: Number(r.available_count),
    };
  }
  return db.countries.get(id) || null;
}

export async function upsertCountry(c: DbCountry): Promise<DbCountry> {
  const pool = db.getPgPool();
  if (db.mode === 'postgres' && pool) {
    await pool.query(
      `INSERT INTO countries (id, name, code, dial_code, flag, provider_code, base_price_cents, markup_percent, active, available_count)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)
       ON CONFLICT (id) DO UPDATE SET name=$2, code=$3, dial_code=$4, flag=$5, provider_code=$6, base_price_cents=$7, markup_percent=$8, active=$9, available_count=$10`,
      [c.id, c.name, c.code, c.dialCode, c.flag, c.providerCode, c.basePriceCents, c.markupPercent, c.active, c.availableCount]
    );
    return c;
  }
  db.countries.set(c.id, c);
  return c;
}

export async function listServices(): Promise<DbServiceItem[]> {
  const pool = db.getPgPool();
  if (db.mode === 'postgres' && pool) {
    const res = await pool.query(`SELECT * FROM services ORDER BY popular DESC, name ASC`);
    return res.rows.map(r => ({
      id: String(r.id),
      name: String(r.name),
      category: String(r.category),
      iconKey: String(r.icon_key),
      basePriceCents: Number(r.base_price_cents),
      markupPercent: Number(r.markup_percent),
      active: Boolean(r.active),
      popular: Boolean(r.popular),
    }));
  }
  return Array.from(db.services.values());
}

export async function getServiceById(id: string): Promise<DbServiceItem | null> {
  const pool = db.getPgPool();
  if (db.mode === 'postgres' && pool) {
    const res = await pool.query(`SELECT * FROM services WHERE id = $1 LIMIT 1`, [id]);
    if (!res.rows[0]) return null;
    const r = res.rows[0];
    return {
      id: String(r.id),
      name: String(r.name),
      category: String(r.category),
      iconKey: String(r.icon_key),
      basePriceCents: Number(r.base_price_cents),
      markupPercent: Number(r.markup_percent),
      active: Boolean(r.active),
      popular: Boolean(r.popular),
    };
  }
  return db.services.get(id) || null;
}

export async function upsertService(s: DbServiceItem): Promise<DbServiceItem> {
  const pool = db.getPgPool();
  if (db.mode === 'postgres' && pool) {
    await pool.query(
      `INSERT INTO services (id, name, category, icon_key, base_price_cents, markup_percent, active, popular)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8)
       ON CONFLICT (id) DO UPDATE SET name=$2, category=$3, icon_key=$4, base_price_cents=$5, markup_percent=$6, active=$7, popular=$8`,
      [s.id, s.name, s.category, s.iconKey, s.basePriceCents, s.markupPercent, s.active, s.popular]
    );
    return s;
  }
  db.services.set(s.id, s);
  return s;
}

// --- SMS Providers & Encrypted Credentials ---
export async function listSmsProviders(): Promise<DbSmsProvider[]> {
  const pool = db.getPgPool();
  if (db.mode === 'postgres' && pool) {
    const res = await pool.query(`SELECT * FROM sms_providers ORDER BY priority ASC, created_at ASC`);
    return res.rows.map(r => ({
      id: String(r.id),
      name: String(r.name),
      apiUrl: String(r.api_url),
      protocol: String(r.protocol),
      status: r.status as DbSmsProvider['status'],
      isDefault: Boolean(r.is_default),
      isSandbox: Boolean(r.is_sandbox),
      priority: Number(r.priority),
      timeoutMs: Number(r.timeout_ms),
      maxRetries: Number(r.max_retries),
      pingMs: Number(r.ping_ms),
      successRate: Number(r.success_rate),
      supportedCountriesCount: Number(r.supported_countries_count),
      notes: optStr(r.notes),
      createdAt: iso(r.created_at),
      updatedAt: iso(r.updated_at),
    }));
  }
  return Array.from(db.smsProviders.values()).sort((a, b) => a.priority - b.priority);
}

export async function upsertSmsProvider(p: Omit<DbSmsProvider, 'id' | 'createdAt' | 'updatedAt'> & { id?: string }): Promise<DbSmsProvider> {
  const now = new Date().toISOString();
  const id = p.id || newId('prv');
  const rec: DbSmsProvider = { ...p, id, createdAt: now, updatedAt: now };
  const pool = db.getPgPool();
  if (db.mode === 'postgres' && pool) {
    await pool.query(
      `INSERT INTO sms_providers (id, name, api_url, protocol, status, is_default, is_sandbox, priority, timeout_ms, max_retries, ping_ms, success_rate, supported_countries_count, notes, updated_at)
       VALUES ($1,$2,$3,$4,$5::provider_status,$6,$7,$8,$9,$10,$11,$12,$13,$14,NOW())
       ON CONFLICT (id) DO UPDATE SET name=$2, api_url=$3, protocol=$4, status=$5::provider_status, is_default=$6, is_sandbox=$7, priority=$8, timeout_ms=$9, max_retries=$10, supported_countries_count=$13, notes=$14, updated_at=NOW()`,
      [rec.id, rec.name, rec.apiUrl, rec.protocol, rec.status, rec.isDefault, rec.isSandbox, rec.priority, rec.timeoutMs, rec.maxRetries, rec.pingMs, rec.successRate, rec.supportedCountriesCount, rec.notes || null]
    );
    return rec;
  }
  db.smsProviders.set(id, rec);
  return rec;
}

export async function deleteSmsProvider(id: string): Promise<void> {
  const pool = db.getPgPool();
  if (db.mode === 'postgres' && pool) {
    await pool.query(`DELETE FROM sms_providers WHERE id = $1`, [id]);
    return;
  }
  db.smsProviders.delete(id);
  db.providerCredentials.delete(id);
}

export async function upsertProviderCredential(providerId: string, apiKeyEncrypted: string, apiSecretEncrypted: string | undefined, updatedBy: string): Promise<void> {
  const now = new Date().toISOString();
  const pool = db.getPgPool();
  if (db.mode === 'postgres' && pool) {
    await pool.query(
      `INSERT INTO provider_credentials (id, provider_id, api_key_encrypted, api_secret_encrypted, key_version, updated_by, updated_at)
       VALUES ($1,$2,$3,$4,1,$5,NOW())
       ON CONFLICT (provider_id) DO UPDATE SET
         api_key_encrypted = $3,
         api_secret_encrypted = COALESCE($4, provider_credentials.api_secret_encrypted),
         key_version = provider_credentials.key_version + 1,
         updated_by = $5,
         updated_at = NOW()`,
      [newId('pcr'), providerId, apiKeyEncrypted, apiSecretEncrypted || null, updatedBy]
    );
    return;
  }
  const existing = db.providerCredentials.get(providerId);
  const rec: DbProviderCredential = {
    id: existing?.id || newId('pcr'),
    providerId,
    apiKeyEncrypted,
    apiSecretEncrypted: apiSecretEncrypted ?? existing?.apiSecretEncrypted,
    keyVersion: (existing?.keyVersion || 0) + 1,
    updatedBy,
    updatedAt: now,
  };
  db.providerCredentials.set(providerId, rec);
}

export async function getProviderCredential(providerId: string): Promise<DbProviderCredential | null> {
  const pool = db.getPgPool();
  if (db.mode === 'postgres' && pool) {
    const res = await pool.query(`SELECT * FROM provider_credentials WHERE provider_id = $1 LIMIT 1`, [providerId]);
    if (!res.rows[0]) return null;
    const r = res.rows[0];
    return {
      id: String(r.id),
      providerId: String(r.provider_id),
      apiKeyEncrypted: String(r.api_key_encrypted),
      apiSecretEncrypted: optStr(r.api_secret_encrypted),
      keyVersion: Number(r.key_version),
      updatedBy: optStr(r.updated_by),
      updatedAt: iso(r.updated_at),
    };
  }
  return db.providerCredentials.get(providerId) || null;
}

export async function hasProviderCredential(providerId: string): Promise<boolean> {
  return Boolean(await getProviderCredential(providerId));
}

// --- SMS Orders & Messages ---
export async function createSmsOrder(o: Omit<DbSmsOrder, 'id' | 'createdAt' | 'updatedAt'>): Promise<DbSmsOrder> {
  const now = new Date().toISOString();
  const rec: DbSmsOrder = { id: newId('ord'), ...o, createdAt: now, updatedAt: now };
  const pool = db.getPgPool();
  if (db.mode === 'postgres' && pool) {
    await pool.query(
      `INSERT INTO sms_orders (id, user_id, service_id, country_id, provider_id, provider_order_id, phone_number, price_cents, currency, number_type, status, idempotency_key, rental_duration_hours, can_cancel_until, expires_at)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10::number_type,$11::order_status,$12,$13,$14,$15)`,
      [rec.id, rec.userId, rec.serviceId, rec.countryId, rec.providerId || null, rec.providerOrderId || null, rec.phoneNumber, rec.priceCents, rec.currency, rec.numberType, rec.status, rec.idempotencyKey, rec.rentalDurationHours || null, rec.canCancelUntil, rec.expiresAt]
    );
    return rec;
  }
  db.smsOrders.set(rec.id, rec);
  return rec;
}

export async function getSmsOrderById(id: string): Promise<DbSmsOrder | null> {
  const pool = db.getPgPool();
  if (db.mode === 'postgres' && pool) {
    const res = await pool.query(`SELECT * FROM sms_orders WHERE id = $1 LIMIT 1`, [id]);
    return res.rows[0] ? mapOrder(res.rows[0]) : null;
  }
  return db.smsOrders.get(id) || null;
}

export async function getSmsOrderByIdempotencyKey(key: string): Promise<DbSmsOrder | null> {
  const pool = db.getPgPool();
  if (db.mode === 'postgres' && pool) {
    const res = await pool.query(`SELECT * FROM sms_orders WHERE idempotency_key = $1 LIMIT 1`, [key]);
    return res.rows[0] ? mapOrder(res.rows[0]) : null;
  }
  for (const o of db.smsOrders.values()) {
    if (o.idempotencyKey === key) return o;
  }
  return null;
}

export async function updateSmsOrder(id: string, updates: Partial<DbSmsOrder>): Promise<DbSmsOrder | null> {
  const pool = db.getPgPool();
  if (db.mode === 'postgres' && pool) {
    const sets: string[] = [];
    const vals: unknown[] = [];
    const push = (col: string, val: unknown, cast = '') => {
      vals.push(val);
      sets.push(`${col} = $${vals.length}${cast}`);
    };
    if (updates.status !== undefined) push('status', updates.status, '::order_status');
    if (updates.smsCode !== undefined) push('sms_code', updates.smsCode);
    if (updates.fullSmsMessage !== undefined) push('full_sms_message', updates.fullSmsMessage);
    if (sets.length === 0) return getSmsOrderById(id);
    vals.push(id);
    const res = await pool.query(`UPDATE sms_orders SET ${sets.join(', ')}, updated_at = NOW() WHERE id = $${vals.length} RETURNING *`, vals);
    return res.rows[0] ? mapOrder(res.rows[0]) : null;
  }
  const existing = db.smsOrders.get(id);
  if (!existing) return null;
  const updated = { ...existing, ...updates, updatedAt: new Date().toISOString() };
  db.smsOrders.set(id, updated);
  return updated;
}

export async function listSmsOrders(userId?: string): Promise<DbSmsOrder[]> {
  const pool = db.getPgPool();
  if (db.mode === 'postgres' && pool) {
    const res = userId
      ? await pool.query(`SELECT * FROM sms_orders WHERE user_id = $1 ORDER BY created_at DESC LIMIT 200`, [userId])
      : await pool.query(`SELECT * FROM sms_orders ORDER BY created_at DESC LIMIT 300`);
    return res.rows.map(mapOrder);
  }
  const items = Array.from(db.smsOrders.values());
  return (userId ? items.filter(o => o.userId === userId) : items).sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
  );
}

export async function listSmsMessagesForUser(userId: string): Promise<DbSmsMessage[]> {
  const pool = db.getPgPool();
  if (db.mode === 'postgres' && pool) {
    const res = await pool.query(`SELECT * FROM sms_messages WHERE user_id = $1 ORDER BY received_at DESC LIMIT 200`, [userId]);
    return res.rows.map(r => ({
      id: String(r.id),
      orderId: String(r.order_id),
      userId: String(r.user_id),
      sender: String(r.sender),
      code: String(r.code),
      fullMessage: String(r.full_message),
      isRead: Boolean(r.is_read),
      receivedAt: iso(r.received_at),
    }));
  }
  return db.smsMessages.filter(m => m.userId === userId);
}

export async function markSmsMessageRead(messageId: string, userId: string): Promise<boolean> {
  const pool = db.getPgPool();
  if (db.mode === 'postgres' && pool) {
    const res = await pool.query(`UPDATE sms_messages SET is_read = TRUE WHERE id = $1 AND user_id = $2 RETURNING id`, [messageId, userId]);
    return (res.rowCount ?? 0) > 0;
  }
  const msg = db.smsMessages.find(m => m.id === messageId && m.userId === userId);
  if (!msg) return false;
  msg.isRead = true;
  return true;
}

// --- API Keys ---
export async function createApiKey(k: Omit<DbApiKey, 'id' | 'createdAt'>): Promise<DbApiKey> {
  const rec: DbApiKey = { id: newId('key'), ...k, createdAt: new Date().toISOString() };
  const pool = db.getPgPool();
  if (db.mode === 'postgres' && pool) {
    await pool.query(
      `INSERT INTO api_keys (id, user_id, name, prefix, masked_key, key_hash, permissions, status)
       VALUES ($1,$2,$3,$4,$5,$6,$7,'active')`,
      [rec.id, rec.userId, rec.name, rec.prefix, rec.maskedKey, rec.keyHash, rec.permissions]
    );
    return rec;
  }
  db.apiKeys.set(rec.id, rec);
  return rec;
}

export async function getApiKeyByHash(keyHash: string): Promise<DbApiKey | null> {
  const pool = db.getPgPool();
  if (db.mode === 'postgres' && pool) {
    const res = await pool.query(`SELECT * FROM api_keys WHERE key_hash = $1 AND status = 'active' LIMIT 1`, [keyHash]);
    if (!res.rows[0]) return null;
    const r = res.rows[0];
    return {
      id: String(r.id),
      userId: String(r.user_id),
      name: String(r.name),
      prefix: String(r.prefix),
      maskedKey: String(r.masked_key),
      keyHash: String(r.key_hash),
      permissions: Array.isArray(r.permissions) ? r.permissions.map(String) : [],
      status: r.status as 'active' | 'revoked',
      lastUsedAt: optIso(r.last_used_at),
      revokedAt: optIso(r.revoked_at),
      createdAt: iso(r.created_at),
    };
  }
  for (const k of db.apiKeys.values()) {
    if (k.keyHash === keyHash && k.status === 'active') return k;
  }
  return null;
}

export async function listUserApiKeys(userId: string): Promise<DbApiKey[]> {
  const pool = db.getPgPool();
  if (db.mode === 'postgres' && pool) {
    const res = await pool.query(`SELECT * FROM api_keys WHERE user_id = $1 ORDER BY created_at DESC`, [userId]);
    return res.rows.map(r => ({
      id: String(r.id),
      userId: String(r.user_id),
      name: String(r.name),
      prefix: String(r.prefix),
      maskedKey: String(r.masked_key),
      keyHash: String(r.key_hash),
      permissions: Array.isArray(r.permissions) ? r.permissions.map(String) : [],
      status: r.status as 'active' | 'revoked',
      lastUsedAt: optIso(r.last_used_at),
      revokedAt: optIso(r.revoked_at),
      createdAt: iso(r.created_at),
    }));
  }
  return Array.from(db.apiKeys.values()).filter(k => k.userId === userId);
}

export async function revokeApiKey(id: string, userId: string): Promise<boolean> {
  const now = new Date().toISOString();
  const pool = db.getPgPool();
  if (db.mode === 'postgres' && pool) {
    const res = await pool.query(`UPDATE api_keys SET status = 'revoked', revoked_at = $1 WHERE id = $2 AND user_id = $3 RETURNING id`, [now, id, userId]);
    return (res.rowCount ?? 0) > 0;
  }
  const existing = db.apiKeys.get(id);
  if (!existing || existing.userId !== userId) return false;
  existing.status = 'revoked';
  existing.revokedAt = now;
  return true;
}

// --- Support Tickets ---
export async function createSupportTicket(t: Omit<DbSupportTicket, 'id' | 'createdAt' | 'updatedAt'>, firstReply: Omit<DbTicketReply, 'id' | 'ticketId' | 'createdAt'>): Promise<{ ticket: DbSupportTicket; reply: DbTicketReply }> {
  const now = new Date().toISOString();
  const ticket: DbSupportTicket = { id: newId('tkt'), ...t, createdAt: now, updatedAt: now };
  const reply: DbTicketReply = { id: newId('rpl'), ticketId: ticket.id, ...firstReply, createdAt: now };
  const pool = db.getPgPool();
  if (db.mode === 'postgres' && pool) {
    await db.withPgTransaction(async client => {
      await client.query(
        `INSERT INTO support_tickets (id, user_id, subject, category, priority, status) VALUES ($1,$2,$3,$4,$5,$6)`,
        [ticket.id, ticket.userId, ticket.subject, ticket.category, ticket.priority, ticket.status]
      );
      await client.query(
        `INSERT INTO ticket_replies (id, ticket_id, sender_role, sender_name, message) VALUES ($1,$2,$3,$4,$5)`,
        [reply.id, reply.ticketId, reply.senderRole, reply.senderName, reply.message]
      );
    });
    return { ticket, reply };
  }
  db.supportTickets.set(ticket.id, ticket);
  db.ticketReplies.push(reply);
  return { ticket, reply };
}

export async function listSupportTickets(userId?: string): Promise<Array<DbSupportTicket & { replies: DbTicketReply[] }>> {
  const pool = db.getPgPool();
  if (db.mode === 'postgres' && pool) {
    const tRes = userId
      ? await pool.query(`SELECT * FROM support_tickets WHERE user_id = $1 ORDER BY updated_at DESC`, [userId])
      : await pool.query(`SELECT * FROM support_tickets ORDER BY updated_at DESC LIMIT 200`);
    const ids = tRes.rows.map(r => String(r.id));
    const rRes = ids.length
      ? await pool.query(`SELECT * FROM ticket_replies WHERE ticket_id = ANY($1) ORDER BY created_at ASC`, [ids])
      : { rows: [] as Record<string, unknown>[] };
    const repliesByTicket = new Map<string, DbTicketReply[]>();
    for (const r of rRes.rows) {
      const tid = String(r.ticket_id);
      const list = repliesByTicket.get(tid) || [];
      list.push({ id: String(r.id), ticketId: tid, senderRole: String(r.sender_role), senderName: String(r.sender_name), message: String(r.message), createdAt: iso(r.created_at) });
      repliesByTicket.set(tid, list);
    }
    return tRes.rows.map(r => ({
      id: String(r.id),
      userId: String(r.user_id),
      subject: String(r.subject),
      category: String(r.category),
      priority: r.priority as DbSupportTicket['priority'],
      status: r.status as DbSupportTicket['status'],
      createdAt: iso(r.created_at),
      updatedAt: iso(r.updated_at),
      replies: repliesByTicket.get(String(r.id)) || [],
    }));
  }
  const tickets = Array.from(db.supportTickets.values()).filter(t => !userId || t.userId === userId);
  return tickets
    .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime())
    .map(t => ({ ...t, replies: db.ticketReplies.filter(r => r.ticketId === t.id) }));
}

export async function addTicketReply(ticketId: string, senderRole: string, senderName: string, message: string, newStatus?: DbSupportTicket['status']): Promise<DbTicketReply | null> {
  const now = new Date().toISOString();
  const reply: DbTicketReply = { id: newId('rpl'), ticketId, senderRole, senderName, message, createdAt: now };
  const pool = db.getPgPool();
  if (db.mode === 'postgres' && pool) {
    await db.withPgTransaction(async client => {
      await client.query(`INSERT INTO ticket_replies (id, ticket_id, sender_role, sender_name, message) VALUES ($1,$2,$3,$4,$5)`, [reply.id, reply.ticketId, reply.senderRole, reply.senderName, reply.message]);
      if (newStatus) {
        await client.query(`UPDATE support_tickets SET status = $1, updated_at = NOW() WHERE id = $2`, [newStatus, ticketId]);
      } else {
        await client.query(`UPDATE support_tickets SET updated_at = NOW() WHERE id = $1`, [ticketId]);
      }
    });
    return reply;
  }
  const ticket = db.supportTickets.get(ticketId);
  if (!ticket) return null;
  db.ticketReplies.push(reply);
  if (newStatus) ticket.status = newStatus;
  ticket.updatedAt = now;
  return reply;
}

// --- Notifications & Referrals ---
export async function createNotification(n: Omit<DbNotification, 'id' | 'isRead' | 'createdAt'>): Promise<DbNotification> {
  const rec: DbNotification = { id: newId('ntf'), ...n, isRead: false, createdAt: new Date().toISOString() };
  const pool = db.getPgPool();
  if (db.mode === 'postgres' && pool) {
    await pool.query(
      `INSERT INTO notifications (id, user_id, title, message, type, is_read, action_url) VALUES ($1,$2,$3,$4,$5,FALSE,$6)`,
      [rec.id, rec.userId, rec.title, rec.message, rec.type, rec.actionUrl || null]
    );
    return rec;
  }
  db.notifications.unshift(rec);
  return rec;
}

export async function listUserNotifications(userId: string): Promise<DbNotification[]> {
  const pool = db.getPgPool();
  if (db.mode === 'postgres' && pool) {
    const res = await pool.query(`SELECT * FROM notifications WHERE user_id = $1 ORDER BY created_at DESC LIMIT 50`, [userId]);
    return res.rows.map(r => ({
      id: String(r.id),
      userId: String(r.user_id),
      title: String(r.title),
      message: String(r.message),
      type: String(r.type),
      isRead: Boolean(r.is_read),
      actionUrl: optStr(r.action_url),
      createdAt: iso(r.created_at),
    }));
  }
  return db.notifications.filter(n => n.userId === userId).slice(0, 50);
}

export async function markNotificationsRead(userId: string, id?: string): Promise<void> {
  const pool = db.getPgPool();
  if (db.mode === 'postgres' && pool) {
    if (id) {
      await pool.query(`UPDATE notifications SET is_read = TRUE WHERE id = $1 AND user_id = $2`, [id, userId]);
    } else {
      await pool.query(`UPDATE notifications SET is_read = TRUE WHERE user_id = $1`, [userId]);
    }
    return;
  }
  for (const n of db.notifications) {
    if (n.userId === userId && (!id || n.id === id)) n.isRead = true;
  }
}

export async function listReferralsForUser(referrerUserId: string): Promise<DbReferralRecord[]> {
  const pool = db.getPgPool();
  if (db.mode === 'postgres' && pool) {
    const res = await pool.query(`SELECT * FROM referral_records WHERE referrer_user_id = $1 ORDER BY created_at DESC`, [referrerUserId]);
    return res.rows.map(r => ({
      id: String(r.id),
      referrerUserId: String(r.referrer_user_id),
      refereeUserId: String(r.referee_user_id),
      commissionRatePct: Number(r.commission_rate_pct),
      totalBonusCents: Number(r.total_bonus_cents),
      flaggedSuspicious: Boolean(r.flagged_suspicious),
      flagReason: optStr(r.flag_reason),
      createdAt: iso(r.created_at),
    }));
  }
  return db.referrals.filter(r => r.referrerUserId === referrerUserId);
}

// --- Admin Queries ---
export async function listAllUsers(): Promise<DbUser[]> {
  const pool = db.getPgPool();
  if (db.mode === 'postgres' && pool) {
    const res = await pool.query(`SELECT * FROM users ORDER BY created_at DESC LIMIT 500`);
    return res.rows.map(r => ({
      id: String(r.id),
      email: String(r.email),
      normalizedEmail: String(r.normalized_email),
      passwordHash: String(r.password_hash),
      fullName: String(r.full_name),
      phone: optStr(r.phone),
      role: r.role as UserRole,
      status: r.status as DbUser['status'],
      currency: String(r.currency),
      referralCode: String(r.referral_code),
      referredBy: optStr(r.referred_by),
      emailVerified: Boolean(r.email_verified),
      emailVerifiedAt: optIso(r.email_verified_at),
      failedLoginAttempts: Number(r.failed_login_attempts || 0),
      lastFailedLoginAt: optIso(r.last_failed_login_at),
      loginThrottledUntil: optIso(r.login_throttled_until),
      requiresCaptcha: Boolean(r.requires_captcha),
      deletionRequestedAt: optIso(r.deletion_requested_at),
      deletionReason: optStr(r.deletion_reason),
      lastLoginAt: optIso(r.last_login_at),
      lastLoginIp: optStr(r.last_login_ip),
      createdAt: iso(r.created_at),
      updatedAt: iso(r.updated_at),
    }));
  }
  return Array.from(db.users.values()).sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
}

export async function listAuditLogs(limit: number = 200): Promise<DbAdminAuditLog[]> {
  const pool = db.getPgPool();
  if (db.mode === 'postgres' && pool) {
    const res = await pool.query(`SELECT * FROM admin_audit_logs ORDER BY created_at DESC LIMIT $1`, [limit]);
    return res.rows.map(r => ({
      id: String(r.id),
      adminId: String(r.admin_id),
      adminEmail: String(r.admin_email),
      adminRole: r.admin_role as UserRole,
      action: String(r.action),
      targetUserId: optStr(r.target_user_id),
      targetUserEmail: optStr(r.target_user_email),
      oldValue: optStr(r.old_value),
      newValue: optStr(r.new_value),
      reason: String(r.reason),
      ipAddress: String(r.ip_address),
      createdAt: iso(r.created_at),
    }));
  }
  return db.auditLogs.slice(0, limit);
}

export async function listSecurityEvents(limit: number = 200): Promise<DbSecurityEvent[]> {
  const pool = db.getPgPool();
  if (db.mode === 'postgres' && pool) {
    const res = await pool.query(`SELECT * FROM security_events ORDER BY created_at DESC LIMIT $1`, [limit]);
    return res.rows.map(r => ({
      id: String(r.id),
      eventType: String(r.event_type),
      severity: r.severity as DbSecurityEvent['severity'],
      userId: optStr(r.user_id) || null,
      ipAddress: optStr(r.ip_address),
      summary: String(r.summary),
      metadata: (r.metadata_json as Record<string, unknown>) || {},
      resolved: Boolean(r.resolved),
      resolvedBy: optStr(r.resolved_by),
      resolvedAt: optIso(r.resolved_at),
      createdAt: iso(r.created_at),
    }));
  }
  return db.securityEvents.slice(0, limit);
}

export async function resolveSecurityEvent(id: string, adminId: string): Promise<boolean> {
  const now = new Date().toISOString();
  const pool = db.getPgPool();
  if (db.mode === 'postgres' && pool) {
    const res = await pool.query(`UPDATE security_events SET resolved = TRUE, resolved_by = $1, resolved_at = $2 WHERE id = $3 RETURNING id`, [adminId, now, id]);
    return (res.rowCount ?? 0) > 0;
  }
  const ev = db.securityEvents.find(e => e.id === id);
  if (!ev) return false;
  ev.resolved = true;
  ev.resolvedBy = adminId;
  ev.resolvedAt = now;
  return true;
}

export async function listBlockedIps(): Promise<DbBlockedIp[]> {
  const pool = db.getPgPool();
  if (db.mode === 'postgres' && pool) {
    const res = await pool.query(`SELECT * FROM blocked_ips ORDER BY created_at DESC`);
    return res.rows.map(r => ({
      id: String(r.id),
      ipAddress: String(r.ip_address),
      reason: String(r.reason),
      blockedBy: optStr(r.blocked_by),
      expiresAt: optIso(r.expires_at),
      createdAt: iso(r.created_at),
    }));
  }
  return Array.from(db.blockedIps.values());
}

export async function listRecentLoginsAll(limit: number = 100): Promise<DbLoginActivity[]> {
  const pool = db.getPgPool();
  if (db.mode === 'postgres' && pool) {
    const res = await pool.query(`SELECT * FROM login_activity ORDER BY created_at DESC LIMIT $1`, [limit]);
    return res.rows.map(r => ({
      id: String(r.id),
      userId: optStr(r.user_id) || null,
      emailAttempt: String(r.email_attempt),
      ipAddress: String(r.ip_address),
      userAgent: String(r.user_agent || ''),
      success: Boolean(r.success),
      failureReason: optStr(r.failure_reason),
      suspicious: Boolean(r.suspicious),
      createdAt: iso(r.created_at),
    }));
  }
  return db.loginActivities.slice(0, limit);
}

export async function countRecentUsersByIp(ipAddress: string, windowMs: number): Promise<number> {
  const cutoffIso = new Date(Date.now() - windowMs).toISOString();
  const pool = db.getPgPool();
  if (db.mode === 'postgres' && pool) {
    const res = await pool.query(
      `SELECT COUNT(*)::int AS cnt FROM security_events WHERE event_type = 'registration' AND ip_address = $1 AND created_at > $2`,
      [ipAddress, cutoffIso]
    );
    return res.rows[0].cnt;
  }
  return db.securityEvents.filter(
    e => e.eventType === 'registration' && e.ipAddress === ipAddress && new Date(e.createdAt).getTime() > Date.now() - windowMs
  ).length;
}
