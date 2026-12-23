import { UserRole } from '../config/constants.ts';

export type UserStatus = 'active' | 'suspended' | 'banned' | 'pending_deletion';
export type TransactionType = 'deposit' | 'purchase' | 'refund' | 'withdrawal' | 'bonus' | 'adjustment';
export type TransactionStatus = 'pending' | 'completed' | 'failed' | 'cancelled' | 'refunded';
export type OrderStatus = 'pending' | 'waiting_sms' | 'sms_received' | 'completed' | 'cancelled' | 'expired' | 'failed';
export type NumberType = 'activation' | 'rental';
export type PaymentMethodType = 'card' | 'mobile_money' | 'bank' | 'crypto';

export interface DbUser {
  id: string;
  email: string;
  normalizedEmail: string;
  passwordHash: string;
  fullName: string;
  phone?: string;
  role: UserRole;
  status: UserStatus;
  currency: string;
  referralCode: string;
  referredBy?: string;
  emailVerified: boolean;
  emailVerifiedAt?: string;
  failedLoginAttempts: number;
  lastFailedLoginAt?: string;
  loginThrottledUntil?: string;
  requiresCaptcha: boolean;
  deletionRequestedAt?: string;
  deletionReason?: string;
  lastLoginAt?: string;
  lastLoginIp?: string;
  createdAt: string;
  updatedAt: string;
}

export interface DbWallet {
  id: string;
  userId: string;
  currency: string;
  balanceCents: number;
  version: number;
  createdAt: string;
  updatedAt: string;
}

export interface DbLedgerEntry {
  id: string;
  journalId: string;
  walletId: string | null;
  accountCode: string;
  direction: 'debit' | 'credit';
  amountCents: number;
  currency: string;
  balanceAfterCents: number | null;
  referenceType: string;
  referenceId: string;
  description: string;
  createdAt: string;
}

export interface DbSession {
  id: string;
  userId: string;
  tokenHash: string;
  csrfTokenHash: string;
  ipAddress: string;
  userAgent: string;
  deviceLabel?: string;
  mfaVerified: boolean;
  reauthAt?: string;
  lastActiveAt: string;
  expiresAt: string;
  revokedAt?: string;
  revokedReason?: string;
  createdAt: string;
}

export interface DbPasswordResetRequest {
  id: string;
  userId: string | null;
  normalizedEmail: string;
  ipAddress: string;
  userAgent?: string;
  accepted: boolean;
  blockedReason?: string;
  createdAt: string;
}

export interface DbPasswordResetToken {
  id: string;
  userId: string;
  tokenHash: string;
  expiresAt: string;
  usedAt?: string;
  ipAddress: string;
  createdAt: string;
}

export interface DbEmailVerificationToken {
  id: string;
  userId: string;
  tokenHash: string;
  expiresAt: string;
  usedAt?: string;
  createdAt: string;
}

export interface DbMfaCredential {
  id: string;
  userId: string;
  secretEncrypted: string;
  enabled: boolean;
  verifiedAt?: string;
  createdAt: string;
  updatedAt: string;
}

export interface DbMfaRecoveryCode {
  id: string;
  userId: string;
  codeHash: string;
  usedAt?: string;
  createdAt: string;
}

export interface DbLoginActivity {
  id: string;
  userId: string | null;
  emailAttempt: string;
  ipAddress: string;
  userAgent: string;
  success: boolean;
  failureReason?: string;
  suspicious: boolean;
  createdAt: string;
}

export interface DbSecurityEvent {
  id: string;
  eventType: string;
  severity: 'low' | 'medium' | 'high' | 'critical';
  userId: string | null;
  ipAddress?: string;
  summary: string;
  metadata?: Record<string, unknown>;
  resolved: boolean;
  resolvedBy?: string;
  resolvedAt?: string;
  createdAt: string;
}

export interface DbBlockedIp {
  id: string;
  ipAddress: string;
  reason: string;
  blockedBy?: string;
  expiresAt?: string;
  createdAt: string;
}

export interface DbTransaction {
  id: string;
  userId: string;
  amountCents: number;
  currency: string;
  type: TransactionType;
  status: TransactionStatus;
  description: string;
  referenceId?: string;
  paymentMethod?: string;
  idempotencyKey?: string;
  createdAt: string;
}

export interface DbDeposit {
  id: string;
  userId: string;
  amountCents: number;
  currency: string;
  paymentMethod: PaymentMethodType;
  providerChannel: string;
  gatewayProvider: string;
  referenceNumber: string;
  externalTxId?: string;
  idempotencyKey: string;
  status: TransactionStatus;
  phoneNumberOrAccount?: string;
  checkoutUrl?: string;
  flaggedSuspicious: boolean;
  flagReason?: string;
  approvedBy?: string;
  completedAt?: string;
  adminNotes?: string;
  createdAt: string;
}

