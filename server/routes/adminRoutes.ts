import { Router } from 'express';
import { db } from '../db/repository.ts';
import {
  addTicketReply,
  createNotification,
  deleteSmsProvider,
  getDepositById,
  getMfaCredential,
  getWithdrawalById,
  hasProviderCredential,
  listAllUsers,
  listAuditLogs,
  listBlockedIps,
  listCountries,
  listDeposits,
  listRecentLoginsAll,
  listSecurityEvents,
  listServices,
  listSmsOrders,
  listSmsProviders,
  listSupportTickets,
  listTransactions,
  listWithdrawals,
  resolveSecurityEvent,
  revokeUserSessions,
  updateDeposit,
  updateWithdrawal,
  upsertCountry,
  upsertProviderCredential,
  upsertService,
  upsertSmsProvider,
} from '../db/storeHelpers.ts';
import { sanitizeUserPublic } from '../db/types.ts';
import { encryptSecret } from '../security/crypto.ts';
import {
  adminAdjustBalanceSchema,
  adminProviderSchema,
  adminRoleUpdateSchema,
  isSafeExternalUrl,
  sanitizePlainText,
  securitySettingsUpdateSchema,
} from '../security/validators.ts';
import {
  requireAdminAccess,
  requireAuth,
  requirePermission,
  requireRecentReauth,
} from '../middleware/auth.ts';
import { getClientIp, verifyCsrf } from '../middleware/security.ts';

export const adminRouter = Router();

// Every admin route requires: valid session + admin role + mandatory MFA (when enabled) + CSRF for mutations
adminRouter.use(requireAuth, requireAdminAccess, verifyCsrf);

// --- Overview Dashboard ---
adminRouter.get('/overview', requirePermission('users:read'), async (_req, res, next) => {
  try {
    const [users, orders, deposits, withdrawals, events, auditLogs] = await Promise.all([
      listAllUsers(),
      listSmsOrders(),
      listDeposits(),
      listWithdrawals(),
      listSecurityEvents(200),
      listAuditLogs(20),
    ]);

    const totalRevenueCents = orders
      .filter(o => o.status !== 'cancelled' && o.status !== 'expired' && o.status !== 'failed')
      .reduce((acc, o) => acc + o.priceCents, 0);
    const pendingDepositsCount = deposits.filter(d => d.status === 'pending').length;
    const pendingWithdrawalsCount = withdrawals.filter(w => w.status === 'pending').length;
    const unresolvedAlertsCount = events.filter(e => !e.resolved && (e.severity === 'high' || e.severity === 'critical')).length;

    res.json({
      stats: {
        totalUsers: users.length,
        activeOrders: orders.filter(o => o.status === 'waiting_sms').length,
        totalOrders: orders.length,
        totalRevenue: Number((totalRevenueCents / 100).toFixed(2)),
        pendingDepositsCount,
        pendingWithdrawalsCount,
        unresolvedAlertsCount,
      },
      recentAuditLogs: auditLogs,
    });
  } catch (err) {
    next(err);
  }
});

// --- Users & RBAC Management ---
adminRouter.get('/users', requirePermission('users:read'), async (_req, res, next) => {
  try {
    const users = await listAllUsers();
    const enriched = await Promise.all(
      users.map(async u => {
        const [wallet, mfa] = await Promise.all([
          db.getWalletByUserId(u.id),
          getMfaCredential(u.id),
        ]);
        return sanitizeUserPublic(u, wallet?.balanceCents ?? 0, Boolean(mfa?.enabled));
      })
    );
    res.json({ users: enriched });
  } catch (err) {
    next(err);
  }
});

