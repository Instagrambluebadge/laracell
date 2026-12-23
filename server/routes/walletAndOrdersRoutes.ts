import crypto from 'node:crypto';
import { Router } from 'express';
import { db } from '../db/repository.ts';
import {
  addTicketReply,
  createApiKey,
  createDeposit,
  createNotification,
  createSmsOrder,
  createSupportTicket,
  createWithdrawal,
  getCountryById,
  getDepositByIdempotencyKey,
  getDepositByRef,
  getServiceById,
  getSmsOrderById,
  getSmsOrderByIdempotencyKey,
  getWithdrawalByIdempotencyKey,
  listCountries,
  listDeposits,
  listReferralsForUser,
  listServices,
  listSmsMessagesForUser,
  listSmsOrders,
  listSupportTickets,
  listTransactions,
  listUserApiKeys,
  listUserNotifications,
  listWithdrawals,
  markNotificationsRead,
  markSmsMessageRead,
  markWebhookProcessed,
  recordWebhookEventOnce,
  revokeApiKey,
  updateDeposit,
  updateSmsOrder,
} from '../db/storeHelpers.ts';
import { generateApiKey, sha256Hex } from '../security/crypto.ts';
import {
  buyNumberSchema,
  depositInitSchema,
  sanitizePlainText,
  supportReplySchema,
  supportTicketCreateSchema,
  withdrawalRequestSchema,
} from '../security/validators.ts';
import { fimipayServerService } from '../services/fimipayServerService.ts';
import { smsProxyService } from '../services/smsProxyService.ts';
import { rateLimiter } from '../services/rateLimiter.ts';
import { requireApiKey, requireAuth } from '../middleware/auth.ts';
import { getClientIp, verifyCsrf } from '../middleware/security.ts';

export const customerRouter = Router();

function calcPriceCents(basePriceCents: number, markupPercent: number, countryMarkup: number, numberType: 'activation' | 'rental'): number {
  const combinedMarkup = markupPercent + countryMarkup * 0.25;
  const raw = Math.round(basePriceCents * (1 + combinedMarkup / 100));
  return Math.max(50, numberType === 'rental' ? Math.round(raw * 4.5) : raw);
}

// --- Public Catalog (no secrets exposed) ---
customerRouter.get('/catalog', async (_req, res, next) => {
  try {
    const [countries, services, settings] = await Promise.all([
      listCountries(),
      listServices(),
      db.getPlatformSettings(),
    ]);
    res.json({
      countries: countries.filter(c => c.active).map(c => ({
        ...c,
        basePrice: Number((c.basePriceCents / 100).toFixed(2)),
      })),
      services: services.filter(s => s.active).map(s => ({
        ...s,
        basePrice: Number((s.basePriceCents / 100).toFixed(2)),
      })),
      settings: {
        siteName: settings.siteName,
        logoText: settings.logoText,
        currency: settings.currency,
        currencySymbol: settings.currencySymbol,
        minDeposit: settings.minDeposit,
        maxDeposit: settings.maxDeposit,
        referralCommissionPercent: settings.referralCommissionPercent,
        maintenanceMode: settings.maintenanceMode,
        supportEmail: settings.supportEmail,
        telegramSupport: settings.telegramSupport,
        orderTimeoutMinutes: settings.orderTimeoutMinutes,
      },
    });
  } catch (err) {
    next(err);
  }
});

