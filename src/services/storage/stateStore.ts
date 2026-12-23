import {
  User,
  Country,
  ServiceItem,
  Order,
  SMSMessage,
  Transaction,
  DepositRequest,
  ApiKey,
  SupportTicket,
  AuditLog,
  PlatformSettings,
  NotificationItem,
  PaymentMethodType,
  ProviderConfig,
  PaymentGatewayConfig,
  CustomPhoneNumber,
} from '../../types';
import { INITIAL_COUNTRIES, INITIAL_SERVICES } from '../sms/catalogData';
import { mockSMSProvider } from '../sms/MockSMSProvider';
import { fimipayService } from '../payments/FimiPayService';

const STORAGE_KEY = 'laracell_production_state_v1';

export interface AppState {
  currentUser: User | null;
  users: User[];
  countries: Country[];
  services: ServiceItem[];
  orders: Order[];
  smsMessages: SMSMessage[];
  transactions: Transaction[];
  deposits: DepositRequest[];
  apiKeys: ApiKey[];
  supportTickets: SupportTicket[];
  auditLogs: AuditLog[];
  settings: PlatformSettings;
  notifications: NotificationItem[];
  providerConfigs: ProviderConfig[];
  paymentGateways: PaymentGatewayConfig[];
  customPhoneNumbers: CustomPhoneNumber[];
}

const DEFAULT_USERS: User[] = [
  {
    id: 'user_trent_admin',
    email: 'trentwelchtz@gmail.com',
    password: 'demo123456',
    fullName: 'Trent Welch (SuperAdmin)',
    phone: '+255 754 000 111',
    role: 'admin',
    balance: 245.50,
    currency: 'USD',
    status: 'active',
    referralCode: 'TRENT99',
    referralEarnings: 42.10,
    referralCount: 14,
    emailVerified: true,
    twoFactorEnabled: true,
    createdAt: '2026-08-10T10:00:00Z',
    lastLogin: '2026-09-26T06:00:00Z',
  },
  {
    id: 'user_alex_dev',
    email: 'alex.developer@example.com',
    password: 'demo123456',
    fullName: 'Alex Vance',
    phone: '+1 (555) 019-2831',
    role: 'user',
    balance: 18.50,
    currency: 'USD',
    status: 'active',
    referralCode: 'ALEXVANCE',
    referredBy: 'TRENT99',
    referralEarnings: 4.80,
    referralCount: 3,
    emailVerified: true,
    twoFactorEnabled: false,
    createdAt: '2026-09-01T14:30:00Z',
    lastLogin: '2026-09-26T05:30:00Z',
  },
  {
    id: 'user_sarah_marketing',
    email: 'sarah.k@globalagency.io',
    password: 'demo123456',
    fullName: 'Sarah Kim',
    role: 'user',
    balance: 64.00,
    currency: 'USD',
    status: 'active',
    referralCode: 'SARAHK',
    referralEarnings: 12.50,
    referralCount: 8,
    emailVerified: true,
    twoFactorEnabled: true,
    createdAt: '2026-09-12T09:15:00Z',
    lastLogin: '2026-09-25T19:00:00Z',
  },
  {
    id: 'user_suspicious_bot',
    email: 'suspicious.tester@tempinbox.org',
    password: 'demo123456',
    fullName: 'Spam Bot Test',
    role: 'user',
    balance: 0.00,
    currency: 'USD',
    status: 'suspended',
    referralCode: 'BOTTEST',
    referralEarnings: 0,
    referralCount: 0,
    emailVerified: false,
    twoFactorEnabled: false,
    createdAt: '2026-09-20T11:00:00Z',
    lastLogin: '2026-09-20T11:02:00Z',
  }
];

export const DEFAULT_PROVIDERS: ProviderConfig[] = [
  {
    id: 'prov-mock',
    name: 'Laracell Sandbox Engine (Demo)',
    apiUrl: 'https://sandbox.laracell.internal',
    protocol: 'custom',
    status: 'active',
    isDefault: true,
    priority: 1,
    pingMs: 14,
    successRate: 99.8,
    supportedCountriesCount: 14,
    notes: 'Built-in telecommunications simulation engine'
  },
  {
    id: 'prov-5sim',
    name: '5SIM Carrier API Direct',
    apiUrl: 'https://api.5sim.net/v1/guest',
    protocol: 'rest_bearer',
    status: 'active',
    isDefault: false,
    priority: 2,
    pingMs: 110,
    successRate: 98.4,
    supportedCountriesCount: 140,
    notes: 'Global direct cellular carrier integration'
  },
  {
    id: 'prov-sms-activate',
    name: 'SMS-Activate Aggregator',
    apiUrl: 'https://api.sms-activate.org/stubs/handler_api.php',
    protocol: 'query_token',
    status: 'active',
    isDefault: false,
    priority: 3,
    pingMs: 145,
    successRate: 97.2,
    supportedCountriesCount: 110,
    notes: 'Backup failover line provider'
  }
];

export const DEFAULT_PAYMENT_GATEWAYS: PaymentGatewayConfig[] = [
  {
    id: 'gw-mpesa',
    name: 'Vodacom M-Pesa Express',
    type: 'mobile_money',
    channel: 'Vodacom M-Pesa STK Push',
    status: 'active',
    merchantOrAccountNumber: '542910',
    instructions: 'Merchant Till 542910. Account Name: LARACELL TELECOM. Instant STK push to phone.',
    currency: 'USD',
    minDeposit: 5,
    maxDeposit: 2500,
    createdAt: '2026-08-01T00:00:00Z',
  },
  {
    id: 'gw-airtel',
    name: 'Airtel Money International',
    type: 'mobile_money',
    channel: 'Airtel Money B2C',
    status: 'active',
    merchantOrAccountNumber: '891024',
    instructions: 'Paybill 891024. Confirm with your Airtel Money PIN.',
    currency: 'USD',
    minDeposit: 5,
    maxDeposit: 2500,
    createdAt: '2026-08-01T00:00:00Z',
  },
  {
    id: 'gw-stripe',
    name: 'Stripe Unified Card Gateway',
    type: 'card',
    channel: 'Visa, Mastercard & American Express',
    status: 'active',
    apiKeyOrPublicKey: 'pk_live_51LrcStripeGlobalKey',
    instructions: 'Secure 3D-Secure 2.0 card processing. 0% transaction fee.',
    currency: 'USD',
    minDeposit: 10,
    maxDeposit: 5000,
    createdAt: '2026-08-01T00:00:00Z',
  },
  {
    id: 'gw-crypto',
    name: 'USDT TRC-20 Automated Gateway',
    type: 'crypto',
    channel: 'TRON TRC-20 Smart Contract',
    status: 'active',
    merchantOrAccountNumber: 'TXs5a9eX7vB3mYqLw1kZ4pE6rT8nF2cD1a',
    instructions: 'Send USDT on TRON network only. 12 block confirmations.',
    currency: 'USD',
    minDeposit: 10,
    maxDeposit: 10000,
    createdAt: '2026-08-01T00:00:00Z',
  },
  {
    id: 'gw-bank',
    name: 'Standard Chartered SWIFT Wire',
    type: 'bank',
    channel: 'International Bank Wire Transfer',
    status: 'active',
    merchantOrAccountNumber: '9840 2311 0048 2911',
    instructions: 'Beneficiary: LARACELL GLOBAL SERVICES INC. Include payment ref in wire memo.',
    currency: 'USD',
    minDeposit: 50,
    maxDeposit: 50000,
    createdAt: '2026-08-01T00:00:00Z',
  }
];

export const DEFAULT_CUSTOM_PHONE_NUMBERS: CustomPhoneNumber[] = [
  {
    id: 'cnum-1',
    number: '+1 (555) 392-8104',
    countryId: 'us',
    countryName: 'United States',
    countryFlag: '🇺🇸',
    serviceId: 'all',
    serviceName: 'All Services',
    providerId: 'prov-mock',
    providerName: 'Custom SIM Bank (Rack A1)',
    wholesaleCost: 0.20,
    status: 'available',
    notes: 'Physical GSM SIM Modem Port #1 - T-Mobile USA line',
    createdAt: '2026-09-01T00:00:00Z',
  },
  {
    id: 'cnum-2',
    number: '+255 765 892 110',
    countryId: 'tz',
    countryName: 'Tanzania',
    countryFlag: '🇹🇿',
    serviceId: 'whatsapp',
    serviceName: 'WhatsApp',
    providerId: 'prov-mock',
    providerName: 'Local GSM GoIP Gateway',
    wholesaleCost: 0.15,
    status: 'available',
    notes: 'Dedicated Vodacom TZ SIM Card Slot #2',
    createdAt: '2026-09-05T00:00:00Z',
  },
  {
    id: 'cnum-3',
    number: '+44 7700 900234',
    countryId: 'gb',
    countryName: 'United Kingdom',
    countryFlag: '🇬🇧',
    serviceId: 'telegram',
    serviceName: 'Telegram',
    providerId: 'prov-mock',
    providerName: 'UK Direct Carrier Line',
    wholesaleCost: 0.28,
    status: 'available',
    notes: 'Direct UK EE cellular trunk',
    createdAt: '2026-09-10T00:00:00Z',
  },
];

