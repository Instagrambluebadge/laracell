import React from 'react';
import { useLaracell } from '../../hooks/useLaracell';
import { StatCard } from '../../components/common/StatCard';
import {
  Users,
  DollarSign,
  TrendingUp,
  Smartphone,
  CheckCircle2,
  XCircle,
  Radio,
  MessageSquare,
  RefreshCw,
  Wallet,
  Clock,
  ArrowUpRight,
  Shield,
} from 'lucide-react';

interface AdminOverviewPageProps {
  onNavigate: (route: string) => void;
}

export const AdminOverviewPage: React.FC<AdminOverviewPageProps> = ({ onNavigate }) => {
  const { users, orders, transactions, deposits, smsMessages } = useLaracell();

  const totalUsers = users.length;
  const activeUsers = users.filter(u => u.status === 'active').length;

  const totalOrders = orders.length;
  const successfulOrders = orders.filter(o => o.status === 'completed' || o.status === 'sms_received').length;
  const failedOrders = orders.filter(o => o.status === 'expired' || o.status === 'cancelled' || o.status === 'failed').length;
  const activeNumbers = orders.filter(o => o.status === 'waiting_sms').length;

  const totalDeposits = deposits.filter(d => d.status === 'completed').reduce((acc, d) => acc + d.amount, 0);
  const pendingDeposits = deposits.filter(d => d.status === 'pending');
  const pendingDepositsSum = pendingDeposits.reduce((acc, d) => acc + d.amount, 0);

  const totalRevenue = orders.reduce((acc, o) => acc + (o.status !== 'cancelled' && o.status !== 'expired' ? o.price : 0), 0);
  const refundsTotal = transactions.filter(t => t.type === 'refund').reduce((acc, t) => acc + t.amount, 0);

  return (
    <div className="space-y-8">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-black text-slate-900 dark:text-white">Admin Platform Overview</h1>
        <p className="text-xs text-slate-500 mt-1">
          Real-time telecommunications metrics, global financial throughput, and carrier health.
        </p>
      </div>

      {/* Primary KPI Grid (Requirement 15) */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
        <StatCard
          title="Total Users"
          value={totalUsers}
          subtitle={`${activeUsers} active accounts`}
          icon={Users}
          color="sky"
          onClick={() => onNavigate('/admin/users')}
        />

        <StatCard
          title="Total Revenue"
          value={`$${totalRevenue.toFixed(2)}`}
          subtitle="Net line reservations"
          icon={DollarSign}
          color="emerald"
        />

        <StatCard
          title="Total Deposits"
          value={`$${totalDeposits.toFixed(2)}`}
          subtitle={`+${pendingDeposits.length} pending review`}
          icon={Wallet}
          color="violet"
          onClick={() => onNavigate('/admin/transactions')}
        />

        <StatCard
          title="Pending Deposits"
          value={`$${pendingDepositsSum.toFixed(2)}`}
          subtitle={`${pendingDeposits.length} requests`}
          icon={Clock}
          color="amber"
          onClick={() => onNavigate('/admin/transactions')}
        />

        <StatCard
          title="Total Orders"
          value={totalOrders}
          subtitle={`${successfulOrders} successful`}
          icon={Smartphone}
          color="slate"
          onClick={() => onNavigate('/admin/numbers')}
        />

        <StatCard
          title="Active Numbers"
          value={activeNumbers}
          subtitle="Leased lines in carrier pool"
          icon={Radio}
          color="sky"
        />

        <StatCard
          title="SMS Packets Captured"
          value={smsMessages.length}
          subtitle="All-time deliveries"
          icon={MessageSquare}
          color="emerald"
        />

        <StatCard
          title="Auto-Refunds Issued"
          value={`$${refundsTotal.toFixed(2)}`}
          subtitle="100% Non-delivery protection"
          icon={RefreshCw}
          color="rose"
        />
      </div>

      {/* Visual Analytics & Breakdown Charts (Requirement 15) */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Service Usage Breakdown */}
        <div className="bg-white dark:bg-slate-900 p-6 rounded-3xl border border-slate-200 dark:border-slate-800 shadow-xs space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
            <h3 className="font-bold text-sm text-slate-900 dark:text-white">Top Service Verifications</h3>
            <span className="text-xs text-slate-400">By Order Volume</span>
          </div>

          <div className="space-y-3">
            {[
              { name: 'WhatsApp', percent: 38, count: 412, color: 'bg-emerald-500' },
              { name: 'Telegram', percent: 27, count: 295, color: 'bg-sky-500' },
              { name: 'Google / Gmail', percent: 18, count: 198, color: 'bg-rose-500' },
              { name: 'Discord', percent: 9, count: 98, color: 'bg-indigo-500' },
              { name: 'OpenAI / ChatGPT', percent: 8, count: 87, color: 'bg-purple-500' },
            ].map(item => (
              <div key={item.name} className="space-y-1 text-xs">
                <div className="flex justify-between font-bold text-slate-700 dark:text-slate-300">
                  <span>{item.name}</span>
                  <span>{item.count} orders ({item.percent}%)</span>
                </div>
                <div className="w-full h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                  <div className={`h-full rounded-full ${item.color}`} style={{ width: `${item.percent}%` }} />
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Country Traffic Breakdown */}
        <div className="bg-white dark:bg-slate-900 p-6 rounded-3xl border border-slate-200 dark:border-slate-800 shadow-xs space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
            <h3 className="font-bold text-sm text-slate-900 dark:text-white">Country Origin Distribution</h3>
            <span className="text-xs text-slate-400">Active Carrier Lines</span>
          </div>

          <div className="space-y-3">
            {[
              { country: '🇺🇸 United States (+1)', percent: 34, color: 'bg-sky-600' },
              { country: '🇹🇿 Tanzania (+255)', percent: 24, color: 'bg-emerald-600' },
              { country: '🇬🇧 United Kingdom (+44)', percent: 18, color: 'bg-indigo-600' },
              { country: '🇰🇪 Kenya (+254)', percent: 14, color: 'bg-amber-500' },
              { country: '🇳🇬 Nigeria (+234)', percent: 10, color: 'bg-purple-600' },
            ].map(item => (
              <div key={item.country} className="space-y-1 text-xs">
                <div className="flex justify-between font-bold text-slate-700 dark:text-slate-300">
                  <span>{item.country}</span>
                  <span>{item.percent}%</span>
                </div>
                <div className="w-full h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                  <div className={`h-full rounded-full ${item.color}`} style={{ width: `${item.percent}%` }} />
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Pending Deposits Action Bar */}
      {pendingDeposits.length > 0 && (
        <div className="bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 rounded-3xl p-6 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h3 className="font-bold text-sm text-amber-900 dark:text-amber-200">
              {pendingDeposits.length} Deposit Requests Awaiting Manual Verification
            </h3>
            <p className="text-xs text-amber-700 dark:text-amber-300 mt-1">
              Review Mobile Money Till reconciliation and Bank Wire payments to credit customer balances.
            </p>
          </div>
          <button
            onClick={() => onNavigate('/admin/transactions')}
            className="px-5 py-2.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white font-bold text-xs shadow-xs transition-colors shrink-0"
          >
            Review Transactions ({pendingDeposits.length})
          </button>
        </div>
      )}
    </div>
  );
};