// --- FimiPay Webhook (STRICT HMAC-SHA256 verification + idempotency + amount/currency check) ---
customerRouter.post('/webhooks/fimipay', async (req, res, next) => {
  try {
    const signature = req.header('X-FimiPay-Signature') || req.header('X-Webhook-Signature') || '';
    const rawBody = req.rawBody || JSON.stringify(req.body || {});
    const ip = getClientIp(req);

    const sigValid = fimipayServerService.verifyWebhook(rawBody, signature);
    const payload = (req.body || {}) as Record<string, unknown>;
    const eventId = String(payload.event_id || payload.id || '');
    const reference = String(payload.reference || '');
    const status = String(payload.status || '').toLowerCase();
    const currency = String(payload.currency || '').toUpperCase();
    const amountNum = Number(payload.amount);

    if (!sigValid) {
      await db.recordSecurityEvent({
        eventType: 'webhook_invalid_signature',
        severity: 'critical',
        userId: null,
        ipAddress: ip,
        summary: `Rejected FimiPay webhook with invalid HMAC signature (ref: ${sanitizePlainText(reference, 64)}).`,
      });
      return res.status(401).json({ error: 'Invalid webhook signature.' });
    }

    if (!eventId || !reference) {
      return res.status(400).json({ error: 'Missing required webhook event_id or reference.' });
    }

    const payloadHash = sha256Hex(rawBody);
    const { duplicate } = await recordWebhookEventOnce({
      gateway: 'fimipay',
      eventId,
      referenceNumber: reference,
      signatureValid: true,
      payloadHash,
      processed: false,
    });

    if (duplicate) {
      return res.status(200).json({ status: 'duplicate_ignored' });
    }

    const deposit = await getDepositByRef(reference);
    if (!deposit) {
      return res.status(404).json({ error: 'Referenced deposit not found.' });
    }

    if (deposit.status === 'completed') {
      await markWebhookProcessed('fimipay', eventId);
      return res.status(200).json({ status: 'already_completed' });
    }

    const expectedCents = deposit.amountCents;
    const receivedCents = Math.round(amountNum * 100);
    if (!Number.isFinite(amountNum) || receivedCents !== expectedCents || currency !== deposit.currency.toUpperCase()) {
      await db.recordSecurityEvent({
        eventType: 'webhook_amount_mismatch',
        severity: 'critical',
        userId: deposit.userId,
        ipAddress: ip,
        summary: `Payment mismatch on ${reference}: expected ${expectedCents} ${deposit.currency}, got ${receivedCents} ${currency}.`,
      });
      return res.status(400).json({ error: 'Payment amount or currency mismatch.' });
    }

    if (status === 'completed' || status === 'paid' || status === 'success') {
      await db.applyWalletMutation({
        userId: deposit.userId,
        deltaCents: deposit.amountCents,
        counterAccountCode: 'gateway_clearing',
        txType: 'deposit',
        referenceType: 'deposit',
        referenceId: deposit.id,
        description: `FimiPay verified deposit (${deposit.providerChannel})`,
        paymentMethod: deposit.providerChannel,
        idempotencyKey: `webhook_dep_${deposit.id}`,
      });

      await updateDeposit(deposit.id, {
        status: 'completed',
        completedAt: new Date().toISOString(),
        externalTxId: typeof payload.transaction_id === 'string' ? payload.transaction_id : undefined,
      });

      await createNotification({
        userId: deposit.userId,
        title: 'Deposit Credited',
        message: `Your deposit of $${(deposit.amountCents / 100).toFixed(2)} has been verified and credited to your wallet.`,
        type: 'success',
        actionUrl: '/wallet',
      });
    } else if (status === 'failed' || status === 'cancelled') {
      await updateDeposit(deposit.id, { status: 'failed' });
    }

    await markWebhookProcessed('fimipay', eventId);
    res.status(200).json({ status: 'processed' });
  } catch (err) {
    const maybeErr = err as { code?: string };
    if (maybeErr.code === 'DUPLICATE_TX') {
      return res.status(200).json({ status: 'duplicate_credit_prevented' });
    }
    next(err);
  }
});

// --- Authenticated Wallet Endpoints ---
customerRouter.get('/wallet/summary', requireAuth, async (req, res, next) => {
  try {
    const userId = req.authUser!.id;
    const [wallet, transactions, deposits, withdrawals] = await Promise.all([
      db.getWalletByUserId(userId),
      listTransactions(userId, 100),
      listDeposits(userId),
      listWithdrawals(userId),
    ]);
    res.json({
      balanceCents: wallet?.balanceCents ?? 0,
      balance: Number(((wallet?.balanceCents ?? 0) / 100).toFixed(2)),
      currency: wallet?.currency || 'USD',
      transactions: transactions.map(t => ({
        ...t,
        amount: Number((t.amountCents / 100).toFixed(2)),
      })),
      deposits: deposits.map(d => ({
        ...d,
        amount: Number((d.amountCents / 100).toFixed(2)),
      })),
      withdrawals: withdrawals.map(w => ({
        ...w,
        amount: Number((w.amountCents / 100).toFixed(2)),
      })),
    });
  } catch (err) {
    next(err);
  }
});