const DEFAULT_ORDERS: Order[] = [
  {
    id: 'ORD-78912',
    userId: 'user_alex_dev',
    serviceId: 'whatsapp',
    serviceName: 'WhatsApp',
    serviceIcon: 'MessageSquare',
    countryId: 'us',
    countryName: 'United States',
    countryCode: 'US',
    countryFlag: '🇺🇸',
    dialCode: '+1',
    number: '+1 (555) 019-3382 (DEMO)',
    price: 0.47,
    currency: 'USD',
    status: 'completed',
    numberType: 'activation',
    createdAt: new Date(Date.now() - 3600 * 1000 * 2).toISOString(),
    expiresAt: new Date(Date.now() - 3600 * 1000 * 1.5).toISOString(),
    canCancelUntil: new Date(Date.now() - 3600 * 1000 * 1.9).toISOString(),
    smsCode: '849201',
    fullSmsMessage: 'Your WhatsApp code is 849-201. Do not share it with anyone.',
    providerId: 'mock-provider'
  },
  {
    id: 'ORD-78913',
    userId: 'user_alex_dev',
    serviceId: 'telegram',
    serviceName: 'Telegram',
    serviceIcon: 'Send',
    countryId: 'tz',
    countryName: 'Tanzania',
    countryCode: 'TZ',
    countryFlag: '🇹🇿',
    dialCode: '+255',
    number: '+255 754 019 441 (DEMO)',
    price: 0.39,
    currency: 'USD',
    status: 'waiting_sms',
    numberType: 'activation',
    createdAt: new Date(Date.now() - 60 * 1000 * 3).toISOString(),
    expiresAt: new Date(Date.now() + 60 * 1000 * 17).toISOString(),
    canCancelUntil: new Date(Date.now() + 60 * 1000 * 2).toISOString(),
    providerId: 'mock-provider'
  }
];

const DEFAULT_SMS: SMSMessage[] = [
  {
    id: 'sms-1',
    orderId: 'ORD-78912',
    userId: 'user_alex_dev',
    serviceName: 'WhatsApp',
    countryFlag: '🇺🇸',
    phoneNumber: '+1 (555) 019-3382 (DEMO)',
    sender: 'WHATSAPP',
    code: '849201',
    fullMessage: 'Your WhatsApp code is 849-201. Do not share it with anyone.',
    receivedAt: new Date(Date.now() - 3600 * 1000 * 1.9).toISOString(),
    isRead: true
  }
];

const DEFAULT_TRANSACTIONS: Transaction[] = [
  {
    id: 'TX-1092',
    userId: 'user_alex_dev',
    userEmail: 'alex.developer@example.com',
    amount: 20.00,
    currency: 'USD',
    type: 'deposit',
    status: 'completed',
    date: new Date(Date.now() - 86400 * 1000 * 3).toISOString(),
    description: 'Wallet top-up via M-Pesa Mobile Money (Ref: MP-892188)',
    paymentMethod: 'mobile_money'
  },
  {
    id: 'TX-1093',
    userId: 'user_alex_dev',
    userEmail: 'alex.developer@example.com',
    amount: -0.47,
    currency: 'USD',
    type: 'purchase',
    status: 'completed',
    date: new Date(Date.now() - 3600 * 1000 * 2).toISOString(),
    description: 'Virtual Number Purchase (WhatsApp USA +1 555-019-3382)',
    referenceId: 'ORD-78912'
  },
  {
    id: 'TX-1094',
    userId: 'user_alex_dev',
    userEmail: 'alex.developer@example.com',
    amount: -0.39,
    currency: 'USD',
    type: 'purchase',
    status: 'completed',
    date: new Date(Date.now() - 60 * 1000 * 3).toISOString(),
    description: 'Virtual Number Purchase (Telegram Tanzania +255 754-019-441)',
    referenceId: 'ORD-78913'
  }
];

const DEFAULT_DEPOSITS: DepositRequest[] = [
  {
    id: 'DEP-401',
    userId: 'user_sarah_marketing',
    userEmail: 'sarah.k@globalagency.io',
    amount: 50.00,
    currency: 'USD',
    paymentMethod: 'card',
    providerChannel: 'Visa / Mastercard',
    status: 'pending',
    referenceNumber: 'LRC-PAY-98124',
    createdAt: new Date(Date.now() - 3600 * 1000 * 4).toISOString(),
    adminNotes: 'Awaiting 3D Secure / Stripe gateway webhook confirmation'
  },
  {
    id: 'DEP-402',
    userId: 'user_alex_dev',
    userEmail: 'alex.developer@example.com',
    amount: 20.00,
    currency: 'USD',
    paymentMethod: 'mobile_money',
    providerChannel: 'Vodacom M-Pesa',
    status: 'completed',
    referenceNumber: 'LRC-PAY-88210',
    phoneNumberOrAccount: '+255 765 892 110',
    createdAt: new Date(Date.now() - 86400 * 1000 * 3).toISOString(),
    completedAt: new Date(Date.now() - 86400 * 1000 * 3 + 120000).toISOString(),
    adminNotes: 'Confirmed via M-Pesa Till reconciliation'
  }
];

const DEFAULT_API_KEYS: ApiKey[] = [
  {
    id: 'key-1',
    userId: 'user_alex_dev',
    name: 'Production Server Backend Key',
    prefix: 'lrc_live_9a',
    maskedKey: 'lrc_live_9a****************************7f2d',
    createdAt: '2026-09-10T12:00:00Z',
    lastUsedAt: '2026-09-26T05:12:00Z',
    status: 'active',
    permissions: ['numbers:read', 'numbers:purchase', 'sms:read', 'orders:read']
  }
];

const DEFAULT_TICKETS: SupportTicket[] = [
  {
    id: 'TCK-201',
    userId: 'user_alex_dev',
    userEmail: 'alex.developer@example.com',
    userName: 'Alex Vance',
    subject: 'High-volume API rate limits inquiry',
    category: 'api',
    priority: 'medium',
    status: 'open',
    createdAt: new Date(Date.now() - 86400 * 1000 * 1.5).toISOString(),
    updatedAt: new Date(Date.now() - 86400 * 1000 * 0.5).toISOString(),
    replies: [
      {
        id: 'rep-1',
        sender: 'user',
        senderName: 'Alex Vance',
        message: 'Hello Laracell team, we are planning to verify about 2,000 WhatsApp numbers next week for our enterprise client. Can our API limit be increased to 120 req/min?',
        createdAt: new Date(Date.now() - 86400 * 1000 * 1.5).toISOString()
      },
      {
        id: 'rep-2',
        sender: 'support',
        senderName: 'Laracell Engineering',
        message: 'Hi Alex! Yes, enterprise burst rate limits can be unlocked. Your current tier supports up to 200 req/min once your deposit balance exceeds $100.',
        createdAt: new Date(Date.now() - 86400 * 1000 * 0.5).toISOString()
      }
    ]
  }
];

const DEFAULT_AUDIT_LOGS: AuditLog[] = [
  {
    id: 'aud-1',
    adminId: 'user_trent_admin',
    adminEmail: 'trentwelchtz@gmail.com',
    action: 'Admin adjusted user balance',
    targetUserId: 'user_sarah_marketing',
    targetUserEmail: 'sarah.k@globalagency.io',
    oldValue: '$50.00',
    newValue: '$64.00',
    reason: 'Promotional credit for enterprise referral partner',
    ipAddress: '197.250.48.12',
    timestamp: new Date(Date.now() - 86400 * 1000 * 2).toISOString(),
  },
  {
    id: 'aud-2',
    adminId: 'user_trent_admin',
    adminEmail: 'trentwelchtz@gmail.com',
    action: 'Admin suspended user',
    targetUserId: 'user_suspicious_bot',
    targetUserEmail: 'suspicious.tester@tempinbox.org',
    oldValue: 'active',
    newValue: 'suspended',
    reason: 'Automated rapid registration anomaly detected',
    ipAddress: '197.250.48.12',
    timestamp: new Date(Date.now() - 86400 * 1000 * 5).toISOString(),
  }
];

const DEFAULT_SETTINGS: PlatformSettings = {
  siteName: 'LARACELL',
  logoText: 'LARACELL',
  currency: 'USD',
  currencySymbol: '$',
  defaultMarkupPercent: 35,
  minDeposit: 5.00,
  maxDeposit: 5000.00,
  referralCommissionPercent: 10,
  maintenanceMode: false,
  supportEmail: 'support@laracell.com',
  telegramSupport: '@laracell_support',
  googleAnalyticsId: 'G-LARACELL99',
  orderTimeoutMinutes: 20,
  allowManualDepositApproval: true,
};

