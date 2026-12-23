export type UserRole =
  | 'super_admin'
  | 'admin'
  | 'support_agent'
  | 'finance_manager'
  | 'customer';

export type Permission =
  | 'users:read'
  | 'users:suspend'
  | 'users:role_manage'
  | 'users:password_reset'
  | 'finance:read'
  | 'finance:deposit_approve'
  | 'finance:withdrawal_approve'
  | 'finance:balance_adjust'
  | 'catalog:manage'
  | 'providers:manage'
  | 'support:manage'
  | 'audit:read'
  | 'security:read'
  | 'security:manage'
  | 'settings:manage';

export const ADMIN_ROLES: UserRole[] = [
  'super_admin',
  'admin',
  'support_agent',
  'finance_manager',
];

export const ROLE_PERMISSION_MATRIX: Record<UserRole, Permission[]> = {
  super_admin: [
    'users:read',
    'users:suspend',
    'users:role_manage',
    'users:password_reset',
    'finance:read',
    'finance:deposit_approve',
    'finance:withdrawal_approve',
    'finance:balance_adjust',
    'catalog:manage',
    'providers:manage',
    'support:manage',
    'audit:read',
    'security:read',
    'security:manage',
    'settings:manage',
  ],
  admin: [
    'users:read',
    'users:suspend',
    'users:password_reset',
    'finance:read',
    'finance:deposit_approve',
    'catalog:manage',
    'providers:manage',
    'support:manage',
    'audit:read',
    'security:read',
    'settings:manage',
  ],
  finance_manager: [
    'users:read',
    'finance:read',
    'finance:deposit_approve',
    'finance:withdrawal_approve',
    'finance:balance_adjust',
    'audit:read',
  ],
  support_agent: [
    'users:read',
    'support:manage',
    'audit:read',
  ],
  customer: [],
};

export interface SecuritySettings {
  passwordResetMaxRequests: number;
  passwordResetWindowHours: number;
  passwordResetTokenMinutes: number;
  passwordResetIpMaxRequests: number;
  loginMaxFailedAttempts: number;
  loginWindowMinutes: number;
  loginThrottleMinutes: number;
  sessionTtlHours: number;
  sessionIdleTimeoutMinutes: number;
  reauthMaxAgeMinutes: number;
  requireAdminMfa: boolean;
  captchaEnabled: boolean;
  captchaProvider: 'none' | 'turnstile' | 'hcaptcha';
  captchaAfterFailedLogins: number;
  registrationEnabled: boolean;
  registrationRateLimitPerHour: number;
  blockDisposableEmails: boolean;
  apiRateLimitPerMinute: number;
  smsPurchaseRateLimitPerMinute: number;
  largeWithdrawalReviewThresholdUsd: number;
  largeDepositAlertThresholdUsd: number;
  securityNotificationsEnabled: boolean;
  securityAlertEmail: string;
}

export const DEFAULT_SECURITY_SETTINGS: SecuritySettings = {
  passwordResetMaxRequests: 4,
  passwordResetWindowHours: 24,
  passwordResetTokenMinutes: 15,
  passwordResetIpMaxRequests: 12,
  loginMaxFailedAttempts: 5,
  loginWindowMinutes: 15,
  loginThrottleMinutes: 15,
  sessionTtlHours: 24,
  sessionIdleTimeoutMinutes: 60,
  reauthMaxAgeMinutes: 10,
  requireAdminMfa: true,
  captchaEnabled: false,
  captchaProvider: 'none',
  captchaAfterFailedLogins: 3,
  registrationEnabled: true,
  registrationRateLimitPerHour: 10,
  blockDisposableEmails: true,
  apiRateLimitPerMinute: 120,
  smsPurchaseRateLimitPerMinute: 10,
  largeWithdrawalReviewThresholdUsd: 100,
  largeDepositAlertThresholdUsd: 500,
  securityNotificationsEnabled: true,
  securityAlertEmail: '',
};

export interface PlatformSettingsConfig {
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

export const DEFAULT_PLATFORM_SETTINGS: PlatformSettingsConfig = {
  siteName: 'LARACELL',
  logoText: 'LARACELL',
  currency: 'USD',
  currencySymbol: '$',
  defaultMarkupPercent: 35,
  minDeposit: 5,
  maxDeposit: 5000,
  referralCommissionPercent: 10,
  maintenanceMode: false,
  supportEmail: 'support@laracell.com',
  telegramSupport: '@laracell_support',
  googleAnalyticsId: '',
  orderTimeoutMinutes: 20,
  allowManualDepositApproval: true,
};

export const PASSWORD_RESET_LIMIT_MESSAGE =
  'You have reached the maximum of 4 password reset requests within 24 hours. Please try again after the restriction expires.';

export const PASSWORD_RESET_GENERIC_MESSAGE =
  'If an account exists for that email address, a password reset link has been sent. The link expires in 15 minutes.';

// Maintained list of common disposable/throwaway email domains
export const DISPOSABLE_EMAIL_DOMAINS = new Set<string>([
  'mailinator.com',
  'guerrillamail.com',
  'guerrillamail.net',
  'sharklasers.com',
  '10minutemail.com',
  '10minutemail.net',
  'tempmail.com',
  'temp-mail.org',
  'tempinbox.org',
  'yopmail.com',
  'yopmail.fr',
  'throwawaymail.com',
  'maildrop.cc',
  'getnada.com',
  'dispostable.com',
  'fakeinbox.com',
  'trashmail.com',
  'trashmail.net',
  'mintemail.com',
  'mohmal.com',
  'emailondeck.com',
  'mailnesia.com',
  'mytemp.email',
  'tempail.com',
  'burnermail.io',
  'nada.ltd',
  'inboxkitten.com',
  'anonaddy.me',
  'jetable.org',
  'spamgourmet.com',
  'mailcatch.com',
  'getairmail.com',
]);

export function hasPermission(role: UserRole, permission: Permission): boolean {
  return ROLE_PERMISSION_MATRIX[role]?.includes(permission) ?? false;
}

export function isAdminRole(role: UserRole): boolean {
  return ADMIN_ROLES.includes(role);
}