customerRouter.post('/wallet/deposits', requireAuth, verifyCsrf, async (req, res, next) => {
  try {
    const user = req.authUser!;
    const sec = await db.getSecuritySettings();
    const plat = await db.getPlatformSettings();

    const rl = await rateLimiter.consume('deposit_init', user.id, 15, 600_000);
    if (!rl.allowed) {
      return res.status(429).json({ error: 'Too many deposit attempts. Please wait a few minutes.' });
    }

    const parsed = depositInitSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid deposit request.' });
    }

    if (parsed.data.amount < plat.minDeposit || parsed.data.amount > plat.maxDeposit) {
      return res.status(400).json({
        error: `Deposit amount must be between $${plat.minDeposit} and $${plat.maxDeposit}.`,
      });
    }

    // Strict idempotency check prevents duplicate deposits
    const existing = await getDepositByIdempotencyKey(parsed.data.idempotencyKey);
    if (existing) {
      if (existing.userId !== user.id) {
        return res.status(409).json({ error: 'Idempotency key conflict.' });
      }
      return res.status(200).json({
        deposit: { ...existing, amount: Number((existing.amountCents / 100).toFixed(2)) },
        duplicate: true,
      });
    }

    const amountCents = Math.round(parsed.data.amount * 100);
    const referenceNumber = `LRC-${crypto.randomBytes(5).toString('hex').toUpperCase()}`;
    const flagged = parsed.data.amount >= sec.largeDepositAlertThresholdUsd;

    const checkout = await fimipayServerService.createCheckout({
      referenceNumber,
      amountUsd: parsed.data.amount,
      currency: 'USD',
      customerEmail: user.email,
      paymentMethod: parsed.data.paymentMethod,
      providerChannel: sanitizePlainText(parsed.data.providerChannel, 100),
      phoneNumber: parsed.data.phoneNumberOrAccount ? sanitizePlainText(parsed.data.phoneNumberOrAccount, 60) : undefined,
    });

    const deposit = await createDeposit({
      userId: user.id,
      amountCents,
      currency: 'USD',
      paymentMethod: parsed.data.paymentMethod,
      providerChannel: sanitizePlainText(parsed.data.providerChannel, 100),
      gatewayProvider: 'fimipay',
      referenceNumber,
      externalTxId: checkout.externalTxId,
      idempotencyKey: parsed.data.idempotencyKey,
      status: 'pending', // NEVER marked completed on client initiation
      phoneNumberOrAccount: parsed.data.phoneNumberOrAccount ? sanitizePlainText(parsed.data.phoneNumberOrAccount, 80) : undefined,
      checkoutUrl: checkout.checkoutUrl,
      flaggedSuspicious: flagged,
      flagReason: flagged ? `Exceeds deposit alert threshold ($${sec.largeDepositAlertThresholdUsd})` : undefined,
    });

    if (flagged) {
      await db.recordSecurityEvent({
        eventType: 'large_deposit_alert',
        severity: 'medium',
        userId: user.id,
        ipAddress: getClientIp(req),
        summary: `Large deposit initiated: $${parsed.data.amount.toFixed(2)} (ref ${referenceNumber}).`,
      });
    }

    res.status(201).json({
      deposit: { ...deposit, amount: Number((deposit.amountCents / 100).toFixed(2)) },
      checkout,
    });
  } catch (err) {
    next(err);
  }
});