adminRouter.patch('/users/:id/status', requirePermission('users:suspend'), async (req, res, next) => {
  try {
    const admin = req.authUser!;
    const target = await db.getUserById(req.params.id);
    if (!target) return res.status(404).json({ error: 'User not found.' });
    if (target.id === admin.id) {
      return res.status(400).json({ error: 'You cannot suspend or modify your own account status.' });
    }
    if (target.role === 'super_admin' && admin.role !== 'super_admin') {
      return res.status(403).json({ error: 'Only a Super Administrator can modify another Super Administrator.' });
    }

    const status = String(req.body?.status || '');
    const reason = sanitizePlainText(typeof req.body?.reason === 'string' ? req.body.reason : 'Admin action', 500);
    if (!['active', 'suspended', 'banned'].includes(status)) {
      return res.status(400).json({ error: 'Invalid account status.' });
    }

    const oldStatus = target.status;
    await db.updateUserFields(target.id, { status: status as 'active' | 'suspended' | 'banned' });
    if (status !== 'active') {
      await revokeUserSessions(target.id, `admin_${status}`);
    }

    await db.recordAuditLog({
      adminId: admin.id,
      adminEmail: admin.email,
      adminRole: admin.role,
      action: 'user_status_change',
      targetUserId: target.id,
      targetUserEmail: target.email,
      oldValue: oldStatus,
      newValue: status,
      reason,
      ipAddress: getClientIp(req),
    });

    res.json({ success: true, status });
  } catch (err) {
    next(err);
  }
});

adminRouter.patch(
  '/users/:id/role',
  requirePermission('users:role_manage'),
  requireRecentReauth,
  async (req, res, next) => {
    try {
      const admin = req.authUser!;
      const parsed = adminRoleUpdateSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid role update.' });
      }

      const target = await db.getUserById(req.params.id);
      if (!target) return res.status(404).json({ error: 'User not found.' });

      // Prevent self-role changes and privilege escalation
      if (target.id === admin.id) {
        return res.status(403).json({ error: 'Administrators cannot modify their own role.' });
      }

      const oldRole = target.role;
      await db.updateUserFields(target.id, { role: parsed.data.role });
      await revokeUserSessions(target.id, 'role_changed');

      await db.recordAuditLog({
        adminId: admin.id,
        adminEmail: admin.email,
        adminRole: admin.role,
        action: 'permission_change',
        targetUserId: target.id,
        targetUserEmail: target.email,
        oldValue: oldRole,
        newValue: parsed.data.role,
        reason: sanitizePlainText(parsed.data.reason, 500),
        ipAddress: getClientIp(req),
      });

      res.json({ success: true, role: parsed.data.role });
    } catch (err) {
      next(err);
    }
  }
);

adminRouter.post(
  '/users/:id/adjust-balance',
  requirePermission('finance:balance_adjust'),
  requireRecentReauth,
  async (req, res, next) => {
    try {
      const admin = req.authUser!;
      const parsed = adminAdjustBalanceSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid balance adjustment.' });
      }

      const target = await db.getUserById(req.params.id);
      if (!target) return res.status(404).json({ error: 'User not found.' });

      const prevWallet = await db.getWalletByUserId(target.id);
      const deltaCents = Math.round(parsed.data.amountUsd * 100);
      const cleanReason = sanitizePlainText(parsed.data.reason, 500);

      const { wallet } = await db.applyWalletMutation({
        userId: target.id,
        deltaCents,
        counterAccountCode: 'admin_adjustment',
        txType: 'adjustment',
        referenceType: 'admin_adjustment',
        referenceId: admin.id,
        description: `Admin adjustment: ${cleanReason}`,
      });

      await db.recordAuditLog({
        adminId: admin.id,
        adminEmail: admin.email,
        adminRole: admin.role,
        action: 'balance_adjustment',
        targetUserId: target.id,
        targetUserEmail: target.email,
        oldValue: `$${((prevWallet?.balanceCents ?? 0) / 100).toFixed(2)}`,
        newValue: `$${(wallet.balanceCents / 100).toFixed(2)}`,
        reason: cleanReason,
        ipAddress: getClientIp(req),
      });

      await createNotification({
        userId: target.id,
        title: 'Wallet Adjusted',
        message: `Your wallet was adjusted by ${deltaCents >= 0 ? '+' : ''}$${(deltaCents / 100).toFixed(2)}. Reason: ${cleanReason}`,
        type: deltaCents >= 0 ? 'info' : 'warning',
        actionUrl: '/wallet',
      });

      res.json({
        success: true,
        balanceCents: wallet.balanceCents,
        balance: Number((wallet.balanceCents / 100).toFixed(2)),
      });
    } catch (err) {
      const maybeErr = err as { code?: string };
      if (maybeErr.code === 'INSUFFICIENT_FUNDS') {
        return res.status(400).json({ error: 'Adjustment would result in a negative balance, which is prohibited.' });
      }
      next(err);
    }
  }
);

