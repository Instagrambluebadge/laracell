/**
 * Server-Backed Application Store (ZERO localStorage source of truth!)
 * - All authentication, sessions, balances, deposits, withdrawals, orders, roles,
 *   and provider configurations live strictly in PostgreSQL behind /api/v1/*.
 * - No hardcoded demo passwords, no 1-click admin login, no fake bonuses,
 *   no client-side privilege switching.
 */
import {
  User,
  UserRole,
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
import { apiRequest, createIdempotencyKey, setCsrfToken } from '../api/apiClient';

export interface AppState {
  currentUser: User | null;
  authLoading: boolean;
  mfaEnrollmentRequired: boolean;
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

const DEFAULT_SETTINGS: PlatformSettings = {
  siteName: 'LARACELL',
  logoText: 'LARACELL',
  currency: 'USD',
  currencySymbol: '$',
  defaultMarkupPercent: 35,
  minDeposit: 5.0,
  maxDeposit: 5000.0,
  referralCommissionPercent: 10,
  maintenanceMode: false,
  supportEmail: 'support@laracell.com',
  telegramSupport: '@laracell_support',
  googleAnalyticsId: '',
  orderTimeoutMinutes: 20,
  allowManualDepositApproval: false,
};

const ADMIN_ROLES = new Set(['super_admin', 'admin', 'support_agent', 'finance_manager']);

function mapApiUser(raw: any): User {
  return {
    id: String(raw.id),
    email: String(raw.email),
    fullName: String(raw.fullName || raw.email),
    phone: raw.phone || '',
    role: raw.role as UserRole,
    balance: Number(raw.balance || 0),
    currency: raw.currency || 'USD',
    status: raw.status || 'active',
    referralCode: raw.referralCode || '',
    referredBy: raw.referredBy || undefined,
    referralEarnings: Number(raw.referralEarnings || 0),
    referralCount: Number(raw.referralCount || 0),
    emailVerified: Boolean(raw.emailVerified),
    twoFactorEnabled: Boolean(raw.twoFactorEnabled),
    deletionRequestedAt: raw.deletionRequestedAt || null,
    createdAt: raw.createdAt || new Date().toISOString(),
    lastLogin: raw.lastLoginAt || raw.createdAt || new Date().toISOString(),
  };
}

class StateStore {
  private state: AppState;
  private listeners: Set<() => void> = new Set();

  constructor() {
    this.state = {
      currentUser: null,
      authLoading: true,
      mfaEnrollmentRequired: false,
      users: [],
      countries: INITIAL_COUNTRIES,
      services: INITIAL_SERVICES,
      orders: [],
      smsMessages: [],
      transactions: [],
      deposits: [],
      apiKeys: [],
      supportTickets: [],
      auditLogs: [],
      settings: DEFAULT_SETTINGS,
      notifications: [],
      providerConfigs: [],
      paymentGateways: [],
      customPhoneNumbers: [],
    };
    void this.bootstrapSession();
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

  async bootstrapSession() {
    try {
      await this.loadCatalog();
      const me = await apiRequest<{
        user: any;
        mfaEnrollmentRequired?: boolean;
      }>('/auth/me');
      this.state.currentUser = mapApiUser(me.user);
      this.state.mfaEnrollmentRequired = Boolean(me.mfaEnrollmentRequired);
      await this.syncAuthenticatedData();
    } catch {
      this.state.currentUser = null;
      this.state.mfaEnrollmentRequired = false;
      setCsrfToken(null);
    } finally {
      this.state.authLoading = false;
      this.notify();
    }
  }

  async loadCatalog() {
    try {
      const data = await apiRequest<any>('/catalog');
      if (Array.isArray(data.countries) && data.countries.length > 0) {
        this.state.countries = data.countries.map((c: any) => ({
          ...c,
          customerPrice: Number((c.basePrice * (1 + c.markupPercent / 100)).toFixed(2)),
        }));
      }
      if (Array.isArray(data.services) && data.services.length > 0) {
        this.state.services = data.services.map((s: any) => ({
          ...s,
          customerPrice: Number((s.basePrice * (1 + s.markupPercent / 100)).toFixed(2)),
        }));
      }
      if (data.settings) {
        this.state.settings = { ...this.state.settings, ...data.settings };
      }
      this.notify();
    } catch {
      // Keep default read-only catalog if backend unavailable briefly
    }
  }

  async syncAuthenticatedData() {
    if (!this.state.currentUser) return;
    try {
      const [walletRes, ordersRes, smsRes, keysRes, ticketsRes, notifRes] = await Promise.allSettled([
        apiRequest<any>('/wallet/summary'),
        apiRequest<any>('/orders'),
        apiRequest<any>('/sms/messages'),
        apiRequest<any>('/api-keys'),
        apiRequest<any>('/support/tickets'),
        apiRequest<any>('/notifications'),
      ]);

      if (walletRes.status === 'fulfilled') {
        if (this.state.currentUser) {
          this.state.currentUser.balance = Number(walletRes.value.balance || 0);
        }
        this.state.transactions = (walletRes.value.transactions || []).map((t: any) => ({
          ...t,
          date: t.createdAt,
        }));
        this.state.deposits = (walletRes.value.deposits || []).map((d: any) => ({
          ...d,
          userEmail: this.state.currentUser?.email || '',
        }));
      }
      if (ordersRes.status === 'fulfilled') {
        this.state.orders = (ordersRes.value.orders || []).map((o: any) => {
          const svc = this.state.services.find(s => s.id === o.serviceId);
          const cty = this.state.countries.find(c => c.id === o.countryId);
          return {
            ...o,
            serviceName: svc?.name || o.serviceId,
            serviceIcon: svc?.iconKey || 'MessageSquare',
            countryName: cty?.name || o.countryId,
            countryCode: cty?.code || '',
            countryFlag: cty?.flag || '',
            dialCode: cty?.dialCode || '',
            number: o.phoneNumber,
            providerId: o.providerId || '',
          };
        });
      }
      if (smsRes.status === 'fulfilled') {
        this.state.smsMessages = (smsRes.value.messages || []).map((m: any) => ({
          ...m,
          serviceName: m.sender || 'SMS',
          countryFlag: '',
          phoneNumber: '',
        }));
      }
      if (keysRes.status === 'fulfilled') {
        this.state.apiKeys = keysRes.value.apiKeys || [];
      }
      if (ticketsRes.status === 'fulfilled') {
        this.state.supportTickets = (ticketsRes.value.tickets || []).map((t: any) => ({
          ...t,
          userEmail: this.state.currentUser?.email || '',
          userName: this.state.currentUser?.fullName || '',
          replies: (t.replies || []).map((r: any) => ({
            ...r,
            sender: r.senderRole === 'admin' ? 'admin' : 'user',
          })),
        }));
      }
      if (notifRes.status === 'fulfilled') {
        this.state.notifications = notifRes.value.notifications || [];
      }

      if (ADMIN_ROLES.has(this.state.currentUser.role) && !this.state.mfaEnrollmentRequired) {
        await this.syncAdminData();
      }
    } finally {
      this.notify();
    }
  }

  async syncAdminData() {
    const [usersRes, finRes, provRes, auditRes, tktRes] = await Promise.allSettled([
      apiRequest<any>('/admin/users'),
      apiRequest<any>('/admin/finance'),
      apiRequest<any>('/admin/providers'),
      apiRequest<any>('/admin/audit-logs'),
      apiRequest<any>('/admin/support/tickets'),
    ]);
    if (usersRes.status === 'fulfilled') {
      this.state.users = (usersRes.value.users || []).map(mapApiUser);
    }
    if (finRes.status === 'fulfilled') {
      this.state.deposits = (finRes.value.deposits || []).map((d: any) => ({ ...d, userEmail: '' }));
      this.state.transactions = (finRes.value.transactions || []).map((t: any) => ({ ...t, date: t.createdAt }));
    }
    if (provRes.status === 'fulfilled') {
      this.state.providerConfigs = provRes.value.providers || [];
    }
    if (auditRes.status === 'fulfilled') {
      this.state.auditLogs = (auditRes.value.logs || []).map((a: any) => ({
        ...a,
        timestamp: a.createdAt,
      }));
    }
    if (tktRes.status === 'fulfilled') {
      this.state.supportTickets = (tktRes.value.tickets || []).map((t: any) => ({
        ...t,
        userEmail: '',
        userName: t.userId,
        replies: (t.replies || []).map((r: any) => ({
          ...r,
          sender: r.senderRole === 'admin' ? 'admin' : 'user',
        })),
      }));
    }
    this.notify();
  }

  // --- Auth (Strictly Server-Managed) ---
  async login(
    email: string,
    password: string,
    totpCode?: string,
    captchaToken?: string
  ): Promise<{ success: boolean; mfaRequired?: boolean; mfaEnrollmentRequired?: boolean; requiresCaptcha?: boolean; error?: string }> {
    try {
      const res = await apiRequest<any>('/auth/login', {
        method: 'POST',
        body: { email, password, totpCode, captchaToken },
      });
      if (res.mfaRequired) {
        return { success: false, mfaRequired: true, error: res.message };
      }
      if (res.csrfToken) setCsrfToken(res.csrfToken);
      this.state.currentUser = mapApiUser(res.user);
      this.state.mfaEnrollmentRequired = Boolean(res.mfaEnrollmentRequired);
      await this.syncAuthenticatedData();
      return { success: true, mfaEnrollmentRequired: Boolean(res.mfaEnrollmentRequired) };
    } catch (err: any) {
      return {
        success: false,
        error: err.message || 'Sign in failed.',
        requiresCaptcha: Boolean(err.requiresCaptcha),
        mfaRequired: Boolean(err.mfaRequired),
      };
    }
  }

  async bootstrapAdmin(fullName: string, email: string, password: string): Promise<{ success: boolean; error?: string }> {
    try {
      const res = await apiRequest<any>('/auth/bootstrap-admin', {
        method: 'POST',
        body: { fullName, email, password },
      });
      if (res.csrfToken) setCsrfToken(res.csrfToken);
      this.state.currentUser = mapApiUser(res.user);
      this.state.mfaEnrollmentRequired = true;
      await this.syncAuthenticatedData();
      return { success: true };
    } catch (err: any) {
      return { success: false, error: err.message || 'Bootstrap failed.' };
    }
  }

  async register(
    fullName: string,
    email: string,
    password: string,
    referralCode?: string
  ): Promise<{ success: boolean; error?: string }> {
    try {
      const res = await apiRequest<any>('/auth/register', {
        method: 'POST',
        body: { fullName, email, password, referralCode: referralCode || undefined },
      });
      if (res.csrfToken) setCsrfToken(res.csrfToken);
      this.state.currentUser = mapApiUser(res.user);
      await this.syncAuthenticatedData();
      return { success: true };
    } catch (err: any) {
      return { success: false, error: err.message || 'Registration failed.' };
    }
  }

  async forgotPassword(email: string): Promise<{ success: boolean; message?: string; error?: string }> {
    try {
      const res = await apiRequest<any>('/auth/forgot-password', {
        method: 'POST',
        body: { email },
      });
      return { success: true, message: res.message };
    } catch (err: any) {
      return { success: false, error: err.message || 'Unable to process password reset request.' };
    }
  }

  async resetPassword(token: string, newPassword: string): Promise<{ success: boolean; message?: string; error?: string }> {
    try {
      const res = await apiRequest<any>('/auth/reset-password', {
        method: 'POST',
        body: { token, newPassword },
      });
      return { success: true, message: res.message };
    } catch (err: any) {
      return { success: false, error: err.message || 'Failed to reset password.' };
    }
  }

  async logout() {
    try {
      await apiRequest('/auth/logout', { method: 'POST' });
    } catch {
      // Clear local memory state regardless
    }
    setCsrfToken(null);
    this.state.currentUser = null;
    this.state.mfaEnrollmentRequired = false;
    this.state.orders = [];
    this.state.smsMessages = [];
    this.state.transactions = [];
    this.state.deposits = [];
    this.state.apiKeys = [];
    this.state.users = [];
    this.state.auditLogs = [];
    this.notify();
  }

  async changePassword(_userId: string, currentPassword: string, newPassword: string): Promise<{ success: boolean; error?: string }> {
    try {
      await apiRequest('/auth/change-password', {
        method: 'POST',
        body: { currentPassword, newPassword },
      });
      return { success: true };
    } catch (err: any) {
      return { success: false, error: err.message || 'Failed to change password.' };
    }
  }

  async reauthenticate(password: string, totpCode?: string): Promise<{ success: boolean; error?: string }> {
    try {
      await apiRequest('/auth/reauth', { method: 'POST', body: { password, totpCode } });
      return { success: true };
    } catch (err: any) {
      return { success: false, error: err.message || 'Re-authentication failed.' };
    }
  }

  updateProfile(updates: Partial<User>) {
    if (!this.state.currentUser) return;
    this.state.currentUser = { ...this.state.currentUser, ...updates };
    this.notify();
  }

  // --- Orders (Server-Priced & Atomic) ---
  async buyNumber(
    serviceId: string,
    countryId: string,
    numberType: 'activation' | 'rental' = 'activation'
  ): Promise<{ success: boolean; order?: Order; error?: string }> {
    try {
      const res = await apiRequest<any>('/orders/buy', {
        method: 'POST',
        body: {
          serviceId,
          countryId,
          numberType,
          idempotencyKey: createIdempotencyKey('ord'),
        },
      });
      await this.syncAuthenticatedData();
      return { success: true, order: res.order };
    } catch (err: any) {
      return { success: false, error: err.message || 'Failed to purchase number.' };
    }
  }

  async cancelOrder(orderId: string): Promise<{ success: boolean; error?: string }> {
    try {
      await apiRequest(`/orders/${encodeURIComponent(orderId)}/cancel`, { method: 'POST' });
      await this.syncAuthenticatedData();
      return { success: true };
    } catch (err: any) {
      return { success: false, error: err.message || 'Failed to cancel order.' };
    }
  }

  // --- Wallet Deposits & Withdrawals ---
  async initiateDeposit(
    amount: number,
    paymentMethod: PaymentMethodType,
    providerChannel: string,
    phoneOrAccount?: string
  ): Promise<{ success: boolean; deposit?: DepositRequest; error?: string }> {
    try {
      const res = await apiRequest<any>('/wallet/deposits', {
        method: 'POST',
        body: {
          amount,
          paymentMethod,
          providerChannel,
          phoneNumberOrAccount: phoneOrAccount,
          idempotencyKey: createIdempotencyKey('dep'),
        },
      });
      await this.syncAuthenticatedData();
      return {
        success: true,
        deposit: {
          ...res.deposit,
          userEmail: this.state.currentUser?.email || '',
          instructions: res.checkout?.instructions,
        },
      };
    } catch (err: any) {
      return { success: false, error: err.message || 'Failed to initiate deposit.' };
    }
  }

  // --- Admin Financial & RBAC Operations (Strictly Backend Verified) ---
  async approveDeposit(depositId: string, _adminId: string, adminNotes?: string): Promise<{ success: boolean; error?: string }> {
    try {
      await apiRequest(`/admin/deposits/${encodeURIComponent(depositId)}/approve`, {
        method: 'POST',
        body: { notes: adminNotes },
      });
      await this.syncAdminData();
      return { success: true };
    } catch (err: any) {
      return { success: false, error: err.message };
    }
  }

  async rejectDeposit(depositId: string, _adminId: string, reason: string): Promise<{ success: boolean; error?: string }> {
    try {
      await apiRequest(`/admin/deposits/${encodeURIComponent(depositId)}/reject`, {
        method: 'POST',
        body: { notes: reason },
      });
      await this.syncAdminData();
      return { success: true };
    } catch (err: any) {
      return { success: false, error: err.message };
    }
  }

  async adminAdjustBalance(_adminId: string, targetUserId: string, deltaAmount: number, reason: string): Promise<{ success: boolean; error?: string }> {
    try {
      await apiRequest(`/admin/users/${encodeURIComponent(targetUserId)}/adjust-balance`, {
        method: 'POST',
        body: { amountUsd: deltaAmount, reason },
      });
      await this.syncAdminData();
      return { success: true };
    } catch (err: any) {
      return { success: false, error: err.message };
    }
  }

  async adminSetUserStatus(_adminId: string, targetUserId: string, status: 'active' | 'suspended' | 'banned', reason: string): Promise<{ success: boolean; error?: string }> {
    try {
      await apiRequest(`/admin/users/${encodeURIComponent(targetUserId)}/status`, {
        method: 'PATCH',
        body: { status, reason },
      });
      await this.syncAdminData();
      return { success: true };
    } catch (err: any) {
      return { success: false, error: err.message };
    }
  }

  async adminSetUserRole(_adminId: string, targetUserId: string, role: UserRole, reason: string): Promise<{ success: boolean; error?: string }> {
    try {
      await apiRequest(`/admin/users/${encodeURIComponent(targetUserId)}/role`, {
        method: 'PATCH',
        body: { role, reason },
      });
      await this.syncAdminData();
      return { success: true };
    } catch (err: any) {
      return { success: false, error: err.message };
    }
  }

  // --- API Keys ---
  async createApiKey(name: string): Promise<{ success: boolean; apiKey?: ApiKey; secretKey?: string; error?: string }> {
    try {
      const res = await apiRequest<any>('/api-keys', {
        method: 'POST',
        body: { name, permissions: ['read_balance', 'buy_number', 'read_sms', 'cancel_order'] },
      });
      await this.syncAuthenticatedData();
      return { success: true, apiKey: res.apiKey, secretKey: res.plainKey };
    } catch (err: any) {
      return { success: false, error: err.message };
    }
  }

  async revokeApiKey(keyId: string) {
    await apiRequest(`/api-keys/${encodeURIComponent(keyId)}`, { method: 'DELETE' });
    await this.syncAuthenticatedData();
  }

  // --- Support Tickets ---
  async createSupportTicket(subject: string, category: SupportTicket['category'], priority: SupportTicket['priority'], message: string) {
    const res = await apiRequest<any>('/support/tickets', {
      method: 'POST',
      body: { subject, category, priority, message },
    });
    await this.syncAuthenticatedData();
    return { success: true, ticket: res.ticket };
  }

  async addTicketReply(ticketId: string, message: string, senderRole: 'user' | 'admin') {
    const path = senderRole === 'admin' ? `/admin/support/tickets/${ticketId}/reply` : `/support/tickets/${ticketId}/reply`;
    await apiRequest(path, { method: 'POST', body: { message } });
    await this.syncAuthenticatedData();
  }

  async resolveTicket(ticketId: string, status: 'resolved' | 'closed') {
    await apiRequest(`/admin/support/tickets/${ticketId}/reply`, {
      method: 'POST',
      body: { message: `Ticket marked as ${status}.`, status },
    });
    await this.syncAdminData();
  }

  // --- Notifications ---
  async markNotificationRead(id: string) {
    await apiRequest('/notifications/read', { method: 'POST', body: { id } });
    await this.syncAuthenticatedData();
  }

  async markAllNotificationsRead() {
    await apiRequest('/notifications/read', { method: 'POST', body: {} });
    await this.syncAuthenticatedData();
  }

  async markSmsRead(id: string) {
    await apiRequest(`/sms/messages/${encodeURIComponent(id)}/read`, { method: 'POST' });
    await this.syncAuthenticatedData();
  }

  // --- Settings & Catalog ---
  async updateSettings(_adminId: string, updates: Partial<PlatformSettings>, _reason: string) {
    await apiRequest('/admin/settings', { method: 'PATCH', body: updates });
    await this.loadCatalog();
    return { success: true };
  }

  async updateCountry(countryId: string, updates: Partial<Country>) {
    await apiRequest(`/admin/catalog/country/${encodeURIComponent(countryId)}`, { method: 'PUT', body: updates });
    await this.loadCatalog();
  }

  async updateService(serviceId: string, updates: Partial<ServiceItem>) {
    await apiRequest(`/admin/catalog/service/${encodeURIComponent(serviceId)}`, { method: 'PUT', body: updates });
    await this.loadCatalog();
  }

  async updateProvider(_adminId: string, providerId: string, updates: Partial<ProviderConfig>) {
    await apiRequest(`/admin/providers/${encodeURIComponent(providerId)}`, { method: 'PUT', body: updates });
    await this.syncAdminData();
  }

  async addProvider(_adminId: string, provider: Partial<ProviderConfig>) {
    await apiRequest('/admin/providers', { method: 'POST', body: provider });
    await this.syncAdminData();
  }

  async deleteProvider(_adminId: string, providerId: string): Promise<{ success: boolean; error?: string }> {
    try {
      await apiRequest(`/admin/providers/${encodeURIComponent(providerId)}`, { method: 'DELETE' });
      await this.syncAdminData();
      return { success: true };
    } catch (err: any) {
      return { success: false, error: err.message || 'Failed to delete provider.' };
    }
  }

  async checkPendingOrders(): Promise<void> {
    await this.syncAuthenticatedData();
  }

  async updateServicePrice(_adminId: string, serviceId: string, updates: { basePrice?: number; markupPercent?: number; customerPrice?: number }, _reason?: string) {
    await this.updateService(serviceId, updates);
  }

  async adjustServicePrice(_adminId: string, serviceId: string, deltaPercent: number, _mode?: string, _reason?: string) {
    const svc = this.state.services.find(s => s.id === serviceId);
    if (!svc) return;
    const nextMarkup = Math.max(0, Math.round(svc.markupPercent + deltaPercent));
    await this.updateService(serviceId, { markupPercent: nextMarkup });
  }

  async bulkUpdateServicePrices(_adminId: string, opts: { action?: string; mode?: 'increase' | 'decrease'; value?: number; percentage?: number; category?: string; reason?: string }): Promise<{ success: boolean; updatedCount: number; count: number; message?: string; error?: string }> {
    const targets = opts.category && opts.category !== 'all'
      ? this.state.services.filter(s => s.category === opts.category)
      : this.state.services;
    const rawDelta = typeof opts.percentage === 'number' ? opts.percentage : Number(opts.value || 0);
    const delta = opts.mode === 'decrease' ? -Math.abs(rawDelta) : rawDelta;
    for (const s of targets) {
      const nextMarkup = opts.action === 'set_markup' ? Math.max(0, rawDelta) : Math.max(0, s.markupPercent + delta);
      await this.updateService(s.id, { markupPercent: Number(nextMarkup.toFixed(1)) });
    }
    return {
      success: true,
      updatedCount: targets.length,
      count: targets.length,
      message: `Updated pricing across ${targets.length} service(s).`,
    };
  }

  async bulkUpdateCountryPrices(_adminId: string, opts: { action?: string; mode?: 'increase' | 'decrease'; value?: number; percentage?: number; reason?: string }): Promise<{ success: boolean; updatedCount: number; count: number; message?: string; error?: string }> {
    const rawDelta = typeof opts.percentage === 'number' ? opts.percentage : Number(opts.value || 0);
    const delta = opts.mode === 'decrease' ? -Math.abs(rawDelta) : rawDelta;
    for (const c of this.state.countries) {
      const nextMarkup = opts.action === 'set_markup' ? Math.max(0, rawDelta) : Math.max(0, c.markupPercent + delta);
      await this.updateCountry(c.id, { markupPercent: Number(nextMarkup.toFixed(1)) });
    }
    return {
      success: true,
      updatedCount: this.state.countries.length,
      count: this.state.countries.length,
      message: `Updated pricing across ${this.state.countries.length} country pool(s).`,
    };
  }

  // Server-managed gateway credentials never reside in browser state
  updatePaymentGateway(_adminId: string, _id: string, _updates: Partial<PaymentGatewayConfig>) {
    return { success: false, error: 'Payment gateway credentials are managed securely in server environment variables (.env).' };
  }

  addPaymentGateway(_adminId: string, _gw: Partial<PaymentGatewayConfig>) {
    return { success: false, error: 'Payment gateway credentials are managed securely in server environment variables (.env).' };
  }

  deletePaymentGateway(_adminId: string, _id: string) {
    return { success: false, error: 'Payment gateway credentials are managed securely in server environment variables (.env).' };
  }

  addCustomPhoneNumber(_adminId: string, _num: Partial<CustomPhoneNumber>) {
    return { success: false, error: 'Phone inventory is provisioned exclusively via server-side SMS carrier providers.' };
  }

  deleteCustomPhoneNumber(_adminId: string, _id: string) {
    return { success: false, error: 'Phone inventory is provisioned exclusively via server-side SMS carrier providers.' };
  }

  sendIncomingSMS(_adminId: string, _payload: unknown): { success: boolean; deliveredToOrder?: string; error?: string } {
    return { success: false, error: 'Simulated SMS injection is disabled in production security mode.' };
  }
}

export const stateStore = new StateStore();