customerRouter.post('/wallet/withdrawals', requireAuth, verifyCsrf, async (req, res, next) => {
  try {
    const user = req.authUser!;
    const sec = await db.getSecuritySettings();

    const parsed = withdrawalRequestSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid withdrawal request.' });
    }

    const existing = await getWithdrawalByIdempotencyKey(parsed.data.idempotencyKey);
    if (existing) {
      if (existing.userId !== user.id) {
        return res.status(409).json({ error: 'Idempotency key conflict.' });
      }
      return res.status(200).json({
        withdrawal: { ...existing, amount: Number((existing.amountCents / 100).toFixed(2)) },
        duplicate: true,
      });
    }

    const amountCents = Math.round(parsed.data.amount * 100);
    const referenceNumber = `WDR-${crypto.randomBytes(5).toString('hex').toUpperCase()}`;
    const requiresExtraReview = parsed.data.amount >= sec.largeWithdrawalReviewThresholdUsd;

    // Atomically debit wallet into escrow BEFORE recording withdrawal
    const { wallet } = await db.applyWalletMutation({
      userId: user.id,
      deltaCents: -amountCents,
      counterAccountCode: 'withdrawal_escrow',
      txType: 'withdrawal',
      referenceType: 'withdrawal',
      referenceId: referenceNumber,
      description: `Withdrawal request (${parsed.data.paymentMethod})`,
      paymentMethod: parsed.data.paymentMethod,
      idempotencyKey: `wdr_escrow_${parsed.data.idempotencyKey}`,
    });

    const withdrawal = await createWithdrawal({
      userId: user.id,
      amountCents,
      currency: 'USD',
      paymentMethod: parsed.data.paymentMethod,
      destination: sanitizePlainText(parsed.data.destination, 180),
      referenceNumber,
      idempotencyKey: parsed.data.idempotencyKey,
      status: 'pending',
      requiresExtraReview,
      reviewReason: requiresExtraReview
        ? `Exceeds withdrawal verification threshold ($${sec.largeWithdrawalReviewThresholdUsd})`
        : undefined,
    });

    if (requiresExtraReview) {
      await db.recordSecurityEvent({
        eventType: 'large_withdrawal_review',
        severity: 'high',
        userId: user.id,
        ipAddress: getClientIp(req),
        summary: `Withdrawal of $${parsed.data.amount.toFixed(2)} flagged for additional verification (ref ${referenceNumber}).`,
      });
    }

    res.status(201).json({
      withdrawal: { ...withdrawal, amount: Number((withdrawal.amountCents / 100).toFixed(2)) },
      balanceCents: wallet.balanceCents,
      balance: Number((wallet.balanceCents / 100).toFixed(2)),
    });
  } catch (err) {
    const maybeErr = err as { code?: string };
    if (maybeErr.code === 'INSUFFICIENT_FUNDS') {
      return res.status(400).json({ error: 'Insufficient wallet balance for this withdrawal.' });
    }
    if (maybeErr.code === 'DUPLICATE_TX') {
      return res.status(409).json({ error: 'Duplicate withdrawal request detected.' });
    }
    next(err);
  }
});

// --- SMS Orders & Messages (Server-side pricing, ownership checks, atomic refund) ---
customerRouter.get('/orders', requireAuth, async (req, res, next) => {
  try {
    const orders = await listSmsOrders(req.authUser!.id);
    res.json({
      orders: orders.map(o => ({
        ...o,
        price: Number((o.priceCents / 100).toFixed(2)),
      })),
    });
  } catch (err) {
    next(err);
  }
});