// --- Finance: Deposits, Withdrawals, Transactions ---
adminRouter.get('/finance', requirePermission('finance:read'), async (_req, res, next) => {
  try {
    const [deposits, withdrawals, transactions] = await Promise.all([
      listDeposits(),
      listWithdrawals(),
      listTransactions(undefined, 200),
    ]);
    res.json({
      deposits: deposits.map(d => ({ ...d, amount: Number((d.amountCents / 100).toFixed(2)) })),
      withdrawals: withdrawals.map(w => ({ ...w, amount: Number((w.amountCents / 100).toFixed(2)) })),
      transactions: transactions.map(t => ({ ...t, amount: Number((t.amountCents / 100).toFixed(2)) })),
    });
  } catch (err) {
    next(err);
  }
});

adminRouter.post(
  '/deposits/:id/approve',
  requirePermission('finance:deposit_approve'),
  requireRecentReauth,
  async (req, res, next) => {
    try {
      const admin = req.authUser!;
      const deposit = await getDepositById(req.params.id);
      if (!deposit) return res.status(404).json({ error: 'Deposit not found.' });
      if (deposit.status !== 'pending') {
        return res.status(400).json({ error: 'Deposit is already finalized.' });
      }

      const reason = sanitizePlainText(typeof req.body?.notes === 'string' ? req.body.notes : 'Manual bank/gateway verification', 500);
      await db.applyWalletMutation({
        userId: deposit.userId,
        deltaCents: deposit.amountCents,
        counterAccountCode: 'gateway_clearing',
        txType: 'deposit',
        referenceType: 'deposit_manual_approval',
        referenceId: deposit.id,
        description: `Verified deposit ${deposit.referenceNumber}`,
        paymentMethod: deposit.providerChannel,
        idempotencyKey: `manual_dep_${deposit.id}`,
      });

      await updateDeposit(deposit.id, {
        status: 'completed',
        approvedBy: admin.id,
        completedAt: new Date().toISOString(),
        adminNotes: reason,
      });

      await db.recordAuditLog({
        adminId: admin.id,
        adminEmail: admin.email,
        adminRole: admin.role,
        action: 'deposit_approval',
        targetUserId: deposit.userId,
        oldValue: 'pending',
        newValue: `completed ($${(deposit.amountCents / 100).toFixed(2)})`,
        reason,
        ipAddress: getClientIp(req),
      });

      res.json({ success: true });
    } catch (err) {
      const maybeErr = err as { code?: string };
      if (maybeErr.code === 'DUPLICATE_TX') {
        return res.status(409).json({ error: 'This deposit has already been credited.' });
      }
      next(err);
    }
  }
);

adminRouter.post('/deposits/:id/reject', requirePermission('finance:deposit_approve'), async (req, res, next) => {
  try {
    const admin = req.authUser!;
    const deposit = await getDepositById(req.params.id);
    if (!deposit || deposit.status !== 'pending') {
      return res.status(404).json({ error: 'Pending deposit not found.' });
    }
    const reason = sanitizePlainText(typeof req.body?.notes === 'string' ? req.body.notes : 'Payment not received', 500);
    await updateDeposit(deposit.id, { status: 'failed', approvedBy: admin.id, adminNotes: reason });
    await db.recordAuditLog({
      adminId: admin.id,
      adminEmail: admin.email,
      adminRole: admin.role,
      action: 'deposit_rejection',
      targetUserId: deposit.userId,
      oldValue: 'pending',
      newValue: 'failed',
      reason,
      ipAddress: getClientIp(req),
    });
    res.json({ success: true });
  } catch (err) {
    next(err);
  }
});