export interface DbWithdrawal {
  id: string;
  userId: string;
  amountCents: number;
  currency: string;
  paymentMethod: PaymentMethodType;
  destination: string;
  referenceNumber: string;
  idempotencyKey: string;
  status: TransactionStatus;
  requiresExtraReview: boolean;
  reviewReason?: string;
  reviewedBy?: string;
  reviewedAt?: string;
  adminNotes?: string;
  createdAt: string;
}

export interface DbWebhookEvent {
  id: string;
  gateway: string;
  eventId: string;
  referenceNumber: string;
  signatureValid: boolean;
  payloadHash: string;
  processed: boolean;
  createdAt: string;
}

export interface DbCountry {
  id: string;
  name: string;
  code: string;
  dialCode: string;
  flag: string;
  providerCode: string;
  basePriceCents: number;
  markupPercent: number;
  active: boolean;
  availableCount: number;
}

export interface DbServiceItem {
  id: string;
  name: string;
  category: string;
  iconKey: string;
  basePriceCents: number;
  markupPercent: number;
  active: boolean;
  popular: boolean;
}

export interface DbSmsProvider {
  id: string;
  name: string;
  apiUrl: string;
  protocol: string;
  status: 'active' | 'inactive' | 'degraded';
  isDefault: boolean;
  isSandbox: boolean;
  priority: number;
  timeoutMs: number;
  maxRetries: number;
  pingMs: number;
  successRate: number;
  supportedCountriesCount: number;
  notes?: string;
  createdAt: string;
  updatedAt: string;
}

export interface DbProviderCredential {
  id: string;
  providerId: string;
  apiKeyEncrypted: string;
  apiSecretEncrypted?: string;
  keyVersion: number;
  updatedBy?: string;
  updatedAt: string;
}

export interface DbSmsOrder {
  id: string;
  userId: string;
  serviceId: string;
  countryId: string;
  providerId?: string;
  providerOrderId?: string;
  phoneNumber: string;
  priceCents: number;
  currency: string;
  numberType: NumberType;
  status: OrderStatus;
  idempotencyKey: string;
  smsCode?: string;
  fullSmsMessage?: string;
  rentalDurationHours?: number;
  canCancelUntil: string;
  expiresAt: string;
  createdAt: string;
  updatedAt: string;
}

export interface DbSmsMessage {
  id: string;
  orderId: string;
  userId: string;
  sender: string;
  code: string;
  fullMessage: string;
  isRead: boolean;
  receivedAt: string;
}

export interface DbApiKey {
  id: string;
  userId: string;
  name: string;
  prefix: string;
  maskedKey: string;
  keyHash: string;
  permissions: string[];
  status: 'active' | 'revoked';
  lastUsedAt?: string;
  revokedAt?: string;
  createdAt: string;
}

export interface DbSupportTicket {
  id: string;
  userId: string;
  subject: string;
  category: string;
  priority: 'low' | 'medium' | 'high' | 'urgent';
  status: 'open' | 'pending' | 'resolved' | 'closed';
  createdAt: string;
  updatedAt: string;
}

export interface DbTicketReply {
  id: string;
  ticketId: string;
  senderRole: string;
  senderName: string;
  message: string;
  createdAt: string;
}

export interface DbNotification {
  id: string;
  userId: string;
  title: string;
  message: string;
  type: string;
  isRead: boolean;
  actionUrl?: string;
  createdAt: string;
}

export interface DbReferralRecord {
  id: string;
  referrerUserId: string;
  refereeUserId: string;
  commissionRatePct: number;
  totalBonusCents: number;
  flaggedSuspicious: boolean;
  flagReason?: string;
  createdAt: string;
}

export interface DbAdminAuditLog {
  id: string;
  adminId: string;
  adminEmail: string;
  adminRole: UserRole;
  action: string;
  targetUserId?: string;
  targetUserEmail?: string;
  oldValue?: string;
  newValue?: string;
  reason: string;
  ipAddress: string;
  createdAt: string;
}

export function sanitizeUserPublic(user: DbUser, balanceCents: number = 0, mfaEnabled: boolean = false) {
  return {
    id: user.id,
    email: user.email,
    fullName: user.fullName,
    phone: user.phone || '',
    role: user.role,
    status: user.status,
    currency: user.currency,
    balance: Number((balanceCents / 100).toFixed(2)),
    balanceCents,
    referralCode: user.referralCode,
    referredBy: user.referredBy || null,
    emailVerified: user.emailVerified,
    twoFactorEnabled: mfaEnabled,
    deletionRequestedAt: user.deletionRequestedAt || null,
    lastLoginAt: user.lastLoginAt || null,
    createdAt: user.createdAt,
  };
}