customerRouter.post('/orders/buy', requireAuth, verifyCsrf, async (req, res, next) => {
  try {
    const user = req.authUser!;
    const sec = await db.getSecuritySettings();
    const rl = await rateLimiter.consume('sms_buy', user.id, sec.smsPurchaseRateLimitPerMinute, 60_000);
    if (!rl.allowed) {
      return res.status(429).json({ error: 'SMS purchase rate limit reached. Please slow down.' });
    }

    const parsed = buyNumberSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid order request.' });
    }

    // Prevent duplicate SMS orders via idempotency key
    const existing = await getSmsOrderByIdempotencyKey(parsed.data.idempotencyKey);
    if (existing) {
      if (existing.userId !== user.id) {
        return res.status(409).json({ error: 'Idempotency key conflict.' });
      }
      return res.status(200).json({
        order: { ...existing, price: Number((existing.priceCents / 100).toFixed(2)) },
        duplicate: true,
      });
    }

    const [service, country, settings] = await Promise.all([
      getServiceById(parsed.data.serviceId),
      getCountryById(parsed.data.countryId),
      db.getPlatformSettings(),
    ]);

    if (!service || !service.active || !country || !country.active) {
      return res.status(400).json({ error: 'Selected service or country is unavailable.' });
    }

    // Price strictly calculated on server — never trust client-supplied price!
    const priceCents = calcPriceCents(service.basePriceCents, service.markupPercent, country.markupPercent, parsed.data.numberType);

    // 1) Atomically debit wallet FIRST so concurrent purchases can never overspend
    const tempOrderRef = `ORD-${crypto.randomBytes(5).toString('hex').toUpperCase()}`;
    await db.applyWalletMutation({
      userId: user.id,
      deltaCents: -priceCents,
      counterAccountCode: 'platform_revenue',
      txType: 'purchase',
      referenceType: 'sms_order',
      referenceId: tempOrderRef,
      description: `${service.name} (${country.name}) ${parsed.data.numberType}`,
      idempotencyKey: `ord_debit_${parsed.data.idempotencyKey}`,
    });

    // 2) Provision number strictly via backend SMS proxy
    const provResult = await smsProxyService.purchaseNumber(country.providerCode, service.id, parsed.data.numberType);
    if (!provResult.success || !provResult.phoneNumber) {
      // Automatic refund on provider failure
      await db.applyWalletMutation({
        userId: user.id,
        deltaCents: priceCents,
        counterAccountCode: 'platform_revenue',
        txType: 'refund',
        referenceType: 'sms_order_refund',
        referenceId: tempOrderRef,
        description: `Auto-refund: provider unavailable for ${service.name}`,
        idempotencyKey: `ord_autorefund_${parsed.data.idempotencyKey}`,
      });
      return res.status(503).json({
        error: provResult.error || 'Number provisioning failed. Your balance was automatically refunded.',
      });
    }

    const now = Date.now();
    const order = await createSmsOrder({
      userId: user.id,
      serviceId: service.id,
      countryId: country.id,
      providerId: provResult.providerId,
      providerOrderId: provResult.providerOrderId,
      phoneNumber: provResult.phoneNumber,
      priceCents,
      currency: 'USD',
      numberType: parsed.data.numberType,
      status: 'waiting_sms',
      idempotencyKey: parsed.data.idempotencyKey,
      rentalDurationHours: parsed.data.numberType === 'rental' ? 24 : undefined,
      canCancelUntil: new Date(now + 15 * 60_000).toISOString(),
      expiresAt: new Date(now + settings.orderTimeoutMinutes * 60_000).toISOString(),
    });

    const wallet = await db.getWalletByUserId(user.id);
    res.status(201).json({
      order: { ...order, price: Number((order.priceCents / 100).toFixed(2)) },
      balanceCents: wallet?.balanceCents ?? 0,
      balance: Number(((wallet?.balanceCents ?? 0) / 100).toFixed(2)),
    });
  } catch (err) {
    const maybeErr = err as { code?: string };
    if (maybeErr.code === 'INSUFFICIENT_FUNDS') {
      return res.status(400).json({ error: 'Insufficient wallet balance. Please add funds first.' });
    }
    if (maybeErr.code === 'DUPLICATE_TX') {
      return res.status(409).json({ error: 'Duplicate order prevented.' });
    }
    next(err);
  }
});

