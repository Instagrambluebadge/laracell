import React from 'react';
import { useLaracell } from '../../hooks/useLaracell';
import { StatCard } from '../../components/common/StatCard';
import {
  Wallet,
  Smartphone,
  MessageSquare,
  CheckCircle2,
  XCircle,
  Plus,
  Clock,
  ArrowRight,
  Send,
  Radio,
  Copy,
  Check,
} from 'lucide-react';

interface UserDashboardPageProps {
  onNavigate: (route: string) => void;
  onOpenDeposit: () => void;
}

export const UserDashboardPage: React.FC<UserDashboardPageProps> = ({
  onNavigate,
  onOpenDeposit,
}) => {
  const { currentUser, orders, smsMessages, transactions, store } = useLaracell();
  const [copiedCode, setCopiedCode] = React.useState<string | null>(null);

  if (!currentUser) return null;

  const userOrders = orders.filter(o => o.userId === currentUser.id);
  const userSms = smsMessages.filter(s => s.userId === currentUser.id);
  const userTx = transactions.filter(t => t.userId === currentUser.id);

  const activeOrders = userOrders.filter(o => o.status === 'waiting_sms');
  const completedOrders = userOrders.filter(o => o.status === 'completed' || o.status === 'sms_received');
  const failedOrExpired = userOrders.filter(o => o.status === 'expired' || o.status === 'failed' || o.status === 'cancelled');

  const handleCopy = (text: string, id: string) => {
    navigator.clipboard.writeText(text);
    setCopiedCode(id);
    setTimeout(() => setCopiedCode(null), 2000);
  };

  return (
    <div className="px-4 sm:px-6 lg:px-8 py-8 space-y-8 max-w-[1440px] mx-auto">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-slate-200 dark:border-slate-800">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-slate-950 dark:text-white">
            Welcome back, {currentUser.fullName.split(' ')[0]}
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            Account ID <span className="font-mono text-slate-700 dark:text-slate-300">{currentUser.id}</span> · {currentUser.email}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={onOpenDeposit}
            className="px-4 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-200 text-xs font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add Funds</span>
          </button>
          <button
            type="button"
            onClick={() => onNavigate('/numbers')}
            className="px-4 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 dark:bg-white dark:hover:bg-slate-100 text-white dark:text-slate-950 text-xs font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
          >
            <Smartphone className="w-3.5 h-3.5" />
            <span>Buy Virtual Number</span>
          </button>
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-4">
        <StatCard
          title="Wallet Balance"
          value={`$${currentUser.balance.toFixed(2)}`}
          subtitle="Available USD"
          icon={Wallet}
          onClick={onOpenDeposit}
        />
        <StatCard
          title="Active Numbers"
          value={activeOrders.length}
          subtitle="Waiting for SMS"
          icon={Radio}
          onClick={() => onNavigate('/orders')}
        />
        <StatCard
          title="SMS Received"
          value={userSms.length}
          subtitle="Total delivered"
          icon={MessageSquare}
          onClick={() => onNavigate('/sms')}
        />
        <StatCard
          title="Total Orders"
          value={userOrders.length}
          subtitle="All time"
          icon={Smartphone}
          onClick={() => onNavigate('/orders')}
        />
        <StatCard
          title="Completed"
          value={completedOrders.length}
          subtitle="Codes received"
          icon={CheckCircle2}
          onClick={() => onNavigate('/orders')}
        />
        <StatCard
          title="Refunded"
          value={failedOrExpired.length}
          subtitle="Cancelled or expired"
          icon={XCircle}
          onClick={() => onNavigate('/orders')}
        />
      </div>

      {/* Active Waiting Orders Table */}
      {activeOrders.length > 0 && (
        <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Clock className="w-4 h-4 text-sky-600 dark:text-sky-400" />
              <h2 className="text-sm font-semibold text-slate-950 dark:text-white">
                Active Numbers Awaiting SMS ({activeOrders.length})
              </h2>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('/orders')}
              className="text-xs font-semibold text-sky-600 dark:text-sky-400 hover:underline inline-flex items-center gap-1"
            >
              <span>Manage orders</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 dark:bg-slate-800/50 border-b border-slate-200 dark:border-slate-800 text-slate-500 font-semibold">
                <tr>
                  <th className="px-6 py-3">Service</th>
                  <th className="px-6 py-3">Country</th>
                  <th className="px-6 py-3">Number</th>
                  <th className="px-6 py-3">Status</th>
                  <th className="px-6 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {activeOrders.map(order => (
                  <tr key={order.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                    <td className="px-6 py-3 font-semibold text-slate-900 dark:text-white">{order.serviceName}</td>
                    <td className="px-6 py-3 text-slate-600 dark:text-slate-300">{order.countryFlag} {order.countryName}</td>
                    <td className="px-6 py-3 font-mono font-semibold text-slate-900 dark:text-white tabular-nums">{order.number}</td>
                    <td className="px-6 py-3 text-sky-700 dark:text-sky-400 font-medium">Waiting for code</td>
                    <td className="px-6 py-3 text-right">
                      <div className="inline-flex items-center gap-3">
                        <button
                          type="button"
                          onClick={() => {
                            store.forceDeliverDemoSMS(order.id);
                            onNavigate('/sms');
                          }}
                          className="text-xs font-semibold text-slate-900 dark:text-white hover:text-sky-600 dark:hover:text-sky-400 inline-flex items-center gap-1"
                        >
                          <Send className="w-3 h-3" />
                          <span>Deliver SMS</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => store.cancelOrder(order.id)}
                          className="text-xs font-medium text-rose-600 dark:text-rose-400 hover:underline"
                        >
                          Cancel
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* Main 2-Column Data Grid: Recent SMS & Recent Ledger */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6 items-start">
        {/* Recent SMS Table */}
        <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
            <h2 className="text-sm font-semibold text-slate-950 dark:text-white">Recent SMS Messages</h2>
            <button
              type="button"
              onClick={() => onNavigate('/sms')}
              className="text-xs font-semibold text-sky-600 dark:text-sky-400 hover:underline"
            >
              Open Inbox
            </button>
          </div>

          {userSms.length === 0 ? (
            <div className="px-6 py-14 text-center">
              <p className="text-sm text-slate-500">No verification messages received yet.</p>
              <button
                type="button"
                onClick={() => onNavigate('/numbers')}
                className="mt-4 px-4 py-2 rounded-lg bg-slate-900 dark:bg-white text-white dark:text-slate-950 text-xs font-semibold"
              >
                Order First Number
              </button>
            </div>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {userSms.slice(0, 5).map(sms => (
                <div key={sms.id} className="px-6 py-4 flex items-start justify-between gap-4 hover:bg-slate-50/60 dark:hover:bg-slate-800/40 transition-colors">
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-slate-900 dark:text-white">
                      {sms.countryFlag} {sms.serviceName} <span className="text-slate-400 font-normal">·</span>{' '}
                      <span className="font-mono text-slate-500 font-normal">{sms.phoneNumber}</span>
                    </div>
                    <p className="text-xs text-slate-600 dark:text-slate-300 mt-1 line-clamp-2">
                      {sms.fullMessage}
                    </p>
                    <div className="text-[11px] text-slate-400 mt-1 tabular-nums">
                      {new Date(sms.receivedAt).toLocaleString([], { dateStyle: 'short', timeStyle: 'short' })}
                    </div>
                  </div>
                  {sms.code && (
                    <div className="shrink-0 text-right">
                      <div className="font-mono font-bold text-sm text-slate-950 dark:text-white tabular-nums">
                        {sms.code}
                      </div>
                      <button
                        type="button"
                        onClick={() => handleCopy(sms.code, sms.id)}
                        className="mt-1 text-[11px] font-medium text-sky-600 dark:text-sky-400 hover:underline inline-flex items-center gap-1"
                      >
                        {copiedCode === sms.id ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                        <span>{copiedCode === sms.id ? 'Copied' : 'Copy'}</span>
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Recent Transactions Table */}
        <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
            <h2 className="text-sm font-semibold text-slate-950 dark:text-white">Recent Ledger Activity</h2>
            <button
              type="button"
              onClick={() => onNavigate('/wallet')}
              className="text-xs font-semibold text-sky-600 dark:text-sky-400 hover:underline"
            >
              View Wallet
            </button>
          </div>

          {userTx.length === 0 ? (
            <div className="px-6 py-14 text-center">
              <p className="text-sm text-slate-500">No ledger transactions recorded yet.</p>
              <button
                type="button"
                onClick={onOpenDeposit}
                className="mt-4 px-4 py-2 rounded-lg bg-slate-900 dark:bg-white text-white dark:text-slate-950 text-xs font-semibold"
              >
                Make First Deposit
              </button>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 dark:bg-slate-800/50 border-b border-slate-200 dark:border-slate-800 text-slate-500 font-semibold">
                  <tr>
                    <th className="px-6 py-3">Description</th>
                    <th className="px-6 py-3">Type</th>
                    <th className="px-6 py-3 text-right">Amount</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {userTx.slice(0, 6).map(tx => (
                    <tr key={tx.id} className="hover:bg-slate-50/60 dark:hover:bg-slate-800/40">
                      <td className="px-6 py-3">
                        <div className="font-medium text-slate-900 dark:text-white truncate max-w-[240px]">
                          {tx.description}
                        </div>
                        <div className="text-[11px] text-slate-400 tabular-nums">
                          {new Date(tx.date).toLocaleDateString()} · <span className="font-mono">{tx.id}</span>
                        </div>
                      </td>
                      <td className="px-6 py-3 text-slate-500 capitalize whitespace-nowrap">
                        {tx.type}
                      </td>
                      <td
                        className={`px-6 py-3 text-right font-mono font-semibold tabular-nums whitespace-nowrap ${
                          tx.amount >= 0 ? 'text-emerald-700 dark:text-emerald-400' : 'text-slate-900 dark:text-white'
                        }`}
                      >
                        {tx.amount >= 0 ? `+$${tx.amount.toFixed(2)}` : `-$${Math.abs(tx.amount).toFixed(2)}`}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>
    </div>
  );
};
