import React from 'react';
import { useLaracell } from '../../hooks/useLaracell';
import { AlertTriangle } from 'lucide-react';

interface AdminLayoutProps {
  currentRoute: string;
  onNavigate: (route: string) => void;
  children: React.ReactNode;
}

export const AdminLayout: React.FC<AdminLayoutProps> = ({
  currentRoute,
  onNavigate,
  children,
}) => {
  const { currentUser, isAdmin, mfaEnrollmentRequired, deposits, supportTickets } = useLaracell();

  const pendingDepositsCount = deposits.filter(d => d.status === 'pending').length;
  const openTicketsCount = supportTickets.filter(t => t.status === 'open').length;

  if (!currentUser || !isAdmin) {
    return (
      <div className="max-w-md mx-auto my-24 p-8 bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 text-center space-y-4">
        <div className="w-10 h-10 rounded-lg bg-rose-50 dark:bg-rose-950/60 text-rose-600 flex items-center justify-center mx-auto">
          <AlertTriangle className="w-5 h-5" />
        </div>
        <h2 className="font-display text-lg font-bold text-slate-950 dark:text-white">Administrator access required</h2>
        <p className="text-sm text-slate-500">
          Please sign in with an authorized administrator account to access this console.
        </p>
        <button
          type="button"
          onClick={() => onNavigate('/dashboard')}
          className="px-5 py-2 rounded-lg bg-slate-900 dark:bg-white text-white dark:text-slate-950 font-semibold text-xs"
        >
          Return to Dashboard
        </button>
      </div>
    );
  }

  if (mfaEnrollmentRequired) {
    return (
      <div className="max-w-md mx-auto my-24 p-8 bg-white dark:bg-slate-900 rounded-xl border border-amber-300 dark:border-amber-800 text-center space-y-4">
        <div className="w-10 h-10 rounded-lg bg-amber-50 dark:bg-amber-950/60 text-amber-600 flex items-center justify-center mx-auto">
          <AlertTriangle className="w-5 h-5" />
        </div>
        <h2 className="font-display text-lg font-bold text-slate-950 dark:text-white">Two-Factor Authentication Required</h2>
        <p className="text-sm text-slate-500">
          Administrator accounts must enable TOTP Two-Factor Authentication before accessing management tools.
        </p>
        <button
          type="button"
          onClick={() => onNavigate('/profile')}
          className="px-5 py-2 rounded-lg bg-slate-900 dark:bg-white text-white dark:text-slate-950 font-semibold text-xs"
        >
          Enroll 2FA Now
        </button>
      </div>
    );
  }

  const adminNavItems = [
    { label: 'Overview', route: '/admin' },
    { label: 'Security', route: '/admin/security' },
    { label: 'Users', route: '/admin/users' },
    {
      label: 'Deposits',
      route: '/admin/transactions',
      count: pendingDepositsCount > 0 ? pendingDepositsCount : undefined,
    },
    { label: 'Gateways', route: '/admin/gateways' },
    { label: 'Pricing', route: '/admin/numbers' },
    { label: 'Countries', route: '/admin/countries' },
    { label: 'Services', route: '/admin/services' },
    { label: 'SMS Providers', route: '/admin/providers' },
    {
      label: 'Support',
      route: '/admin/support',
      count: openTicketsCount > 0 ? openTicketsCount : undefined,
    },
    { label: 'Audit Logs', route: '/admin/audit-logs' },
    { label: 'Settings', route: '/admin/settings' },
  ];

  return (
    <div className="flex flex-col min-h-full">
      {/* Clean Horizontal Admin Sub-Navigation Tab Bar */}
      <div className="bg-white dark:bg-[#0c1220] border-b border-slate-200 dark:border-slate-800 px-4 sm:px-6 lg:px-8">
        <div className="flex items-center gap-6 overflow-x-auto max-w-[1440px] mx-auto">
          {adminNavItems.map(item => {
            const isActive = currentRoute === item.route;
            return (
              <button
                type="button"
                key={item.route}
                onClick={() => onNavigate(item.route)}
                className={`py-3 text-xs font-semibold border-b-2 transition-colors whitespace-nowrap shrink-0 flex items-center gap-1.5 ${
                  isActive
                    ? 'border-sky-600 dark:border-sky-400 text-slate-950 dark:text-white'
                    : 'border-transparent text-slate-500 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <span>{item.label}</span>
                {item.count !== undefined && (
                  <span className="font-mono text-[11px] tabular-nums text-sky-600 dark:text-sky-400">
                    ({item.count})
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Main Admin Viewport */}
      <div className="px-4 sm:px-6 lg:px-8 py-8 max-w-[1440px] w-full mx-auto">
        {children}
      </div>
    </div>
  );
};
