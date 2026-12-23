export type UserRole =
  | 'super_admin'
  | 'admin'
  | 'support_agent'
  | 'finance_manager'
  | 'customer';
export type UserStatus = 'active' | 'suspended' | 'banned' | 'pending_deletion';

export interface User {
  id: string;
  email: string;
  fullName: string;
  phone?: string;
  role: UserRole;
  balance: number;
  currency: string;
  status: UserStatus;
  referralCode: string;
  referredBy?: string;
  referralEarnings: number;
  referralCount: number;
  emailVerified: boolean;
  twoFactorEnabled: boolean;
  deletionRequestedAt?: string | null;
  createdAt: string;
  lastLogin: string;
}

export interface Country {
  id: string;
  name: string;
  code: string; // ISO 2 (e.g. US, GB, TZ, KE, NG, DE)
  dialCode: string; // e.g. +1, +44, +255, +254
  flag: string; // emoji flag
  providerCode: string;
  basePrice: number;
  markupPercent: number;
  customerPrice: number;
  active: boolean;
  availableCount: number;
}

export interface ServiceItem {
  id: string;
  name: string;
  category: 'messaging' | 'social' | 'e-commerce' | 'entertainment' | 'finance' | 'other';
  iconKey: string;
  basePrice: number;
  markupPercent: number;
  customerPrice: number;
  active: boolean;
  popular?: boolean;
}

export type NumberType = 'activation' | 'rental';

export type OrderStatus =
  | 'pending'
  | 'waiting_sms'
  | 'sms_received'
  | 'completed'
  | 'cancelled'
  | 'expired'
  | 'failed';

export interface Order {
  id: string;
  userId: string;
  serviceId: string;
  serviceName: string;
  serviceIcon: string;
  countryId: string;
  countryName: string;
  countryCode: string;
  countryFlag: string;
  dialCode: string;
  number: string;
  price: number;
  currency: string;
  status: OrderStatus;
  numberType: NumberType;
  createdAt: string;
  expiresAt: string;
  canCancelUntil: string;
  smsCode?: string;
  fullSmsMessage?: string;
  providerId: string;
  rentalDurationHours?: number;
}

export interface SMSMessage {
  id: string;
  orderId: string;
  userId: string;
  serviceName: string;
  countryFlag: string;
  phoneNumber: string;
  sender: string;
  code: string;
  fullMessage: string;
  receivedAt: string;
  isRead: boolean;
}

export type TransactionType =
  | 'deposit'
  | 'purchase'
  | 'refund'
  | 'withdrawal'
  | 'bonus'
  | 'adjustment';

export type TransactionStatus =
  | 'pending'
  | 'completed'
  | 'failed'
  | 'cancelled'
  | 'refunded';

export interface Transaction {
  id: string;
  userId: string;
  userEmail?: string;
  amount: number;
  currency: string;
  type: TransactionType;
  status: TransactionStatus;
  date: string;
  description: string;
  referenceId?: string;
  paymentMethod?: string;
}

export type PaymentMethodType = 'card' | 'mobile_money' | 'bank' | 'crypto';

export interface DepositRequest {
  id: string;
  userId: string;
  userEmail: string;
  amount: number;
  currency: string;
  paymentMethod: PaymentMethodType;
  providerChannel: string; // e.g. 'M-Pesa', 'Visa/Mastercard', 'USDT-TRC20', 'Bankwire'
  status: TransactionStatus;
  referenceNumber: string;
  phoneNumberOrAccount?: string;
  gatewayProvider?: string;
  checkoutUrl?: string;
  instructions?: {
    paybillOrTill?: string;
    accountNumber?: string;
    accountName?: string;
    networkName?: string;
    promptMessage?: string;
    cryptoAddress?: string;
  };
  createdAt: string;
  completedAt?: string;
  adminNotes?: string;
}

export interface ApiKey {
  id: string;
  userId: string;
  name: string;
  prefix: string;
  maskedKey: string;
  fullKey?: string; // only returned once upon creation
  createdAt: string;
  lastUsedAt?: string;
  status: 'active' | 'revoked';
  permissions: string[];
}

export type TicketPriority = 'low' | 'medium' | 'high' | 'urgent';
export type TicketStatus = 'open' | 'pending' | 'resolved' | 'closed';

export interface TicketReply {
  id: string;
  sender: 'user' | 'support' | 'admin';
  senderName: string;
  message: string;
  createdAt: string;
}

export interface SupportTicket {
  id: string;
  userId: string;
  userEmail: string;
  userName: string;
  subject: string;
  category: 'billing' | 'number_issue' | 'api' | 'account' | 'general';
  priority: TicketPriority;
  status: TicketStatus;
  createdAt: string;
  updatedAt: string;
  replies: TicketReply[];
}

export interface AuditLog {
  id: string;
  adminId: string;
  adminEmail: string;
  action: string;
  targetUserId?: string;
  targetUserEmail?: string;
  oldValue?: string;
  newValue?: string;
  reason: string;
  ipAddress: string;
  timestamp: string;
}

export interface ProviderConfig {
  id: string;
  name: string;
  apiUrl: string;
  apiKey?: string;
  apiSecret?: string;
  protocol?: 'rest_bearer' | 'query_token' | 'basic_auth' | 'custom';
  status: 'active' | 'inactive' | 'degraded';
  isDefault: boolean;
  priority: number;
  pingMs: number;
  successRate: number;
  supportedCountriesCount: number;
  notes?: string;
}

export interface PaymentGatewayConfig {
  id: string;
  name: string;
  type: PaymentMethodType;
  channel: string;
  status: 'active' | 'inactive';
  merchantOrAccountNumber?: string;
  apiKeyOrPublicKey?: string;
  apiSecretKey?: string;
  webhookSecret?: string;
  instructions?: string;
  currency: string;
  minDeposit: number;
  maxDeposit: number;
  createdAt: string;
}

export interface PlatformSettings {
  siteName: string;
  logoText: string;
  currency: string;
  currencySymbol: string;
  defaultMarkupPercent: number;
  minDeposit: number;
  maxDeposit: number;
  referralCommissionPercent: number;
  maintenanceMode: boolean;
  supportEmail: string;
  telegramSupport: string;
  googleAnalyticsId: string;
  orderTimeoutMinutes: number;
  allowManualDepositApproval: boolean;
}

export interface CustomPhoneNumber {
  id: string;
  number: string;
  countryId: string;
  countryName?: string;
  countryFlag?: string;
  serviceId?: string;
  serviceName?: string;
  providerId: string;
  providerName?: string;
  wholesaleCost: number;
  status: 'available' | 'in_use' | 'inactive';
  notes?: string;
  createdAt: string;
}

export interface NotificationItem {
  id: string;
  userId: string;
  title: string;
  message: string;
  type: 'sms' | 'order' | 'deposit' | 'refund' | 'security' | 'system';
  isRead: boolean;
  createdAt: string;
  actionUrl?: string;
}