adminRouter.post(
  '/withdrawals/:id/decision',
  requirePermission('finance:withdrawal_approve'),
  requireRecentReauth,
  async (req, res, next) => {
    try {
      const admin = req.authUser!;
      const withdrawal = await getWithdrawalById(req.params.id);
      if (!withdrawal || withdrawal.status !== 'pending') {
        return res.status(404).json({ error: 'Pending withdrawal not found.' });
      }

      const decision = String(req.body?.decision || '');
      const notes = sanitizePlainText(typeof req.body?.notes === 'string' ? req.body.notes : 'Reviewed by finance team', 500);
      if (decision !== 'approve' && decision !== 'reject') {
        return res.status(400).json({ error: 'Decision must be approve or reject.' });
      }

      if (decision === 'reject') {
        // Refund escrowed balance atomically
        await db.applyWalletMutation({
          userId: withdrawal.userId,
          deltaCents: withdrawal.amountCents,
          counterAccountCode: 'withdrawal_escrow',
          txType: 'refund',
          referenceType: 'withdrawal_reject',
          referenceId: withdrawal.id,
          description: `Withdrawal rejected refund (${withdrawal.referenceNumber})`,
          idempotencyKey: `wdr_reject_${withdrawal.id}`,
        });
      }

      await updateWithdrawal(withdrawal.id, {
        status: decision === 'approve' ? 'completed' : 'failed',
        reviewedBy: admin.id,
        reviewedAt: new Date().toISOString(),
        adminNotes: notes,
      });

      await db.recordAuditLog({
        adminId: admin.id,
        adminEmail: admin.email,
        adminRole: admin.role,
        action: decision === 'approve' ? 'withdrawal_approval' : 'withdrawal_rejection',
        targetUserId: withdrawal.userId,
        oldValue: 'pending',
        newValue: decision === 'approve' ? 'completed' : 'failed (refunded)',
        reason: notes,
        ipAddress: getClientIp(req),
      });

      res.json({ success: true });
    } catch (err) {
      next(err);
    }
  }
);

// --- SMS Providers (encrypted credentials, SSRF guard, never expose secrets to browser) ---
adminRouter.get('/providers', requirePermission('providers:manage'), async (_req, res, next) => {
  try {
    const providers = await listSmsProviders();
    const enriched = await Promise.all(
      providers.map(async p => ({
        ...p,
        hasCredentials: await hasProviderCredential(p.id),
      }))
    );
    res.json({ providers: enriched });
  } catch (err) {
    next(err);
  }
});

adminRouter.post('/providers', requirePermission('providers:manage'), requireRecentReauth, async (req, res, next) => {
  try {
    const admin = req.authUser!;
    const parsed = adminProviderSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid provider configuration.' });
    }

    const safeCheck = isSafeExternalUrl(parsed.data.apiUrl);
    if (!safeCheck.safe) {
      return res.status(400).json({ error: `Provider URL blocked by security policy: ${safeCheck.reason}` });
    }

    const provider = await upsertSmsProvider({
      name: sanitizePlainText(parsed.data.name, 100),
      apiUrl: parsed.data.apiUrl,
      protocol: parsed.data.protocol,
      status: parsed.data.status,
      isDefault: false,
      isSandbox: false,
      priority: parsed.data.priority,
      timeoutMs: parsed.data.timeoutMs,
      maxRetries: parsed.data.maxRetries,
      pingMs: 0,
      successRate: 0,
      supportedCountriesCount: parsed.data.supportedCountriesCount,
      notes: parsed.data.notes ? sanitizePlainText(parsed.data.notes, 500) : undefined,
    });

    if (parsed.data.apiKey) {
      await upsertProviderCredential(
        provider.id,
        encryptSecret(parsed.data.apiKey),
        parsed.data.apiSecret ? encryptSecret(parsed.data.apiSecret) : undefined,
        admin.id
      );
    }

    await db.recordAuditLog({
      adminId: admin.id,
      adminEmail: admin.email,
      adminRole: admin.role,
      action: 'provider_config_change',
      newValue: `${provider.name} (${provider.status})`,
      reason: parsed.data.apiKey ? 'Provider created with encrypted credentials' : 'Provider created',
      ipAddress: getClientIp(req),
    });

    res.status(201).json({ provider: { ...provider, hasCredentials: Boolean(parsed.data.apiKey) } });
  } catch (err) {
    next(err);
  }
});

