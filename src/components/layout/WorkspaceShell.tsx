import React, { useState } from 'react';
import { useLaracell } from '../../hooks/useLaracell';
import {
  LayoutDashboard,
  Smartphone,
  MessageSquare,
  ListOrdered,
  Wallet,
  Users,
  Code2,
  HelpCircle,
  Settings,
  Shield,
  Plus,
  Bell,
  LogOut,
  Menu,
  X,
  ArrowUpRight,
  SlidersHorizontal,
  Send,
  RefreshCw,
  Check,
  UserCheck,
  ShieldCheck,
} from 'lucide-react';

interface WorkspaceShellProps {
  currentRoute: string;
  onNavigate: (route: string) => void;
  onOpenDepositModal: () => void;
  children: React.ReactNode;
}

const ROUTE_TITLES: Record<string, { section: string; page: string }> = {
  '/dashboard': { section: 'Workspace', page: 'Overview' },
  '/numbers': { section: 'Workspace', page: 'Virtual Numbers' },
  '/sms': { section: 'Workspace', page: 'SMS Inbox' },
  '/orders': { section: 'Workspace', page: 'Orders & Leases' },
  '/wallet': { section: 'Billing', page: 'Wallet & Transactions' },
  '/referrals': { section: 'Growth', page: 'Referral Program' },
  '/profile': { section: 'Account', page: 'Profile & Security' },
  '/support': { section: 'Account', page: 'Support Desk' },
  '/admin': { section: 'Administration', page: 'Overview' },
  '/admin/users': { section: 'Administration', page: 'Users' },
  '/admin/transactions': { section: 'Administration', page: 'Deposits & Ledger' },
  '/admin/gateways': { section: 'Administration', page: 'Payment Gateways' },
  '/admin/numbers': { section: 'Administration', page: 'Pricing & Markup' },
  '/admin/countries': { section: 'Administration', page: 'Country Pools' },
  '/admin/services': { section: 'Administration', page: 'Services Catalog' },
  '/admin/providers': { section: 'Administration', page: 'SMS Providers' },
  '/admin/support': { section: 'Administration', page: 'Support Tickets' },
  '/admin/audit-logs': { section: 'Administration', page: 'Audit Logs' },
  '/admin/settings': { section: 'Administration', page: 'Global Settings' },
};

