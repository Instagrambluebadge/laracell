import React, { useState } from 'react';
import { useLaracell } from '../../hooks/useLaracell';
import { Modal } from '../../components/common/Modal';
import { TransactionType } from '../../types';
import {
  Wallet,
  PlusCircle,
  ArrowUpRight,
  ArrowDownLeft,
  RefreshCw,
  Search,
  Filter,
  CheckCircle2,
  Clock,
  AlertCircle,
  Landmark,
  Smartphone,
  CreditCard,
  Coins,
} from 'lucide-react';

interface WalletPageProps {
  onOpenDeposit: () => void;
}

export const WalletPage: React.FC<WalletPageProps> = ({ onOpenDeposit }) => {
  const { currentUser, transactions, store } = useLaracell();
  const [filterType, setFilterType] = useState<string>('all');
  const [search, setSearch] = useState<string>('');

  // Withdraw Modal State
  const [withdrawModalOpen, setWithdrawModalOpen] = useState(false);
  const [withdrawAmount, setWithdrawAmount] = useState<number>(10);
  const [withdrawMethod, setWithdrawMethod] = useState<'mobile_money' | 'crypto' | 'bank'>('mobile_money');
  const [withdrawDestination, setWithdrawDestination] = useState<string>('');
  const [withdrawMsg, setWithdrawMsg] = useState<string | null>(null);

  if (!currentUser) return null;

  const userTransactions = transactions.filter(t => t.userId === currentUser.id);

  const filteredTx = userTransactions.filter(tx => {
    const matchType = filterType === 'all' || tx.type === filterType;
    const matchSearch =
      tx.description.toLowerCase().includes(search.toLowerCase()) ||
      tx.id.toLowerCase().includes(search.toLowerCase());
    return matchType && matchSearch;
  });

  const handleWithdrawSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (withdrawAmount > currentUser.balance) {
      setWithdrawMsg('Requested withdrawal exceeds current available balance.');
      return;
    }
    if (withdrawAmount <= 0) {
      setWithdrawMsg('Invalid withdrawal amount.');
      return;
    }

    // Submit withdrawal request
    store.adminAdjustBalance(
      currentUser.role === 'admin' ? currentUser.id : 'user_trent_admin',
      currentUser.id,
      -withdrawAmount,
      `User withdrawal request to ${withdrawDestination} (${withdrawMethod})`
    );

    setWithdrawMsg(`Withdrawal request of $${withdrawAmount.toFixed(2)} submitted successfully. Funds queued for payout.`);
    setTimeout(() => {
      setWithdrawModalOpen(false);
      setWithdrawMsg(null);
    }, 2000);
  };

  const getTypeBadge = (type: TransactionType) => {
    switch (type) {
      case 'deposit':
        return (
          <span className="px-2 py-0.5 rounded-full bg-emerald-50 dark:bg-emerald-950 text-emerald-600 dark:text-emerald-400 font-bold text-[10px]">
            Deposit
          </span>
        );
      case 'purchase':
        return (
          <span className="px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-bold text-[10px]">
            Purchase
          </span>
        );
      case 'refund':
        return (
          <span className="px-2 py-0.5 rounded-full bg-sky-50 dark:bg-sky-950 text-sky-600 dark:text-sky-400 font-bold text-[10px]">
            Refund
          </span>
        );
      case 'bonus':
        return (
          <span className="px-2 py-0.5 rounded-full bg-purple-50 dark:bg-purple-950 text-purple-600 dark:text-purple-400 font-bold text-[10px]">
            Bonus / Comm
          </span>
        );
      case 'adjustment':
        return (
          <span className="px-2 py-0.5 rounded-full bg-amber-50 dark:bg-amber-950 text-amber-600 dark:text-amber-400 font-bold text-[10px]">
            Adjustment
          </span>
        );
      case 'withdrawal':
        return (
          <span className="px-2 py-0.5 rounded-full bg-rose-50 dark:bg-rose-950 text-rose-600 dark:text-rose-400 font-bold text-[10px]">
            Withdrawal
          </span>
        );
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      {/* Wallet Balance Hero Card */}
      <div className="bg-gradient-to-br from-slate-900 via-slate-900 to-sky-950 text-white rounded-3xl p-6 sm:p-8 border border-slate-800 shadow-xl flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div>
          <span className="text-xs font-bold uppercase tracking-wider text-sky-400">
            Available Account Balance
          </span>
          <div className="text-4xl sm:text-5xl font-black mt-2 font-mono tracking-tight">
            ${currentUser.balance.toFixed(2)}
            <span className="text-sm font-normal text-slate-400 ml-2">USD</span>
          </div>
          <p className="text-xs text-slate-400 mt-2">
            Wallet ID: <span className="font-mono text-slate-300">wal_{currentUser.id}</span> &bull; Currency: USD ($) &bull; Auto-deduct for number rentals
          </p>
        </div>

        {/* Buttons (Per Requirement 10: Add Funds, Withdraw, Transaction History) */}
        <div className="flex flex-wrap items-center gap-3">
          <button
            onClick={onOpenDeposit}
            className="px-6 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs shadow-md transition-colors flex items-center gap-2"
          >
            <PlusCircle className="w-4 h-4" />
            <span>Add Funds (Deposit)</span>
          </button>

          <button
            onClick={() => setWithdrawModalOpen(true)}
            className="px-6 py-3 rounded-xl bg-slate-800 hover:bg-slate-700 text-white font-bold text-xs border border-slate-700 transition-colors flex items-center gap-2"
          >
            <ArrowUpRight className="w-4 h-4 text-sky-400" />
            <span>Withdraw Balance</span>
          </button>
        </div>
      </div>

      {/* Transactions Section */}
      <div className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="text-xl font-bold text-slate-900 dark:text-white">Transaction History</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Immutable ledger of deposits, virtual number purchases, refunds, and adjustments.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <div className="relative w-full sm:w-64">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={e => setSearch(e.target.value)}
                placeholder="Search transactions..."
                className="w-full pl-9 pr-3.5 py-1.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl text-xs font-medium focus:outline-hidden focus:border-sky-500"
              />
            </div>
          </div>
        </div>

        {/* Filter Pills */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
          {['all', 'deposit', 'purchase', 'refund', 'bonus', 'adjustment'].map(type => (
            <button
              key={type}
              onClick={() => setFilterType(type)}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold capitalize whitespace-nowrap transition-colors ${
                filterType === type
                  ? 'bg-sky-600 text-white shadow-xs'
                  : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 hover:border-slate-300'
              }`}
            >
              {type === 'all' ? 'All Ledger Entries' : type}
            </button>
          ))}
        </div>

        {/* Transactions Table (Per Requirement 10: ID, User, Amount, Type, Status, Date, Description) */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl shadow-xs overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 dark:bg-slate-800/60 border-b border-slate-200 dark:border-slate-800 text-slate-500 font-bold uppercase tracking-wider">
                <tr>
                  <th className="px-6 py-4">Transaction ID</th>
                  <th className="px-6 py-4">Type</th>
                  <th className="px-6 py-4">Description</th>
                  <th className="px-6 py-4">Amount</th>
                  <th className="px-6 py-4">Status</th>
                  <th className="px-6 py-4 text-right">Date &amp; Time</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {filteredTx.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-6 py-12 text-center text-slate-400">
                      No matching transactions found.
                    </td>
                  </tr>
                ) : (
                  filteredTx.map(tx => (
                    <tr key={tx.id} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/40 transition-colors">
                      <td className="px-6 py-4 font-mono font-bold text-slate-900 dark:text-white">
                        {tx.id}
                      </td>
                      <td className="px-6 py-4">
                        {getTypeBadge(tx.type)}
                      </td>
                      <td className="px-6 py-4 font-medium text-slate-700 dark:text-slate-300 max-w-sm">
                        {tx.description}
                      </td>
                      <td className="px-6 py-4 font-mono font-bold text-sm">
                        <span
                          className={
                            tx.amount >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-slate-900 dark:text-white'
                          }
                        >
                          {tx.amount >= 0 ? `+${tx.amount.toFixed(2)}` : tx.amount.toFixed(2)} {tx.currency}
                        </span>
                      </td>
                      <td className="px-6 py-4">
                        <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-600 dark:text-emerald-400">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          Completed
                        </span>
                      </td>
                      <td className="px-6 py-4 text-right text-slate-500 whitespace-nowrap">
                        {new Date(tx.date).toLocaleDateString()}{' '}
                        <span className="text-[10px] text-slate-400">
                          {new Date(tx.date).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                        </span>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Withdraw Modal */}
      {withdrawModalOpen && (
        <Modal
          isOpen={withdrawModalOpen}
          onClose={() => setWithdrawModalOpen(false)}
          title="Withdraw Account Balance"
          subtitle="Submit request to return unused funds to your account"
          maxWidth="md"
        >
          <form onSubmit={handleWithdrawSubmit} className="space-y-4">
            {withdrawMsg && (
              <div className="p-3.5 rounded-xl bg-sky-50 dark:bg-sky-950/40 border border-sky-200 dark:border-sky-800 text-sky-800 dark:text-sky-200 text-xs flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 shrink-0 text-sky-600" />
                <span>{withdrawMsg}</span>
              </div>
            )}

            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                Withdrawal Amount ($ USD)
              </label>
              <input
                type="number"
                min="5"
                max={currentUser.balance}
                step="0.01"
                value={withdrawAmount}
                onChange={e => setWithdrawAmount(parseFloat(e.target.value) || 0)}
                className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-bold font-mono focus:outline-hidden focus:border-sky-500"
                required
              />
              <p className="text-[11px] text-slate-400 mt-1">
                Available to withdraw: ${currentUser.balance.toFixed(2)} USD
              </p>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                Payout Channel
              </label>
              <select
                value={withdrawMethod}
                onChange={e => setWithdrawMethod(e.target.value as any)}
                className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-medium focus:outline-hidden focus:border-sky-500"
              >
                <option value="mobile_money">Mobile Money (M-Pesa / Tigo / Airtel / MTN)</option>
                <option value="crypto">Cryptocurrency (USDT TRC-20)</option>
                <option value="bank">Bank Transfer (SWIFT / Wire)</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                Destination Account / Wallet Address
              </label>
              <input
                type="text"
                value={withdrawDestination}
                onChange={e => setWithdrawDestination(e.target.value)}
                placeholder={
                  withdrawMethod === 'mobile_money'
                    ? '+255 7XX XXX XXX'
                    : withdrawMethod === 'crypto'
                    ? 'TRC-20 Address'
                    : 'IBAN / Bank Account Details'
                }
                className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-medium focus:outline-hidden focus:border-sky-500"
                required
              />
            </div>

            <button
              type="submit"
              disabled={withdrawAmount > currentUser.balance || withdrawAmount <= 0}
              className="w-full py-3 rounded-xl bg-sky-600 hover:bg-sky-700 disabled:bg-slate-400 text-white font-bold text-xs shadow-md transition-colors"
            >
              Submit Withdrawal Request (${withdrawAmount.toFixed(2)})
            </button>
          </form>
        </Modal>
      )}
    </div>
  );
};