adminRouter.put('/providers/:id', requirePermission('providers:manage'), requireRecentReauth, async (req, res, next) => {
  try {
    const admin = req.authUser!;
    const parsed = adminProviderSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid provider configuration.' });
    }

    const safeCheck = isSafeExternalUrl(parsed.data.apiUrl);
    if (!safeCheck.safe) {
      return res.status(400).json({ error: `Provider URL blocked by security policy: ${safeCheck.reason}` });
    }

    const provider = await upsertSmsProvider({
      id: req.params.id,
      name: sanitizePlainText(parsed.data.name, 100),
      apiUrl: parsed.data.apiUrl,
      protocol: parsed.data.protocol,
      status: parsed.data.status,
      isDefault: false,
      isSandbox: false,
      priority: parsed.data.priority,
      timeoutMs: parsed.data.timeoutMs,
      maxRetries: parsed.data.maxRetries,
      pingMs: 0,
      successRate: 0,
      supportedCountriesCount: parsed.data.supportedCountriesCount,
      notes: parsed.data.notes ? sanitizePlainText(parsed.data.notes, 500) : undefined,
    });

    if (parsed.data.apiKey) {
      await upsertProviderCredential(
        provider.id,
        encryptSecret(parsed.data.apiKey),
        parsed.data.apiSecret ? encryptSecret(parsed.data.apiSecret) : undefined,
        admin.id
      );
    }

    await db.recordAuditLog({
      adminId: admin.id,
      adminEmail: admin.email,
      adminRole: admin.role,
      action: parsed.data.apiKey ? 'api_key_change' : 'provider_config_change',
      newValue: `${provider.name} (${provider.status})`,
      reason: parsed.data.apiKey ? 'Updated encrypted provider API credentials' : 'Updated provider configuration',
      ipAddress: getClientIp(req),
    });

    res.json({ provider: { ...provider, hasCredentials: await hasProviderCredential(provider.id) } });
  } catch (err) {
    next(err);
  }
});

adminRouter.delete('/providers/:id', requirePermission('providers:manage'), requireRecentReauth, async (req, res, next) => {
  try {
    const admin = req.authUser!;
    await deleteSmsProvider(req.params.id);
    await db.recordAuditLog({
      adminId: admin.id,
      adminEmail: admin.email,
      adminRole: admin.role,
      action: 'provider_deleted',
      oldValue: req.params.id,
      reason: 'Provider removed by administrator',
      ipAddress: getClientIp(req),
    });
    res.json({ success: true });
  } catch (err) {
    next(err);
  }
});

// --- Catalog Management ---
adminRouter.get('/catalog', requirePermission('catalog:manage'), async (_req, res, next) => {
  try {
    const [countries, services] = await Promise.all([listCountries(), listServices()]);
    res.json({
      countries: countries.map(c => ({ ...c, basePrice: Number((c.basePriceCents / 100).toFixed(2)) })),
      services: services.map(s => ({ ...s, basePrice: Number((s.basePriceCents / 100).toFixed(2)) })),
    });
  } catch (err) {
    next(err);
  }
});

adminRouter.put('/catalog/country/:id', requirePermission('catalog:manage'), async (req, res, next) => {
  try {
    const countries = await listCountries();
    const existing = countries.find(c => c.id === req.params.id);
    if (!existing) return res.status(404).json({ error: 'Country not found.' });
    const updated = {
      ...existing,
      basePriceCents: typeof req.body?.basePrice === 'number' && req.body.basePrice > 0 ? Math.round(req.body.basePrice * 100) : existing.basePriceCents,
      markupPercent: typeof req.body?.markupPercent === 'number' && req.body.markupPercent >= 0 ? req.body.markupPercent : existing.markupPercent,
      active: typeof req.body?.active === 'boolean' ? req.body.active : existing.active,
    };
    await upsertCountry(updated);
    res.json({ country: updated });
  } catch (err) {
    next(err);
  }
});

adminRouter.put('/catalog/service/:id', requirePermission('catalog:manage'), async (req, res, next) => {
  try {
    const services = await listServices();
    const existing = services.find(s => s.id === req.params.id);
    if (!existing) return res.status(404).json({ error: 'Service not found.' });
    const updated = {
      ...existing,
      basePriceCents: typeof req.body?.basePrice === 'number' && req.body.basePrice > 0 ? Math.round(req.body.basePrice * 100) : existing.basePriceCents,
      markupPercent: typeof req.body?.markupPercent === 'number' && req.body.markupPercent >= 0 ? req.body.markupPercent : existing.markupPercent,
      active: typeof req.body?.active === 'boolean' ? req.body.active : existing.active,
    };
    await upsertService(updated);
    res.json({ service: updated });
  } catch (err) {
    next(err);
  }
});