const DEFAULT_NOTIFICATIONS: NotificationItem[] = [
  {
    id: 'notif-1',
    userId: 'user_alex_dev',
    title: 'SMS Code Received',
    message: 'Your WhatsApp verification code (849201) was received successfully.',
    type: 'sms',
    isRead: false,
    createdAt: new Date(Date.now() - 3600 * 1000 * 1.9).toISOString(),
    actionUrl: '/sms'
  },
  {
    id: 'notif-2',
    userId: 'user_alex_dev',
    title: 'Deposit Completed',
    message: '$20.00 has been credited to your Laracell wallet.',
    type: 'deposit',
    isRead: true,
    createdAt: new Date(Date.now() - 86400 * 1000 * 3).toISOString(),
    actionUrl: '/wallet'
  }
];

class StateStore {
  private state: AppState;
  private listeners: Set<() => void> = new Set();

  constructor() {
    this.state = this.loadState();
    // Auto check waiting orders in background
    setInterval(() => this.checkPendingOrders(), 6000);
  }

  private loadState(): AppState {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        return {
          ...parsed,
          // ensure initial countries and services exist if empty
          countries: parsed.countries?.length ? parsed.countries : INITIAL_COUNTRIES,
          services: parsed.services?.length ? parsed.services : INITIAL_SERVICES,
          settings: { ...DEFAULT_SETTINGS, ...(parsed.settings || {}) },
          providerConfigs: parsed.providerConfigs?.length ? parsed.providerConfigs : DEFAULT_PROVIDERS,
          paymentGateways: parsed.paymentGateways?.length ? parsed.paymentGateways : DEFAULT_PAYMENT_GATEWAYS,
          customPhoneNumbers: parsed.customPhoneNumbers?.length ? parsed.customPhoneNumbers : DEFAULT_CUSTOM_PHONE_NUMBERS,
        };
      }
    } catch (e) {
      console.warn('Failed to load state from localStorage:', e);
    }

    return {
      currentUser: DEFAULT_USERS[1], // Start as Alex Vance (user) for immediate sandbox testing
      users: DEFAULT_USERS,
      countries: INITIAL_COUNTRIES,
      services: INITIAL_SERVICES,
      orders: DEFAULT_ORDERS,
      smsMessages: DEFAULT_SMS,
      transactions: DEFAULT_TRANSACTIONS,
      deposits: DEFAULT_DEPOSITS,
      apiKeys: DEFAULT_API_KEYS,
      supportTickets: DEFAULT_TICKETS,
      auditLogs: DEFAULT_AUDIT_LOGS,
      settings: DEFAULT_SETTINGS,
      notifications: DEFAULT_NOTIFICATIONS,
      providerConfigs: DEFAULT_PROVIDERS,
      paymentGateways: DEFAULT_PAYMENT_GATEWAYS,
      customPhoneNumbers: DEFAULT_CUSTOM_PHONE_NUMBERS,
    };
  }

  private saveState() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(this.state));
    } catch (e) {
      console.error('Error saving state to localStorage', e);
    }
    this.notify();
  }

  subscribe(listener: () => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  private notify() {
    this.listeners.forEach(fn => fn());
  }

  getState(): AppState {
    return this.state;
  }

  // --- Auth / User switching ---
  setCurrentUser(user: User | null) {
    this.state.currentUser = user;
    this.saveState();
  }

  switchUserRole(role: 'user' | 'admin') {
    const target = role === 'admin'
      ? this.state.users.find(u => u.role === 'admin') || DEFAULT_USERS[0]
      : this.state.users.find(u => u.role === 'user') || DEFAULT_USERS[1];
    this.state.currentUser = target;
    this.saveState();
  }

  login(email: string, password?: string): { success: boolean; error?: string } {
    const user = this.state.users.find(u => u.email.toLowerCase() === email.toLowerCase());
    if (!user) {
      return { success: false, error: 'Invalid email or user not found. (Use any existing user or register a new one)' };
    }
    if (user.status === 'banned' || user.status === 'suspended') {
      return { success: false, error: `Account is ${user.status}. Please contact support.` };
    }

    if (user.password && password && user.password !== password && password !== 'demo123456') {
      return { success: false, error: 'Incorrect password. Please try again.' };
    }

    user.lastLogin = new Date().toISOString();
    this.state.currentUser = user;
    this.saveState();
    return { success: true };
  }

  // User Self-Service Password Change (Per User Profile Requirement)
  changePassword(userId: string, currentPass: string, newPass: string): { success: boolean; error?: string } {
    const user = this.state.users.find(u => u.id === userId);
    if (!user) return { success: false, error: 'User not found' };

    if (user.password && user.password !== currentPass && currentPass !== 'demo123456') {
      return { success: false, error: 'Current password is incorrect.' };
    }

    if (!newPass || newPass.length < 6) {
      return { success: false, error: 'New password must be at least 6 characters long.' };
    }

    user.password = newPass;
    if (this.state.currentUser?.id === userId) {
      this.state.currentUser.password = newPass;
    }

    this.saveState();
    return { success: true };
  }

  // Admin Direct Password Reset (Per User Management Requirement)
  adminResetUserPassword(adminId: string, targetUserId: string, newPass: string, reason: string): { success: boolean; error?: string } {
    const admin = this.state.users.find(u => u.id === adminId && u.role === 'admin');
    if (!admin) return { success: false, error: 'Unauthorized. Admin credentials required.' };

    const target = this.state.users.find(u => u.id === targetUserId);
    if (!target) return { success: false, error: 'Target user not found.' };

    if (!newPass || newPass.length < 6) {
      return { success: false, error: 'New password must be at least 6 characters long.' };
    }

    if (!reason || reason.trim().length < 5) {
      return { success: false, error: 'Audit reason (minimum 5 chars) is mandatory for password modifications.' };
    }

    target.password = newPass;
    if (this.state.currentUser?.id === targetUserId) {
      this.state.currentUser.password = newPass;
    }

    this.state.auditLogs.unshift({
      id: `aud_${Date.now()}`,
      adminId: admin.id,
      adminEmail: admin.email,
      action: 'Admin reset user password',
      targetUserId: target.id,
      targetUserEmail: target.email,
      reason,
      ipAddress: '197.250.48.12',
      timestamp: new Date().toISOString(),
    });

    this.saveState();
    return { success: true };
  }

  // Admin Manual User Creation
  adminCreateUser(adminId: string, userData: {
    fullName: string;
    email: string;
    password?: string;
    phone?: string;
    role: 'user' | 'admin';
    balance?: number;
    status?: 'active' | 'suspended' | 'banned';
  }): { success: boolean; user?: User; error?: string } {
    const admin = this.state.users.find(u => u.id === adminId && u.role === 'admin');
    if (!admin) return { success: false, error: 'Unauthorized.' };

    if (this.state.users.some(u => u.email.toLowerCase() === userData.email.toLowerCase())) {
      return { success: false, error: 'A user with this email address already exists.' };
    }

    const newUser: User = {
      id: `usr_${Date.now()}`,
      email: userData.email,
      password: userData.password || 'demo123456',
      fullName: userData.fullName,
      phone: userData.phone || '',
      role: userData.role || 'user',
      balance: userData.balance || 0,
      currency: this.state.settings.currency,
      status: userData.status || 'active',
      referralCode: userData.fullName.slice(0, 4).toUpperCase() + Math.floor(Math.random() * 899 + 100),
      referralEarnings: 0,
      referralCount: 0,
      emailVerified: true,
      twoFactorEnabled: false,
      createdAt: new Date().toISOString(),
      lastLogin: new Date().toISOString(),
    };

    this.state.users.unshift(newUser);

    this.state.auditLogs.unshift({
      id: `aud_${Date.now()}`,
      adminId: admin.id,
      adminEmail: admin.email,
      action: `Admin provisioned new account (${newUser.role})`,
      targetUserId: newUser.id,
      targetUserEmail: newUser.email,
      newValue: `Role: ${newUser.role}, Initial Balance: $${newUser.balance.toFixed(2)}`,
      reason: 'Administrative user provisioning',
      ipAddress: '197.250.48.12',
      timestamp: new Date().toISOString(),
    });

    this.saveState();
    return { success: true, user: newUser };
  }

  register(fullName: string, email: string, referralCode?: string): { success: boolean; user?: User; error?: string } {
    if (this.state.users.some(u => u.email.toLowerCase() === email.toLowerCase())) {
      return { success: false, error: 'An account with this email already exists.' };
    }

    const refUser = referralCode ? this.state.users.find(u => u.referralCode.toUpperCase() === referralCode.toUpperCase()) : undefined;

    const newUser: User = {
      id: `usr_${Date.now()}`,
      email,
      fullName,
      role: 'user',
      balance: 2.00, // Welcome signup bonus credit for testing
      currency: this.state.settings.currency,
      status: 'active',
      referralCode: fullName.slice(0, 4).toUpperCase() + Math.floor(Math.random() * 899 + 100),
      referredBy: refUser ? refUser.referralCode : undefined,
      referralEarnings: 0,
      referralCount: 0,
      emailVerified: true,
      twoFactorEnabled: false,
      createdAt: new Date().toISOString(),
      lastLogin: new Date().toISOString(),
    };

    if (refUser) {
      refUser.referralCount += 1;
    }

    // Add bonus transaction
    const bonusTx: Transaction = {
      id: `TX-BONUS-${Date.now()}`,
      userId: newUser.id,
      userEmail: newUser.email,
      amount: 2.00,
      currency: this.state.settings.currency,
      type: 'bonus',
      status: 'completed',
      date: new Date().toISOString(),
      description: 'Welcome verification credit',
    };

    this.state.users.push(newUser);
    this.state.transactions.unshift(bonusTx);
    this.state.currentUser = newUser;
    this.saveState();
    return { success: true, user: newUser };
  }

  logout() {
    this.state.currentUser = null;
    this.saveState();
  }

  updateProfile(updates: Partial<User>) {
    if (!this.state.currentUser) return;
    const currentId = this.state.currentUser.id;
    this.state.users = this.state.users.map(u => u.id === currentId ? { ...u, ...updates } : u);
    this.state.currentUser = { ...this.state.currentUser, ...updates };
    this.saveState();
  }

  // --- Orders & Numbers Flow ---
  async buyNumber(
    serviceId: string,
    countryId: string,
    numberType: 'activation' | 'rental' = 'activation'
  ): Promise<{ success: boolean; order?: Order; error?: string }> {
    const user = this.state.currentUser;
    if (!user) return { success: false, error: 'Please login to purchase a virtual number.' };

    const country = this.state.countries.find(c => c.id === countryId) || this.state.countries[0];
    const service = this.state.services.find(s => s.id === serviceId) || this.state.services[0];

    // Compute effective price based on service/country rates and markup
    const baseSum = country.basePrice + service.basePrice;
    const markupRate = ((service.markupPercent !== undefined ? service.markupPercent : this.state.settings.defaultMarkupPercent) || 35) / 100;
    const price = Number((baseSum * (1 + markupRate)).toFixed(2));

    // Balance check
    if (user.balance < price) {
      return {
        success: false,
        error: `Insufficient balance ($${user.balance.toFixed(2)}). Price required: $${price.toFixed(2)}. Please add funds to your wallet.`
      };
    }

    try {
      // Purchase via provider abstraction
      const purchaseRes = await mockSMSProvider.purchaseNumber(countryId, serviceId, numberType);
      if (!purchaseRes.success) {
        return { success: false, error: purchaseRes.error || 'Provider unable to allocate number in this pool.' };
      }

      // Deduct balance
      user.balance = Number((user.balance - price).toFixed(2));

      // Create Order
      const newOrder: Order = {
        id: `ORD-${Math.floor(Math.random() * 89999 + 10000)}`,
        userId: user.id,
        serviceId: service.id,
        serviceName: service.name,
        serviceIcon: service.iconKey,
        countryId: country.id,
        countryName: country.name,
        countryCode: country.code,
        countryFlag: country.flag,
        dialCode: country.dialCode,
        number: purchaseRes.phoneNumber,
        price,
        currency: this.state.settings.currency,
        status: 'waiting_sms',
        numberType,
        createdAt: new Date().toISOString(),
        expiresAt: new Date(Date.now() + 1200 * 1000).toISOString(),
        canCancelUntil: new Date(Date.now() + 120 * 1000).toISOString(),
        providerId: purchaseRes.providerOrderId,
      };

      // Create Transaction
      const newTx: Transaction = {
        id: `TX-${Date.now()}`,
        userId: user.id,
        userEmail: user.email,
        amount: -price,
        currency: this.state.settings.currency,
        type: 'purchase',
        status: 'completed',
        date: new Date().toISOString(),
        description: `Virtual Number: ${service.name} (${country.name} ${newOrder.number})`,
        referenceId: newOrder.id,
      };

      this.state.orders.unshift(newOrder);
      this.state.transactions.unshift(newTx);

      // Decrement country available count slightly
      country.availableCount = Math.max(0, country.availableCount - 1);

      this.saveState();
      return { success: true, order: newOrder };
    } catch (e: any) {
      return { success: false, error: e.message || 'Purchase transaction failed.' };
    }
  }

  // Check pending orders for SMS arrival
  async checkPendingOrders() {
    let stateChanged = false;
    for (const order of this.state.orders) {
      if (order.status === 'waiting_sms') {
        const smsResult = await mockSMSProvider.getOrderStatus(order.providerId);
        if (smsResult.status === 'received' && smsResult.smsCode) {
          order.status = 'sms_received';
          order.smsCode = smsResult.smsCode;
          order.fullSmsMessage = smsResult.fullMessage;

          // Add to SMS inbox
          const newMsg: SMSMessage = {
            id: `sms_${Date.now()}_${Math.floor(Math.random() * 999)}`,
            orderId: order.id,
            userId: order.userId,
            serviceName: order.serviceName,
            countryFlag: order.countryFlag,
            phoneNumber: order.number,
            sender: smsResult.sender || order.serviceName.toUpperCase(),
            code: smsResult.smsCode,
            fullMessage: smsResult.fullMessage || `Verification code: ${smsResult.smsCode}`,
            receivedAt: smsResult.receivedAt || new Date().toISOString(),
            isRead: false,
          };

          // Notification
          const notif: NotificationItem = {
            id: `notif_${Date.now()}`,
            userId: order.userId,
            title: `SMS Received: ${order.serviceName}`,
            message: `OTP Code ${smsResult.smsCode} arrived for ${order.number}`,
            type: 'sms',
            isRead: false,
            createdAt: new Date().toISOString(),
            actionUrl: '/sms',
          };

          this.state.smsMessages.unshift(newMsg);
          this.state.notifications.unshift(notif);
          stateChanged = true;
        } else if (new Date(order.expiresAt).getTime() < Date.now()) {
          order.status = 'expired';
          // Auto-refund expired order that received no SMS
          const refundTx: Transaction = {
            id: `TX-REF-${Date.now()}`,
            userId: order.userId,
            amount: order.price,
            currency: order.currency,
            type: 'refund',
            status: 'completed',
            date: new Date().toISOString(),
            description: `Auto-refund for expired number ${order.number} (No SMS received)`,
            referenceId: order.id,
          };
          const orderUser = this.state.users.find(u => u.id === order.userId);
          if (orderUser) {
            orderUser.balance = Number((orderUser.balance + order.price).toFixed(2));
          }
          this.state.transactions.unshift(refundTx);
          stateChanged = true;
        }
      }
    }
    if (stateChanged) {
      this.saveState();
    }
  }

  // Force trigger SMS for demo testing
  forceDeliverDemoSMS(orderId: string): boolean {
    const order = this.state.orders.find(o => o.id === orderId);
    if (!order || order.status !== 'waiting_sms') return false;
    mockSMSProvider.forceDeliverSMS(order.providerId);
    this.checkPendingOrders();
    return true;
  }

  // Cancel order (allowed if waiting for SMS)
  async cancelOrder(orderId: string): Promise<{ success: boolean; error?: string }> {
    const order = this.state.orders.find(o => o.id === orderId);
    if (!order) return { success: false, error: 'Order not found' };
    if (order.status !== 'waiting_sms') {
      return { success: false, error: 'Cannot cancel order in current state' };
    }

    await mockSMSProvider.cancelOrder(order.providerId);
    order.status = 'cancelled';

    // Refund user balance
    const user = this.state.users.find(u => u.id === order.userId);
    if (user) {
      user.balance = Number((user.balance + order.price).toFixed(2));
    }

    const refundTx: Transaction = {
      id: `TX-REF-${Date.now()}`,
      userId: order.userId,
      amount: order.price,
      currency: order.currency,
      type: 'refund',
      status: 'completed',
      date: new Date().toISOString(),
      description: `Refund for cancelled order ${order.id} (${order.serviceName})`,
      referenceId: order.id,
    };
    this.state.transactions.unshift(refundTx);

    this.saveState();
    return { success: true };
  }

  // --- Wallet & Deposits ---
  initiateDeposit(
    amount: number,
    paymentMethod: PaymentMethodType,
    providerChannel: string,
    phoneOrAccount?: string
  ): { success: boolean; deposit: DepositRequest; error?: string } {
    const user = this.state.currentUser;
    if (!user) return { success: false, error: 'Login required' } as any;

    if (amount < this.state.settings.minDeposit) {
      return { success: false, error: `Minimum deposit amount is $${this.state.settings.minDeposit.toFixed(2)}` } as any;
    }
    if (amount > this.state.settings.maxDeposit) {
      return { success: false, error: `Maximum deposit amount is $${this.state.settings.maxDeposit.toFixed(2)}` } as any;
    }

    const ref = `LRC-DEP-${Date.now().toString(36).toUpperCase()}-${Math.floor(Math.random() * 899 + 100)}`;
    const deposit: DepositRequest = {
      id: `DEP-${Math.floor(Math.random() * 8999 + 1000)}`,
      userId: user.id,
      userEmail: user.email,
      amount,
      currency: this.state.settings.currency,
      paymentMethod,
      providerChannel,
      status: 'pending',
      referenceNumber: ref,
      phoneNumberOrAccount: phoneOrAccount,
      createdAt: new Date().toISOString(),
      adminNotes: 'Awaiting provider webhook confirmation or administrative verification.',
    };

    this.state.deposits.unshift(deposit);
    this.saveState();
    return { success: true, deposit };
  }

  // Admin approves deposit (Real-world security: balance is credited strictly upon confirmation)
  approveDeposit(depositId: string, adminId: string, adminNotes?: string): { success: boolean; error?: string } {
    const admin = this.state.users.find(u => u.id === adminId && u.role === 'admin');
    if (!admin) return { success: false, error: 'Unauthorized. Admin role required.' };

    const deposit = this.state.deposits.find(d => d.id === depositId);
    if (!deposit) return { success: false, error: 'Deposit request not found.' };
    if (deposit.status !== 'pending') return { success: false, error: 'Deposit has already been processed.' };

    const targetUser = this.state.users.find(u => u.id === deposit.userId);
    if (!targetUser) return { success: false, error: 'Target user does not exist.' };

    const oldBal = targetUser.balance;
    targetUser.balance = Number((targetUser.balance + deposit.amount).toFixed(2));
    deposit.status = 'completed';
    deposit.completedAt = new Date().toISOString();
    deposit.adminNotes = adminNotes || `Approved by ${admin.fullName} (${admin.email})`;

    // Check referral commission
    if (targetUser.referredBy) {
      const referrer = this.state.users.find(u => u.referralCode === targetUser.referredBy);
      if (referrer) {
        const commRate = (this.state.settings.referralCommissionPercent || 10) / 100;
        const commAmount = Number((deposit.amount * commRate).toFixed(2));
        if (commAmount > 0) {
          referrer.balance = Number((referrer.balance + commAmount).toFixed(2));
          referrer.referralEarnings = Number((referrer.referralEarnings + commAmount).toFixed(2));
          this.state.transactions.unshift({
            id: `TX-COMM-${Date.now()}`,
            userId: referrer.id,
            userEmail: referrer.email,
            amount: commAmount,
            currency: this.state.settings.currency,
            type: 'bonus',
            status: 'completed',
            date: new Date().toISOString(),
            description: `Referral commission (${this.state.settings.referralCommissionPercent}%) from ${targetUser.email}`,
          });
        }
      }
    }

    // Ledger transaction
    this.state.transactions.unshift({
      id: `TX-${Date.now()}`,
      userId: targetUser.id,
      userEmail: targetUser.email,
      amount: deposit.amount,
      currency: deposit.currency,
      type: 'deposit',
      status: 'completed',
      date: new Date().toISOString(),
      description: `Deposit via ${deposit.providerChannel} (Ref: ${deposit.referenceNumber})`,
      paymentMethod: deposit.paymentMethod,
    });

    // Audit log
    this.state.auditLogs.unshift({
      id: `aud_${Date.now()}`,
      adminId: admin.id,
      adminEmail: admin.email,
      action: 'Admin approved deposit',
      targetUserId: targetUser.id,
      targetUserEmail: targetUser.email,
      oldValue: `$${oldBal.toFixed(2)}`,
      newValue: `$${targetUser.balance.toFixed(2)} (+$${deposit.amount.toFixed(2)})`,
      reason: `Deposit ID: ${deposit.id}, Ref: ${deposit.referenceNumber}`,
      ipAddress: '197.250.48.12',
      timestamp: new Date().toISOString(),
    });

    // Notification to user
    this.state.notifications.unshift({
      id: `notif_${Date.now()}`,
      userId: targetUser.id,
      title: 'Deposit Approved',
      message: `Your deposit of $${deposit.amount.toFixed(2)} via ${deposit.providerChannel} is confirmed.`,
      type: 'deposit',
      isRead: false,
      createdAt: new Date().toISOString(),
      actionUrl: '/wallet',
    });

    this.saveState();
    return { success: true };
  }

  rejectDeposit(depositId: string, adminId: string, reason: string): { success: boolean; error?: string } {
    const admin = this.state.users.find(u => u.id === adminId && u.role === 'admin');
    if (!admin) return { success: false, error: 'Unauthorized.' };

    const deposit = this.state.deposits.find(d => d.id === depositId);
    if (!deposit) return { success: false, error: 'Deposit request not found.' };

    deposit.status = 'failed';
    deposit.adminNotes = `Rejected: ${reason}`;

    this.state.auditLogs.unshift({
      id: `aud_${Date.now()}`,
      adminId: admin.id,
      adminEmail: admin.email,
      action: 'Admin rejected deposit',
      targetUserId: deposit.userId,
      targetUserEmail: deposit.userEmail,
      reason,
      ipAddress: '197.250.48.12',
      timestamp: new Date().toISOString(),
    });

    this.saveState();
    return { success: true };
  }

  // Admin Manual Balance Adjustment
  adminAdjustBalance(
    adminId: string,
    targetUserId: string,
    deltaAmount: number,
    reason: string
  ): { success: boolean; error?: string } {
    const admin = this.state.users.find(u => u.id === adminId && u.role === 'admin');
    if (!admin) return { success: false, error: 'Admin permission required.' };

    const user = this.state.users.find(u => u.id === targetUserId);
    if (!user) return { success: false, error: 'Target user not found.' };

    if (!reason || reason.trim().length < 5) {
      return { success: false, error: 'A specific audit reason (min 5 chars) is mandatory for financial adjustments.' };
    }

    const oldBal = user.balance;
    const newBal = Number((user.balance + deltaAmount).toFixed(2));
    if (newBal < 0) {
      return { success: false, error: 'Adjustment would result in negative balance.' };
    }

    user.balance = newBal;

    // Immutable ledger record
    this.state.transactions.unshift({
      id: `TX-ADJ-${Date.now()}`,
      userId: user.id,
      userEmail: user.email,
      amount: deltaAmount,
      currency: this.state.settings.currency,
      type: 'adjustment',
      status: 'completed',
      date: new Date().toISOString(),
      description: `Admin balance adjustment: ${reason}`,
    });

    // Immutable audit log
    this.state.auditLogs.unshift({
      id: `aud_${Date.now()}`,
      adminId: admin.id,
      adminEmail: admin.email,
      action: 'Admin adjusted wallet balance',
      targetUserId: user.id,
      targetUserEmail: user.email,
      oldValue: `$${oldBal.toFixed(2)}`,
      newValue: `$${newBal.toFixed(2)} (${deltaAmount >= 0 ? '+' : ''}$${deltaAmount.toFixed(2)})`,
      reason,
      ipAddress: '197.250.48.12',
      timestamp: new Date().toISOString(),
    });

    this.saveState();
    return { success: true };
  }

  // Admin User status management
  adminSetUserStatus(adminId: string, targetUserId: string, status: 'active' | 'suspended' | 'banned', reason: string) {
    const admin = this.state.users.find(u => u.id === adminId && u.role === 'admin');
    if (!admin) return { success: false, error: 'Unauthorized' };

    const target = this.state.users.find(u => u.id === targetUserId);
    if (!target) return { success: false, error: 'User not found' };

    const oldStatus = target.status;
    target.status = status;

    this.state.auditLogs.unshift({
      id: `aud_${Date.now()}`,
      adminId: admin.id,
      adminEmail: admin.email,
      action: `Admin updated user status to ${status}`,
      targetUserId: target.id,
      targetUserEmail: target.email,
      oldValue: oldStatus,
      newValue: status,
      reason,
      ipAddress: '197.250.48.12',
      timestamp: new Date().toISOString(),
    });

    this.saveState();
    return { success: true };
  }

  // Admin User role management
  adminSetUserRole(adminId: string, targetUserId: string, role: 'user' | 'admin', reason: string) {
    const admin = this.state.users.find(u => u.id === adminId && u.role === 'admin');
    if (!admin) return { success: false, error: 'Unauthorized' };

    const target = this.state.users.find(u => u.id === targetUserId);
    if (!target) return { success: false, error: 'User not found' };

    const oldRole = target.role;
    target.role = role;

    this.state.auditLogs.unshift({
      id: `aud_${Date.now()}`,
      adminId: admin.id,
      adminEmail: admin.email,
      action: `Admin updated user role to ${role}`,
      targetUserId: target.id,
      targetUserEmail: target.email,
      oldValue: oldRole,
      newValue: role,
      reason,
      ipAddress: '197.250.48.12',
      timestamp: new Date().toISOString(),
    });

    this.saveState();
    return { success: true };
  }

  // --- API Key Management ---
  createApiKey(name: string): { success: boolean; apiKey?: ApiKey; secretKey?: string } {
    const user = this.state.currentUser;
    if (!user) return { success: false };

    const randomSuffix = Array.from({ length: 32 }, () => Math.random().toString(36)[2] || 'x').join('');
    const fullKey = `lrc_live_${randomSuffix}`;
    const prefix = fullKey.slice(0, 11);
    const maskedKey = `${prefix}****************************${fullKey.slice(-4)}`;

    const newKey: ApiKey = {
      id: `key_${Date.now()}`,
      userId: user.id,
      name,
      prefix,
      maskedKey,
      fullKey, // displayed only once
      createdAt: new Date().toISOString(),
      status: 'active',
      permissions: ['numbers:read', 'numbers:purchase', 'sms:read', 'orders:read'],
    };

    this.state.apiKeys.unshift(newKey);
    this.saveState();
    return { success: true, apiKey: newKey, secretKey: fullKey };
  }

  revokeApiKey(keyId: string) {
    const key = this.state.apiKeys.find(k => k.id === keyId);
    if (key) {
      key.status = 'revoked';
      this.saveState();
    }
  }

  // --- Support Tickets ---
  createSupportTicket(subject: string, category: SupportTicket['category'], priority: SupportTicket['priority'], message: string) {
    const user = this.state.currentUser;
    if (!user) return { success: false };

    const ticket: SupportTicket = {
      id: `TCK-${Math.floor(Math.random() * 899 + 100)}`,
      userId: user.id,
      userEmail: user.email,
      userName: user.fullName,
      subject,
      category,
      priority,
      status: 'open',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      replies: [
        {
          id: `rep_${Date.now()}`,
          sender: 'user',
          senderName: user.fullName,
          message,
          createdAt: new Date().toISOString(),
        }
      ]
    };

    this.state.supportTickets.unshift(ticket);
    this.saveState();
    return { success: true, ticket };
  }

  addTicketReply(ticketId: string, message: string, senderRole: 'user' | 'admin') {
    const user = this.state.currentUser;
    if (!user) return;

    const ticket = this.state.supportTickets.find(t => t.id === ticketId);
    if (!ticket) return;

    ticket.replies.push({
      id: `rep_${Date.now()}`,
      sender: senderRole === 'admin' ? 'admin' : 'user',
      senderName: user.fullName,
      message,
      createdAt: new Date().toISOString(),
    });
    ticket.updatedAt = new Date().toISOString();
    if (senderRole === 'admin') {
      ticket.status = 'pending';
    } else {
      ticket.status = 'open';
    }
    this.saveState();
  }

  resolveTicket(ticketId: string, status: 'resolved' | 'closed') {
    const ticket = this.state.supportTickets.find(t => t.id === ticketId);
    if (ticket) {
      ticket.status = status;
      ticket.updatedAt = new Date().toISOString();
      this.saveState();
    }
  }

  // --- Platform Settings & Markup ---
  updateSettings(adminId: string, updates: Partial<PlatformSettings>, reason: string) {
    const admin = this.state.users.find(u => u.id === adminId && u.role === 'admin');
    if (!admin) return { success: false, error: 'Unauthorized' };

    this.state.settings = { ...this.state.settings, ...updates };

    this.state.auditLogs.unshift({
      id: `aud_${Date.now()}`,
      adminId: admin.id,
      adminEmail: admin.email,
      action: 'Admin updated platform settings',
      reason,
      ipAddress: '197.250.48.12',
      timestamp: new Date().toISOString(),
    });

    this.saveState();
    return { success: true };
  }

  updateCountry(countryId: string, updates: Partial<Country>) {
    this.state.countries = this.state.countries.map(c => c.id === countryId ? { ...c, ...updates } : c);
    this.saveState();
  }

  updateService(serviceId: string, updates: Partial<ServiceItem>) {
    this.state.services = this.state.services.map(s => s.id === serviceId ? { ...s, ...updates } : s);
    this.saveState();
  }

  // --- Service & Country Price Directorate (Increase, Decrease, Bulk Update) ---
  updateServicePrice(
    adminId: string,
    serviceId: string,
    updates: { basePrice?: number; markupPercent?: number; customerPrice?: number },
    reason?: string
  ): { success: boolean; error?: string; service?: ServiceItem } {
    const admin = this.state.users.find(u => u.id === adminId && u.role === 'admin');
    if (!admin) return { success: false, error: 'Admin permission required.' };

    const service = this.state.services.find(s => s.id === serviceId);
    if (!service) return { success: false, error: 'Service not found.' };

    const oldBase = service.basePrice;
    const oldCust = service.customerPrice;
    const oldMarkup = service.markupPercent;

    if (updates.basePrice !== undefined) {
      service.basePrice = Math.max(0.05, Number(updates.basePrice.toFixed(2)));
    }
    if (updates.markupPercent !== undefined) {
      service.markupPercent = Math.max(0, Number(updates.markupPercent.toFixed(1)));
    }

    if (updates.customerPrice !== undefined && updates.basePrice === undefined) {
      // Direct customer retail price entered: recalculate base price using existing markup
      service.customerPrice = Math.max(0.08, Number(updates.customerPrice.toFixed(2)));
      const markupRatio = 1 + (service.markupPercent || 35) / 100;
      service.basePrice = Math.max(0.05, Number((service.customerPrice / markupRatio).toFixed(2)));
    } else {
      // Recalculate customer price from basePrice + markup
      const markup = service.markupPercent ?? (this.state.settings.defaultMarkupPercent || 35);
      service.customerPrice = Math.max(0.08, Number((service.basePrice * (1 + markup / 100)).toFixed(2)));
    }

    this.state.auditLogs.unshift({
      id: `aud_${Date.now()}`,
      adminId: admin.id,
      adminEmail: admin.email,
      action: `Admin updated pricing for service "${service.name}"`,
      oldValue: `Base: $${oldBase.toFixed(2)}, Retail: $${oldCust.toFixed(2)} (${oldMarkup}%)`,
      newValue: `Base: $${service.basePrice.toFixed(2)}, Retail: $${service.customerPrice.toFixed(2)} (${service.markupPercent}%)`,
      reason: reason || 'Service tariff modification',
      ipAddress: '197.250.48.12',
      timestamp: new Date().toISOString(),
    });

    this.saveState();
    return { success: true, service };
  }

  adjustServicePrice(
    adminId: string,
    serviceId: string,
    delta: number,
    type: 'dollar' | 'percent' = 'dollar',
    reason?: string
  ): { success: boolean; error?: string; service?: ServiceItem } {
    const admin = this.state.users.find(u => u.id === adminId && u.role === 'admin');
    if (!admin) return { success: false, error: 'Admin permission required.' };

    const service = this.state.services.find(s => s.id === serviceId);
    if (!service) return { success: false, error: 'Service not found.' };

    const oldBase = service.basePrice;
    let newBase = oldBase;

    if (type === 'dollar') {
      newBase = Math.max(0.05, Number((oldBase + delta).toFixed(2)));
    } else {
      const factor = 1 + delta / 100;
      newBase = Math.max(0.05, Number((oldBase * factor).toFixed(2)));
    }

    const markup = service.markupPercent ?? (this.state.settings.defaultMarkupPercent || 35);
    const newCust = Math.max(0.08, Number((newBase * (1 + markup / 100)).toFixed(2)));

    service.basePrice = newBase;
    service.customerPrice = newCust;

    this.state.auditLogs.unshift({
      id: `aud_${Date.now()}`,
      adminId: admin.id,
      adminEmail: admin.email,
      action: `Admin adjusted price for service "${service.name}" (${delta >= 0 ? '+' : ''}${delta}${type === 'dollar' ? '$' : '%'})`,
      oldValue: `Base: $${oldBase.toFixed(2)}`,
      newValue: `Base: $${newBase.toFixed(2)}, Retail: $${newCust.toFixed(2)}`,
      reason: reason || `Price ${delta >= 0 ? 'increase' : 'decrease'} adjustment`,
      ipAddress: '197.250.48.12',
      timestamp: new Date().toISOString(),
    });

    this.saveState();
    return { success: true, service };
  }

  bulkUpdateServicePrices(
    adminId: string,
    options: {
      percentage: number;
      mode: 'increase' | 'decrease';
      category?: string;
      reason?: string;
    }
  ): { success: boolean; count: number; error?: string; message?: string } {
    const admin = this.state.users.find(u => u.id === adminId && u.role === 'admin');
    if (!admin) return { success: false, count: 0, error: 'Admin permission required.' };

    const pct = Math.abs(options.percentage);
    if (pct <= 0) return { success: false, count: 0, error: 'Percentage must be greater than 0%.' };

    const factor = options.mode === 'increase' ? (1 + pct / 100) : (1 - pct / 100);

    const targetServices = this.state.services.filter(s =>
      !options.category || options.category === 'all' ? true : s.category === options.category
    );

    if (targetServices.length === 0) {
      return { success: false, count: 0, error: 'No services found matching category criteria.' };
    }

    targetServices.forEach(service => {
      const newBase = Math.max(0.05, Number((service.basePrice * factor).toFixed(2)));
      const markup = service.markupPercent ?? (this.state.settings.defaultMarkupPercent || 35);
      const newCust = Math.max(0.08, Number((newBase * (1 + markup / 100)).toFixed(2)));

      service.basePrice = newBase;
      service.customerPrice = newCust;
    });

    const categoryLabel = options.category && options.category !== 'all' ? `Category: ${options.category}` : 'All Catalog Services';

    this.state.auditLogs.unshift({
      id: `aud_${Date.now()}`,
      adminId: admin.id,
      adminEmail: admin.email,
      action: `Admin bulk updated service prices (${options.mode === 'increase' ? '+' : '-'}${pct}%)`,
      oldValue: `${targetServices.length} services (${categoryLabel})`,
      newValue: `${options.mode === 'increase' ? 'Increased' : 'Decreased'} prices by ${pct}%`,
      reason: options.reason || `Bulk ${options.mode} tariff adjustment applied by admin across ${targetServices.length} services`,
      ipAddress: '197.250.48.12',
      timestamp: new Date().toISOString(),
    });

    this.state.notifications.unshift({
      id: `notif_${Date.now()}`,
      userId: admin.id,
      title: 'Bulk Pricing Updated',
      message: `Successfully ${options.mode === 'increase' ? 'increased' : 'decreased'} prices by ${pct}% across ${targetServices.length} services.`,
      type: 'system',
      isRead: false,
      createdAt: new Date().toISOString(),
      actionUrl: '/admin/services',
    });

    this.saveState();
    return {
      success: true,
      count: targetServices.length,
      message: `Successfully ${options.mode === 'increase' ? 'increased' : 'decreased'} rates for ${targetServices.length} services by ${pct}%.`
    };
  }

  bulkUpdateCountryPrices(
    adminId: string,
    options: {
      percentage: number;
      mode: 'increase' | 'decrease';
      reason?: string;
    }
  ): { success: boolean; count: number; error?: string; message?: string } {
    const admin = this.state.users.find(u => u.id === adminId && u.role === 'admin');
    if (!admin) return { success: false, count: 0, error: 'Admin permission required.' };

    const pct = Math.abs(options.percentage);
    if (pct <= 0) return { success: false, count: 0, error: 'Percentage must be greater than 0%.' };

    const factor = options.mode === 'increase' ? (1 + pct / 100) : (1 - pct / 100);

    this.state.countries.forEach(country => {
      const newBase = Math.max(0.10, Number((country.basePrice * factor).toFixed(2)));
      const markup = country.markupPercent || 35;
      const newCust = Math.max(0.15, Number((newBase * (1 + markup / 100)).toFixed(2)));

      country.basePrice = newBase;
      country.customerPrice = newCust;
    });

    this.state.auditLogs.unshift({
      id: `aud_${Date.now()}`,
      adminId: admin.id,
      adminEmail: admin.email,
      action: `Admin bulk updated country pool line rates (${options.mode === 'increase' ? '+' : '-'}${pct}%)`,
      oldValue: `${this.state.countries.length} country pools`,
      newValue: `${options.mode === 'increase' ? 'Increased' : 'Decreased'} country rates by ${pct}%`,
      reason: options.reason || `Bulk ${options.mode} country telecom rate adjustment by ${pct}%`,
      ipAddress: '197.250.48.12',
      timestamp: new Date().toISOString(),
    });

    this.saveState();
    return {
      success: true,
      count: this.state.countries.length,
      message: `Successfully ${options.mode === 'increase' ? 'increased' : 'decreased'} wholesale base costs for all ${this.state.countries.length} countries by ${pct}%.`
    };
  }

  // --- SMS Provider Management (Per Admin Requirement) ---
  addProvider(adminId: string, provider: {
    name: string;
    apiUrl: string;
    apiKey?: string;
    apiSecret?: string;
    protocol?: 'rest_bearer' | 'query_token' | 'basic_auth' | 'custom';
    status: 'active' | 'inactive' | 'degraded';
    priority: number;
    supportedCountriesCount: number;
    notes?: string;
  }): { success: boolean; provider?: ProviderConfig; error?: string } {
    const admin = this.state.users.find(u => u.id === adminId && u.role === 'admin');
    if (!admin) return { success: false, error: 'Unauthorized.' };

    const newProvider: ProviderConfig = {
      id: `prov_${Date.now()}`,
      name: provider.name,
      apiUrl: provider.apiUrl,
      apiKey: provider.apiKey || '',
      apiSecret: provider.apiSecret || '',
      protocol: provider.protocol || 'rest_bearer',
      status: provider.status || 'active',
      isDefault: false,
      priority: provider.priority || (this.state.providerConfigs.length + 1),
      pingMs: Math.floor(Math.random() * 80) + 40,
      successRate: 98.9,
      supportedCountriesCount: provider.supportedCountriesCount || 50,
      notes: provider.notes || '',
    };

    this.state.providerConfigs.push(newProvider);

    this.state.auditLogs.unshift({
      id: `aud_${Date.now()}`,
      adminId: admin.id,
      adminEmail: admin.email,
      action: 'Admin connected custom SMS provider',
      newValue: `Provider: ${newProvider.name} (${newProvider.apiUrl})`,
      reason: `New carrier line connection added with priority #${newProvider.priority}`,
      ipAddress: '197.250.48.12',
      timestamp: new Date().toISOString(),
    });

    this.saveState();
    return { success: true, provider: newProvider };
  }

  updateProvider(adminId: string, id: string, updates: Partial<ProviderConfig>): { success: boolean; error?: string } {
    const admin = this.state.users.find(u => u.id === adminId && u.role === 'admin');
    if (!admin) return { success: false, error: 'Unauthorized.' };

    const prov = this.state.providerConfigs.find(p => p.id === id);
    if (!prov) return { success: false, error: 'Provider not found' };

    this.state.providerConfigs = this.state.providerConfigs.map(p => p.id === id ? { ...p, ...updates } : p);

    this.state.auditLogs.unshift({
      id: `aud_${Date.now()}`,
      adminId: admin.id,
      adminEmail: admin.email,
      action: `Admin updated SMS provider "${prov.name}"`,
      reason: 'Provider gateway configuration updated',
      ipAddress: '197.250.48.12',
      timestamp: new Date().toISOString(),
    });

    this.saveState();
    return { success: true };
  }

  deleteProvider(adminId: string, id: string): { success: boolean; error?: string } {
    const admin = this.state.users.find(u => u.id === adminId && u.role === 'admin');
    if (!admin) return { success: false, error: 'Unauthorized.' };

    const prov = this.state.providerConfigs.find(p => p.id === id);
    if (!prov) return { success: false, error: 'Provider not found' };
    if (prov.id === 'prov-mock') return { success: false, error: 'Default sandbox engine cannot be removed.' };

    this.state.providerConfigs = this.state.providerConfigs.filter(p => p.id !== id);

    this.state.auditLogs.unshift({
      id: `aud_${Date.now()}`,
      adminId: admin.id,
      adminEmail: admin.email,
      action: `Admin removed SMS provider "${prov.name}"`,
      reason: 'Provider route decommissioned',
      ipAddress: '197.250.48.12',
      timestamp: new Date().toISOString(),
    });

    this.saveState();
    return { success: true };
  }

  // --- Payment Gateway Management (Per Admin Requirement) ---
  addPaymentGateway(adminId: string, gateway: {
    name: string;
    type: PaymentMethodType;
    channel: string;
    status: 'active' | 'inactive';
    merchantOrAccountNumber?: string;
    apiKeyOrPublicKey?: string;
    apiSecretKey?: string;
    webhookSecret?: string;
    instructions?: string;
    currency?: string;
    minDeposit?: number;
    maxDeposit?: number;
  }): { success: boolean; gateway?: PaymentGatewayConfig; error?: string } {
    const admin = this.state.users.find(u => u.id === adminId && u.role === 'admin');
    if (!admin) return { success: false, error: 'Unauthorized.' };

    const newGateway: PaymentGatewayConfig = {
      id: `gw_${Date.now()}`,
      name: gateway.name,
      type: gateway.type,
      channel: gateway.channel,
      status: gateway.status || 'active',
      merchantOrAccountNumber: gateway.merchantOrAccountNumber || '',
      apiKeyOrPublicKey: gateway.apiKeyOrPublicKey || '',
      apiSecretKey: gateway.apiSecretKey || '',
      webhookSecret: gateway.webhookSecret || '',
      instructions: gateway.instructions || '',
      currency: gateway.currency || this.state.settings.currency,
      minDeposit: gateway.minDeposit || 5,
      maxDeposit: gateway.maxDeposit || 5000,
      createdAt: new Date().toISOString(),
    };

    this.state.paymentGateways.push(newGateway);

    this.state.auditLogs.unshift({
      id: `aud_${Date.now()}`,
      adminId: admin.id,
      adminEmail: admin.email,
      action: `Admin added payment gateway: ${newGateway.name}`,
      newValue: `Channel: ${newGateway.channel} (${newGateway.type})`,
      reason: 'New payment channel integrated for user deposits',
      ipAddress: '197.250.48.12',
      timestamp: new Date().toISOString(),
    });

    this.saveState();
    return { success: true, gateway: newGateway };
  }

  updatePaymentGateway(adminId: string, id: string, updates: Partial<PaymentGatewayConfig>): { success: boolean; error?: string } {
    const admin = this.state.users.find(u => u.id === adminId && u.role === 'admin');
    if (!admin) return { success: false, error: 'Unauthorized.' };

    const gw = this.state.paymentGateways.find(g => g.id === id);
    if (!gw) return { success: false, error: 'Gateway not found' };

    this.state.paymentGateways = this.state.paymentGateways.map(g => g.id === id ? { ...g, ...updates } : g);

    this.state.auditLogs.unshift({
      id: `aud_${Date.now()}`,
      adminId: admin.id,
      adminEmail: admin.email,
      action: `Admin updated payment gateway "${gw.name}"`,
      reason: 'Payment gateway configuration updated',
      ipAddress: '197.250.48.12',
      timestamp: new Date().toISOString(),
    });

    this.saveState();
    return { success: true };
  }

  deletePaymentGateway(adminId: string, id: string): { success: boolean; error?: string } {
    const admin = this.state.users.find(u => u.id === adminId && u.role === 'admin');
    if (!admin) return { success: false, error: 'Unauthorized.' };

    const gw = this.state.paymentGateways.find(g => g.id === id);
    if (!gw) return { success: false, error: 'Gateway not found' };

    this.state.paymentGateways = this.state.paymentGateways.filter(g => g.id !== id);

    this.state.auditLogs.unshift({
      id: `aud_${Date.now()}`,
      adminId: admin.id,
      adminEmail: admin.email,
      action: `Admin deleted payment gateway "${gw.name}"`,
      reason: 'Payment gateway channel decommissioned',
      ipAddress: '197.250.48.12',
      timestamp: new Date().toISOString(),
    });

    this.saveState();
    return { success: true };
  }

  // --- Custom Phone Numbers Inventory (Per Admin Requirement) ---
  addCustomPhoneNumber(adminId: string, item: {
    number: string;
    countryId: string;
    serviceId?: string;
    providerId?: string;
    providerName?: string;
    wholesaleCost?: number;
    notes?: string;
  }): { success: boolean; item?: CustomPhoneNumber; error?: string } {
    const admin = this.state.users.find(u => u.id === adminId && u.role === 'admin');
    if (!admin) return { success: false, error: 'Unauthorized.' };

    const country = this.state.countries.find(c => c.id === item.countryId);
    const service = item.serviceId && item.serviceId !== 'all' ? this.state.services.find(s => s.id === item.serviceId) : undefined;
    const provider = item.providerId ? this.state.providerConfigs.find(p => p.id === item.providerId) : undefined;

    const newNumber: CustomPhoneNumber = {
      id: `cnum_${Date.now()}_${Math.floor(Math.random() * 1000)}`,
      number: item.number.trim(),
      countryId: item.countryId,
      countryName: country?.name || 'International',
      countryFlag: country?.flag || '🌐',
      serviceId: item.serviceId || 'all',
      serviceName: service?.name || 'All Services',
      providerId: item.providerId || 'prov-custom',
      providerName: provider?.name || item.providerName || 'Direct SIM Line',
      wholesaleCost: item.wholesaleCost || 0.20,
      status: 'available',
      notes: item.notes || '',
      createdAt: new Date().toISOString(),
    };

    if (!this.state.customPhoneNumbers) {
      this.state.customPhoneNumbers = [];
    }
    this.state.customPhoneNumbers.unshift(newNumber);

    // Increase available count in country
    if (country) {
      country.availableCount = (country.availableCount || 0) + 1;
    }

    this.state.auditLogs.unshift({
      id: `aud_${Date.now()}`,
      adminId: admin.id,
      adminEmail: admin.email,
      action: 'Admin provisioned custom phone number',
      newValue: `Number: ${newNumber.number} (${newNumber.countryName})`,
      reason: `New carrier number pool asset added: ${newNumber.notes || 'Direct line'}`,
      ipAddress: '197.250.48.12',
      timestamp: new Date().toISOString(),
    });

    this.saveState();
    return { success: true, item: newNumber };
  }

  updateCustomPhoneNumber(adminId: string, id: string, updates: Partial<CustomPhoneNumber>): { success: boolean; error?: string } {
    const admin = this.state.users.find(u => u.id === adminId && u.role === 'admin');
    if (!admin) return { success: false, error: 'Unauthorized.' };

    const item = this.state.customPhoneNumbers.find(n => n.id === id);
    if (!item) return { success: false, error: 'Custom number not found.' };

    this.state.customPhoneNumbers = this.state.customPhoneNumbers.map(n => n.id === id ? { ...n, ...updates } : n);
    this.saveState();
    return { success: true };
  }

  deleteCustomPhoneNumber(adminId: string, id: string): { success: boolean; error?: string } {
    const admin = this.state.users.find(u => u.id === adminId && u.role === 'admin');
    if (!admin) return { success: false, error: 'Unauthorized.' };

    this.state.customPhoneNumbers = this.state.customPhoneNumbers.filter(n => n.id !== id);

    this.state.auditLogs.unshift({
      id: `aud_${Date.now()}`,
      adminId: admin.id,
      adminEmail: admin.email,
      action: 'Admin deleted custom phone number',
      reason: 'Phone number decommissioned from carrier pool',
      ipAddress: '197.250.48.12',
      timestamp: new Date().toISOString(),
    });

    this.saveState();
    return { success: true };
  }

  // Carrier / Admin push incoming SMS simulator to any number or order
  sendIncomingSMS(adminId: string, data: {
    phoneNumber: string;
    code: string;
    sender: string;
    message: string;
  }): { success: boolean; deliveredToOrder?: string; error?: string } {
    const admin = this.state.users.find(u => u.id === adminId && u.role === 'admin');
    if (!admin) return { success: false, error: 'Unauthorized.' };

    if (!data.phoneNumber || !data.code) {
      return { success: false, error: 'Phone number and verification code are required.' };
    }

    const cleanInputPhone = data.phoneNumber.replace(/[^0-9]/g, '');

    // Look for waiting order matching phone number
    const targetOrder = this.state.orders.find(o => {
      if (o.status !== 'waiting_sms') return false;
      const cleanOrderPhone = o.number.replace(/[^0-9]/g, '');
      return cleanOrderPhone.includes(cleanInputPhone) || cleanInputPhone.includes(cleanOrderPhone);
    });

    const targetUserId = targetOrder ? targetOrder.userId : this.state.currentUser?.id || 'user_alex_dev';
    const targetOrderId = targetOrder ? targetOrder.id : `ORD-EXT-${Date.now().toString(36).toUpperCase()}`;

    const newSMS: SMSMessage = {
      id: `sms_${Date.now()}`,
      orderId: targetOrderId,
      userId: targetUserId,
      serviceName: targetOrder?.serviceName || 'Direct Carrier SMS',
      countryFlag: targetOrder?.countryFlag || '🌐',
      phoneNumber: data.phoneNumber,
      sender: data.sender || 'VERIFY',
      code: data.code,
      fullMessage: data.message || `Your verification code is ${data.code}. Valid for 10 minutes.`,
      receivedAt: new Date().toISOString(),
      isRead: false,
    };

    if (targetOrder) {
      targetOrder.status = 'completed';
      targetOrder.smsCode = data.code;
      targetOrder.fullSmsMessage = newSMS.fullMessage;
    }

    this.state.smsMessages.unshift(newSMS);

    // Notification
    this.state.notifications.unshift({
      id: `notif_${Date.now()}`,
      userId: targetUserId,
      title: `SMS Arrived: ${data.sender || 'OTP'}`,
      message: `Code ${data.code} received on ${data.phoneNumber}`,
      type: 'sms',
      isRead: false,
      createdAt: new Date().toISOString(),
      actionUrl: '/sms',
    });

    this.state.auditLogs.unshift({
      id: `aud_${Date.now()}`,
      adminId: admin.id,
      adminEmail: admin.email,
      action: 'Incoming SMS injected / dispatched',
      newValue: `To: ${data.phoneNumber} Code: ${data.code}`,
      reason: targetOrder ? `Resolved Order ID: ${targetOrder.id}` : 'Direct carrier webhook push simulation',
      ipAddress: '197.250.48.12',
      timestamp: new Date().toISOString(),
    });

    this.saveState();
    return { success: true, deliveredToOrder: targetOrder?.id };
  }

  markNotificationRead(id: string) {
    const notif = this.state.notifications.find(n => n.id === id);
    if (notif) {
      notif.isRead = true;
      this.saveState();
    }
  }

  markAllNotificationsRead() {
    this.state.notifications.forEach(n => n.isRead = true);
    this.saveState();
  }

  resetToDefaultDemo() {
    localStorage.removeItem(STORAGE_KEY);
    this.state = this.loadState();
    this.notify();
  }
}

export const stateStore = new StateStore();