customerRouter.post('/orders/:id/cancel', requireAuth, verifyCsrf, async (req, res, next) => {
  try {
    const user = req.authUser!;
    const order = await getSmsOrderById(req.params.id);
    if (!order || order.userId !== user.id) {
      return res.status(404).json({ error: 'Order not found.' });
    }
    if (order.status !== 'waiting_sms' && order.status !== 'pending') {
      return res.status(400).json({ error: 'This order cannot be cancelled in its current state.' });
    }
    if (order.smsCode) {
      return res.status(400).json({ error: 'Orders that have already received an SMS cannot be refunded.' });
    }

    await smsProxyService.cancelOrder(order.providerId, order.providerOrderId);
    await updateSmsOrder(order.id, { status: 'cancelled' });

    const { wallet } = await db.applyWalletMutation({
      userId: user.id,
      deltaCents: order.priceCents,
      counterAccountCode: 'platform_revenue',
      txType: 'refund',
      referenceType: 'sms_order_cancel',
      referenceId: order.id,
      description: `Refund for cancelled order ${order.phoneNumber}`,
      idempotencyKey: `ord_cancel_${order.id}`,
    });

    res.json({
      success: true,
      balanceCents: wallet.balanceCents,
      balance: Number((wallet.balanceCents / 100).toFixed(2)),
    });
  } catch (err) {
    next(err);
  }
});

customerRouter.get('/orders/:id', requireAuth, async (req, res, next) => {
  try {
    const order = await getSmsOrderById(req.params.id);
    if (!order || order.userId !== req.authUser!.id) {
      return res.status(404).json({ error: 'Order not found.' });
    }
    res.json({ order: { ...order, price: Number((order.priceCents / 100).toFixed(2)) } });
  } catch (err) {
    next(err);
  }
});

customerRouter.get('/sms/messages', requireAuth, async (req, res, next) => {
  try {
    const messages = await listSmsMessagesForUser(req.authUser!.id);
    res.json({ messages });
  } catch (err) {
    next(err);
  }
});

customerRouter.post('/sms/messages/:id/read', requireAuth, verifyCsrf, async (req, res, next) => {
  try {
    const ok = await markSmsMessageRead(req.params.id, req.authUser!.id);
    if (!ok) return res.status(404).json({ error: 'Message not found.' });
    res.json({ success: true });
  } catch (err) {
    next(err);
  }
});

// --- Customer Developer API Keys (stored hashed, revealed once) ---
customerRouter.get('/api-keys', requireAuth, async (req, res, next) => {
  try {
    const keys = await listUserApiKeys(req.authUser!.id);
    res.json({
      apiKeys: keys.map(k => ({
        id: k.id,
        name: k.name,
        prefix: k.prefix,
        maskedKey: k.maskedKey,
        permissions: k.permissions,
        status: k.status,
        lastUsedAt: k.lastUsedAt || null,
        createdAt: k.createdAt,
      })),
    });
  } catch (err) {
    next(err);
  }
});

customerRouter.post('/api-keys', requireAuth, verifyCsrf, async (req, res, next) => {
  try {
    const name = sanitizePlainText(typeof req.body?.name === 'string' ? req.body.name : '', 80);
    if (name.length < 2) return res.status(400).json({ error: 'API key name is required.' });
    const permissions = Array.isArray(req.body?.permissions)
      ? req.body.permissions.filter((p: unknown) => typeof p === 'string' && ['read_balance', 'buy_number', 'read_sms', 'cancel_order'].includes(p))
      : ['read_balance', 'read_sms'];

    const { fullKey, prefix, maskedKey, keyHash } = generateApiKey();
    const record = await createApiKey({
      userId: req.authUser!.id,
      name,
      prefix,
      maskedKey,
      keyHash,
      permissions,
      status: 'active',
    });

    res.status(201).json({
      apiKey: {
        id: record.id,
        name: record.name,
        maskedKey: record.maskedKey,
        permissions: record.permissions,
        status: record.status,
        createdAt: record.createdAt,
      },
      plainKey: fullKey, // Shown exactly once
    });
  } catch (err) {
    next(err);
  }
});