// --- Support ---
adminRouter.get('/support/tickets', requirePermission('support:manage'), async (_req, res, next) => {
  try {
    const tickets = await listSupportTickets();
    res.json({ tickets });
  } catch (err) {
    next(err);
  }
});

adminRouter.post('/support/tickets/:id/reply', requirePermission('support:manage'), async (req, res, next) => {
  try {
    const msg = sanitizePlainText(typeof req.body?.message === 'string' ? req.body.message : '', 3000);
    const status = ['open', 'pending', 'resolved', 'closed'].includes(req.body?.status) ? req.body.status : 'resolved';
    if (!msg) return res.status(400).json({ error: 'Reply message is required.' });
    const reply = await addTicketReply(req.params.id, 'admin', `${req.authUser!.fullName} (Support)`, msg, status);
    if (!reply) return res.status(404).json({ error: 'Ticket not found.' });
    res.status(201).json({ reply });
  } catch (err) {
    next(err);
  }
});

// --- Orders & Immutable Audit Logs ---
adminRouter.get('/orders', requirePermission('finance:read'), async (_req, res, next) => {
  try {
    const orders = await listSmsOrders();
    res.json({ orders: orders.map(o => ({ ...o, price: Number((o.priceCents / 100).toFixed(2)) })) });
  } catch (err) {
    next(err);
  }
});

adminRouter.get('/audit-logs', requirePermission('audit:read'), async (_req, res, next) => {
  try {
    const logs = await listAuditLogs(300);
    res.json({ logs });
  } catch (err) {
    next(err);
  }
});

// --- Security Monitoring Console & Configurable Security Settings ---
adminRouter.get('/security/overview', requirePermission('security:read'), async (_req, res, next) => {
  try {
    const [events, blockedIps, logins, auditLogs, securitySettings] = await Promise.all([
      listSecurityEvents(150),
      listBlockedIps(),
      listRecentLoginsAll(80),
      listAuditLogs(80),
      db.getSecuritySettings(),
    ]);

    const failedLogins24h = logins.filter(
      l => !l.success && Date.now() - new Date(l.createdAt).getTime() < 24 * 3600_000
    ).length;
    const suspiciousEventsOpen = events.filter(e => !e.resolved).length;
    const passwordResetBlocks = events.filter(e => e.eventType === 'password_reset_limit_reached').length;
    const webhookAlerts = events.filter(e => e.eventType.startsWith('webhook_')).length;

    res.json({
      summary: {
        failedLogins24h,
        suspiciousEventsOpen,
        blockedIpsCount: blockedIps.length,
        passwordResetBlocks,
        webhookAlerts,
      },
      events,
      blockedIps,
      recentLogins: logins,
      auditLogs,
      securitySettings,
    });
  } catch (err) {
    next(err);
  }
});

adminRouter.post('/security/events/:id/resolve', requirePermission('security:manage'), async (req, res, next) => {
  try {
    const ok = await resolveSecurityEvent(req.params.id, req.authUser!.id);
    if (!ok) return res.status(404).json({ error: 'Security event not found.' });
    res.json({ success: true });
  } catch (err) {
    next(err);
  }
});

adminRouter.post('/security/blocked-ips', requirePermission('security:manage'), async (req, res, next) => {
  try {
    const admin = req.authUser!;
    const ipAddress = sanitizePlainText(typeof req.body?.ipAddress === 'string' ? req.body.ipAddress : '', 64);
    const reason = sanitizePlainText(typeof req.body?.reason === 'string' ? req.body.reason : 'Blocked by administrator', 300);
    const ttlHours = typeof req.body?.ttlHours === 'number' && req.body.ttlHours > 0 ? Math.min(req.body.ttlHours, 8760) : undefined;
    if (!ipAddress) return res.status(400).json({ error: 'IP address is required.' });

    const record = await db.blockIp(ipAddress, reason, admin.id, ttlHours);
    await db.recordAuditLog({
      adminId: admin.id,
      adminEmail: admin.email,
      adminRole: admin.role,
      action: 'ip_blocked',
      newValue: ipAddress,
      reason,
      ipAddress: getClientIp(req),
    });
    res.status(201).json({ blockedIp: record });
  } catch (err) {
    next(err);
  }
});