export const WorkspaceShell: React.FC<WorkspaceShellProps> = ({
  currentRoute,
  onNavigate,
  onOpenDepositModal,
  children,
}) => {
  const { currentUser, isAdmin, notifications, orders, smsMessages, store } = useLaracell();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [sandboxOpen, setSandboxOpen] = useState(false);
  const [actionToast, setActionToast] = useState<string | null>(null);

  if (!currentUser) return null;

  const waitingOrders = orders.filter(o => o.userId === currentUser.id && o.status === 'waiting_sms');
  const unreadSms = smsMessages.filter(s => s.userId === currentUser.id && !s.isRead).length;
  const unreadNotifs = notifications.filter(n => !n.isRead);
  const breadcrumb = ROUTE_TITLES[currentRoute] || { section: 'Workspace', page: 'Console' };

  const handleNav = (route: string) => {
    onNavigate(route);
    setSidebarOpen(false);
    setNotifOpen(false);
  };

  const handleLogout = () => {
    store.logout();
    onNavigate('/');
  };

  const handleSimulateSms = () => {
    const allWaiting = orders.filter(o => o.status === 'waiting_sms');
    if (allWaiting.length > 0) {
      store.forceDeliverDemoSMS(allWaiting[0].id);
      setActionToast('Verification SMS delivered');
      onNavigate('/sms');
    } else {
      setActionToast('Order a number first');
      onNavigate('/numbers');
    }
    setTimeout(() => setActionToast(null), 2400);
  };

  const handleAddTestFunds = () => {
    store.adminAdjustBalance(
      currentUser.role === 'admin' ? currentUser.id : 'user_trent_admin',
      currentUser.id,
      10,
      'Sandbox credit adjustment'
    );
    setActionToast('Added $10.00 credit');
    setTimeout(() => setActionToast(null), 2000);
  };

  const handleReset = () => {
    if (window.confirm('Reset all local sandbox data back to defaults?')) {
      store.resetToDefaultDemo();
      setActionToast('Sandbox reset');
      setTimeout(() => setActionToast(null), 2000);
    }
  };

  const navGroups = [
    {
      label: 'Workspace',
      items: [
        { label: 'Overview', route: '/dashboard', icon: LayoutDashboard },
        { label: 'Virtual Numbers', route: '/numbers', icon: Smartphone },
        { label: 'SMS Inbox', route: '/sms', icon: MessageSquare, count: unreadSms || undefined },
        { label: 'Orders', route: '/orders', icon: ListOrdered, count: waitingOrders.length || undefined },
      ],
    },
    {
      label: 'Billing & Developers',
      items: [
        { label: 'Wallet & Billing', route: '/wallet', icon: Wallet },
        { label: 'API Docs & Keys', route: '/api', icon: Code2 },
        { label: 'Referrals', route: '/referrals', icon: Users },
      ],
    },
    {
      label: 'Account',
      items: [
        { label: 'Support Desk', route: '/support', icon: HelpCircle },
        { label: 'Profile & Security', route: '/profile', icon: Settings },
      ],
    },
  ];

  const SidebarContent = () => (
    <div className="flex flex-col h-full bg-white dark:bg-[#0c1220] border-r border-slate-200 dark:border-slate-800">
      {/* Brand Wordmark */}
      <div className="h-14 px-5 flex items-center justify-between border-b border-slate-200 dark:border-slate-800 shrink-0">
        <button
          type="button"
          onClick={() => handleNav('/')}
          className="font-display text-base font-extrabold tracking-tight text-slate-950 dark:text-white whitespace-nowrap shrink-0"
          title="Return to public website"
        >
          LARACELL
        </button>
        <button
          type="button"
          onClick={() => handleNav('/')}
          className="text-xs font-medium text-slate-500 hover:text-slate-900 dark:hover:text-white flex items-center gap-0.5 transition-colors whitespace-nowrap shrink-0"
        >
          <span>Website</span>
          <ArrowUpRight className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Navigation Links */}
      <nav className="flex-1 overflow-y-auto px-3 py-5 space-y-6" aria-label="Workspace navigation">
        {navGroups.map(group => (
          <div key={group.label}>
            <div className="px-2.5 mb-2 text-[11px] font-semibold text-slate-400 dark:text-slate-500">
              {group.label}
            </div>
            <div className="space-y-0.5">
              {group.items.map(item => {
                const Icon = item.icon;
                const isActive = currentRoute === item.route;
                return (
                  <button
                    type="button"
                    key={item.route}
                    onClick={() => handleNav(item.route)}
                    className={`w-full flex items-center justify-between px-2.5 py-2 rounded-lg text-sm font-medium transition-colors whitespace-nowrap ${
                      isActive
                        ? 'bg-slate-100 dark:bg-slate-800 text-slate-950 dark:text-white'
                        : 'text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800/50 hover:text-slate-950 dark:hover:text-white'
                    }`}
                  >
                    <span className="flex items-center gap-2.5 truncate">
                      <Icon className={`w-4 h-4 shrink-0 ${isActive ? 'text-sky-600 dark:text-sky-400' : 'text-slate-400'}`} />
                      <span className="truncate">{item.label}</span>
                    </span>
                    {item.count !== undefined && (
                      <span className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400 ml-2">
                        {item.count}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        ))}

        {isAdmin && (
          <div>
            <div className="px-2.5 mb-2 text-[11px] font-semibold text-slate-400 dark:text-slate-500">
              Administration
            </div>
            <button
              type="button"
              onClick={() => handleNav('/admin')}
              className={`w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-sm font-medium transition-colors whitespace-nowrap ${
                currentRoute.startsWith('/admin')
                  ? 'bg-slate-100 dark:bg-slate-800 text-slate-950 dark:text-white'
                  : 'text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800/50 hover:text-slate-950 dark:hover:text-white'
              }`}
            >
              <Shield className={`w-4 h-4 shrink-0 ${currentRoute.startsWith('/admin') ? 'text-sky-600 dark:text-sky-400' : 'text-slate-400'}`} />
              <span>Admin Console</span>
            </button>
          </div>
        )}
      </nav>

      {/* Collapsible Sandbox Tools Drawer inside sidebar */}
      <div className="px-3 pb-2 border-t border-slate-200 dark:border-slate-800 pt-2">
        <button
          type="button"
          onClick={() => setSandboxOpen(!sandboxOpen)}
          className="w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg text-xs font-medium text-slate-500 hover:text-slate-900 dark:hover:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors"
        >
          <span className="flex items-center gap-2">
            <SlidersHorizontal className="w-3.5 h-3.5" />
            <span>Test Controls</span>
          </span>
          <span className="text-[11px] text-slate-400">{sandboxOpen ? 'Hide' : 'Show'}</span>
        </button>

        {sandboxOpen && (
          <div className="mt-2 p-2.5 rounded-lg bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-1.5">
            {actionToast && (
              <div className="text-[11px] font-medium text-emerald-600 dark:text-emerald-400 flex items-center gap-1 pb-1">
                <Check className="w-3 h-3" />
                <span>{actionToast}</span>
              </div>
            )}
            <button
              type="button"
              onClick={handleSimulateSms}
              className="w-full flex items-center gap-2 px-2 py-1.5 rounded-md text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-white dark:hover:bg-slate-800 transition-colors text-left"
            >
              <Send className="w-3.5 h-3.5 text-slate-400" />
              <span>Deliver next SMS</span>
            </button>
            <button
              type="button"
              onClick={() => store.switchUserRole(isAdmin ? 'user' : 'admin')}
              className="w-full flex items-center gap-2 px-2 py-1.5 rounded-md text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-white dark:hover:bg-slate-800 transition-colors text-left"
            >
              {isAdmin ? <UserCheck className="w-3.5 h-3.5 text-slate-400" /> : <ShieldCheck className="w-3.5 h-3.5 text-slate-400" />}
              <span>Switch to {isAdmin ? 'User' : 'Admin'} view</span>
            </button>
            <button
              type="button"
              onClick={handleAddTestFunds}
              className="w-full flex items-center gap-2 px-2 py-1.5 rounded-md text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-white dark:hover:bg-slate-800 transition-colors text-left"
            >
              <Plus className="w-3.5 h-3.5 text-slate-400" />
              <span>Add $10 test credit</span>
            </button>
            <button
              type="button"
              onClick={handleReset}
              className="w-full flex items-center gap-2 px-2 py-1.5 rounded-md text-xs font-medium text-slate-500 hover:text-rose-600 hover:bg-white dark:hover:bg-slate-800 transition-colors text-left"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Reset sandbox data</span>
            </button>
          </div>
        )}
      </div>

      {/* Account Footer */}
      <div className="p-3 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2 shrink-0">
        <button
          type="button"
          onClick={() => handleNav('/profile')}
          className="flex items-center gap-2.5 min-w-0 text-left hover:opacity-80 transition-opacity"
        >
          <div className="w-8 h-8 rounded-lg bg-slate-900 dark:bg-slate-700 text-white font-semibold text-xs flex items-center justify-center shrink-0">
            {currentUser.fullName.charAt(0)}
          </div>
          <div className="min-w-0">
            <div className="text-xs font-semibold text-slate-900 dark:text-white truncate">
              {currentUser.fullName}
            </div>
            <div className="text-[11px] text-slate-500 truncate capitalize">
              {currentUser.role} account
            </div>
          </div>
        </button>
        <button
          type="button"
          onClick={handleLogout}
          className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors shrink-0"
          title="Sign out"
          aria-label="Sign out"
        >
          <LogOut className="w-4 h-4" />
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-slate-50 dark:bg-[#090d16] text-slate-900 dark:text-slate-100">
      {/* Desktop Persistent Sidebar */}
      <aside className="hidden lg:block w-60 shrink-0 sticky top-0 h-screen">
        <SidebarContent />
      </aside>

      {/* Mobile Sidebar Overlay */}
      {sidebarOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-950/40 backdrop-blur-xs"
            onClick={() => setSidebarOpen(false)}
          />
          <aside className="relative w-64 max-w-[82vw] h-full z-10 shadow-2xl">
            <button
              type="button"
              onClick={() => setSidebarOpen(false)}
              className="absolute top-3.5 right-3 p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 z-20"
              aria-label="Close sidebar"
            >
              <X className="w-4 h-4" />
            </button>
            <SidebarContent />
          </aside>
        </div>
      )}

      {/* Main Workspace Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Slim Contextual Top Bar */}
        <header className="sticky top-0 z-30 h-14 bg-white/95 dark:bg-[#0c1220]/95 backdrop-blur-md border-b border-slate-200 dark:border-slate-800 px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              className="lg:hidden p-1.5 -ml-1.5 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
              aria-label="Open navigation"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2 text-sm min-w-0 truncate">
              <span className="text-slate-500 dark:text-slate-400 hidden sm:inline">
                {breadcrumb.section}
              </span>
              <span className="text-slate-300 dark:text-slate-600 hidden sm:inline">/</span>
              <span className="font-semibold text-slate-900 dark:text-white truncate">
                {breadcrumb.page}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            {/* Clean Balance Readout + Add Funds */}
            <button
              type="button"
              onClick={() => handleNav('/wallet')}
              className="hidden sm:flex items-center gap-1.5 text-sm font-mono font-semibold tabular-nums text-slate-900 dark:text-white hover:text-sky-600 dark:hover:text-sky-400 transition-colors whitespace-nowrap"
            >
              <span className="text-xs font-sans font-normal text-slate-500">Balance:</span>
              <span>${currentUser.balance.toFixed(2)}</span>
            </button>

            <button
              type="button"
              onClick={onOpenDepositModal}
              className="px-3.5 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 dark:bg-white dark:hover:bg-slate-100 text-white dark:text-slate-950 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 flex items-center gap-1.5"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add Funds</span>
            </button>

            {/* Notifications */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setNotifOpen(!notifOpen)}
                className="relative p-2 rounded-lg text-slate-500 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                aria-label="Notifications"
              >
                <Bell className="w-4 h-4" />
                {unreadNotifs.length > 0 && (
                  <span className="absolute top-1.5 right-1.5 w-1.5 h-1.5 bg-sky-600 rounded-full" />
                )}
              </button>

              {notifOpen && (
                <div className="absolute right-0 mt-2 w-80 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-lg p-3 z-50">
                  <div className="flex items-center justify-between pb-2 mb-2 border-b border-slate-100 dark:border-slate-800 px-1">
                    <span className="text-xs font-semibold text-slate-900 dark:text-white">Notifications</span>
                    {unreadNotifs.length > 0 && (
                      <button
                        type="button"
                        onClick={() => store.markAllNotificationsRead()}
                        className="text-xs text-sky-600 hover:underline"
                      >
                        Mark all read
                      </button>
                    )}
                  </div>
                  <div className="max-h-72 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800">
                    {notifications.length === 0 ? (
                      <div className="py-6 text-center text-xs text-slate-500">All caught up</div>
                    ) : (
                      notifications.slice(0, 5).map(n => (
                        <button
                          type="button"
                          key={n.id}
                          onClick={() => {
                            store.markNotificationRead(n.id);
                            if (n.actionUrl) handleNav(n.actionUrl);
                          }}
                          className={`w-full text-left p-2.5 rounded-lg transition-colors text-xs ${
                            n.isRead ? 'hover:bg-slate-50 dark:hover:bg-slate-800/50' : 'bg-slate-50 dark:bg-slate-800/70'
                          }`}
                        >
                          <div className="font-semibold text-slate-900 dark:text-white">{n.title}</div>
                          <p className="text-slate-600 dark:text-slate-400 mt-0.5 line-clamp-2">{n.message}</p>
                        </button>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>
        </header>

        {/* Fluid Desktop Content Area */}
        <main className="flex-1 min-w-0">
          {children}
        </main>
      </div>
    </div>
  );
};