customerRouter.delete('/api-keys/:id', requireAuth, verifyCsrf, async (req, res, next) => {
  try {
    const ok = await revokeApiKey(req.params.id, req.authUser!.id);
    if (!ok) return res.status(404).json({ error: 'API key not found.' });
    res.json({ success: true });
  } catch (err) {
    next(err);
  }
});

// --- Support Tickets ---
customerRouter.get('/support/tickets', requireAuth, async (req, res, next) => {
  try {
    const tickets = await listSupportTickets(req.authUser!.id);
    res.json({ tickets });
  } catch (err) {
    next(err);
  }
});

customerRouter.post('/support/tickets', requireAuth, verifyCsrf, async (req, res, next) => {
  try {
    const parsed = supportTicketCreateSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid ticket data.' });
    }
    const result = await createSupportTicket(
      {
        userId: req.authUser!.id,
        subject: sanitizePlainText(parsed.data.subject, 160),
        category: parsed.data.category,
        priority: parsed.data.priority,
        status: 'open',
      },
      {
        senderRole: 'user',
        senderName: req.authUser!.fullName,
        message: sanitizePlainText(parsed.data.message, 3000),
      }
    );
    res.status(201).json(result);
  } catch (err) {
    next(err);
  }
});

customerRouter.post('/support/tickets/:id/reply', requireAuth, verifyCsrf, async (req, res, next) => {
  try {
    const parsed = supportReplySchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: 'Message is required.' });
    }
    const tickets = await listSupportTickets(req.authUser!.id);
    const owns = tickets.some(t => t.id === req.params.id);
    if (!owns) return res.status(404).json({ error: 'Ticket not found.' });

    const reply = await addTicketReply(
      req.params.id,
      'user',
      req.authUser!.fullName,
      sanitizePlainText(parsed.data.message, 3000),
      'pending'
    );
    res.status(201).json({ reply });
  } catch (err) {
    next(err);
  }
});

// --- Notifications & Referrals ---
customerRouter.get('/notifications', requireAuth, async (req, res, next) => {
  try {
    const notifications = await listUserNotifications(req.authUser!.id);
    res.json({ notifications });
  } catch (err) {
    next(err);
  }
});

customerRouter.post('/notifications/read', requireAuth, verifyCsrf, async (req, res, next) => {
  try {
    const id = typeof req.body?.id === 'string' ? req.body.id : undefined;
    await markNotificationsRead(req.authUser!.id, id);
    res.json({ success: true });
  } catch (err) {
    next(err);
  }
});

customerRouter.get('/referrals', requireAuth, async (req, res, next) => {
  try {
    const referrals = await listReferralsForUser(req.authUser!.id);
    res.json({
      referralCode: req.authUser!.referralCode,
      referrals: referrals.map(r => ({
        ...r,
        totalBonus: Number((r.totalBonusCents / 100).toFixed(2)),
      })),
    });
  } catch (err) {
    next(err);
  }
});

// --- External Developer API v1 (Bearer API key auth) ---
customerRouter.get('/public/balance', requireApiKey, async (req, res, next) => {
  try {
    if (!req.apiKeyPermissions?.includes('read_balance')) {
      return res.status(403).json({ error: 'API key missing read_balance permission.' });
    }
    const wallet = await db.getWalletByUserId(req.apiKeyUserId!);
    res.json({
      balance: Number(((wallet?.balanceCents ?? 0) / 100).toFixed(2)),
      currency: wallet?.currency || 'USD',
    });
  } catch (err) {
    next(err);
  }
});

customerRouter.get('/public/orders', requireApiKey, async (req, res, next) => {
  try {
    if (!req.apiKeyPermissions?.includes('read_sms')) {
      return res.status(403).json({ error: 'API key missing read_sms permission.' });
    }
    const orders = await listSmsOrders(req.apiKeyUserId!);
    res.json({
      orders: orders.map(o => ({
        id: o.id,
        phoneNumber: o.phoneNumber,
        status: o.status,
        smsCode: o.smsCode || null,
        price: Number((o.priceCents / 100).toFixed(2)),
        createdAt: o.createdAt,
      })),
    });
  } catch (err) {
    next(err);
  }
});