adminRouter.delete('/security/blocked-ips/:ip', requirePermission('security:manage'), async (req, res, next) => {
  try {
    const admin = req.authUser!;
    await db.unblockIp(req.params.ip);
    await db.recordAuditLog({
      adminId: admin.id,
      adminEmail: admin.email,
      adminRole: admin.role,
      action: 'ip_unblocked',
      oldValue: req.params.ip,
      reason: 'IP unblocked by administrator',
      ipAddress: getClientIp(req),
    });
    res.json({ success: true });
  } catch (err) {
    next(err);
  }
});

adminRouter.get('/security/settings', requirePermission('security:read'), async (_req, res, next) => {
  try {
    const securitySettings = await db.getSecuritySettings();
    res.json({ securitySettings });
  } catch (err) {
    next(err);
  }
});

adminRouter.patch(
  '/security/settings',
  requirePermission('security:manage'),
  requireRecentReauth,
  async (req, res, next) => {
    try {
      const admin = req.authUser!;
      const parsed = securitySettingsUpdateSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid security settings.' });
      }
      const oldSettings = await db.getSecuritySettings();
      const updated = await db.updateSecuritySettings(parsed.data, admin.id);

      await db.recordAuditLog({
        adminId: admin.id,
        adminEmail: admin.email,
        adminRole: admin.role,
        action: 'security_setting_change',
        oldValue: JSON.stringify(oldSettings).slice(0, 400),
        newValue: JSON.stringify(parsed.data).slice(0, 400),
        reason: 'Updated platform security configuration',
        ipAddress: getClientIp(req),
      });

      res.json({ securitySettings: updated });
    } catch (err) {
      next(err);
    }
  }
);

adminRouter.get('/settings', requirePermission('settings:manage'), async (_req, res, next) => {
  try {
    res.json({ settings: await db.getPlatformSettings() });
  } catch (err) {
    next(err);
  }
});

adminRouter.patch('/settings', requirePermission('settings:manage'), async (req, res, next) => {
  try {
    const admin = req.authUser!;
    const allowed: Record<string, unknown> = {};
    const b = req.body || {};
    if (typeof b.siteName === 'string') allowed.siteName = sanitizePlainText(b.siteName, 80);
    if (typeof b.logoText === 'string') allowed.logoText = sanitizePlainText(b.logoText, 40);
    if (typeof b.minDeposit === 'number' && b.minDeposit > 0) allowed.minDeposit = b.minDeposit;
    if (typeof b.maxDeposit === 'number' && b.maxDeposit >= 5) allowed.maxDeposit = b.maxDeposit;
    if (typeof b.defaultMarkupPercent === 'number' && b.defaultMarkupPercent >= 0) allowed.defaultMarkupPercent = b.defaultMarkupPercent;
    if (typeof b.referralCommissionPercent === 'number' && b.referralCommissionPercent >= 0 && b.referralCommissionPercent <= 50) allowed.referralCommissionPercent = b.referralCommissionPercent;
    if (typeof b.maintenanceMode === 'boolean') allowed.maintenanceMode = b.maintenanceMode;
    if (typeof b.supportEmail === 'string') allowed.supportEmail = sanitizePlainText(b.supportEmail, 120);
    if (typeof b.telegramSupport === 'string') allowed.telegramSupport = sanitizePlainText(b.telegramSupport, 80);
    if (typeof b.orderTimeoutMinutes === 'number' && b.orderTimeoutMinutes >= 5 && b.orderTimeoutMinutes <= 120) allowed.orderTimeoutMinutes = b.orderTimeoutMinutes;

    const updated = await db.updatePlatformSettings(allowed, admin.id);
    await db.recordAuditLog({
      adminId: admin.id,
      adminEmail: admin.email,
      adminRole: admin.role,
      action: 'platform_setting_change',
      newValue: JSON.stringify(allowed).slice(0, 400),
      reason: 'Updated general platform settings',
      ipAddress: getClientIp(req),
    });
    res.json({ settings: updated });
  } catch (err) {
    next(err);
  }
});
