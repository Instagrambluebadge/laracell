import React, { useState } from 'react';
import { useLaracell } from '../../hooks/useLaracell';
import { StatCard } from '../../components/common/StatCard';
import {
  Users,
  Copy,
  Check,
  Percent,
  Coins,
  ArrowRight,
  Share2,
  CheckCircle2,
} from 'lucide-react';

export const ReferralPage: React.FC = () => {
  const { currentUser, settings, users } = useLaracell();
  const [copiedLink, setCopiedLink] = useState(false);
  const [copiedCode, setCopiedCode] = useState(false);

  if (!currentUser) return null;

  const referralLink = `https://laracell.com/register?ref=${currentUser.referralCode}`;
  const referredUsers = users.filter(u => u.referredBy === currentUser.referralCode);

  const handleCopyLink = () => {
    navigator.clipboard.writeText(referralLink);
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 2000);
  };

  const handleCopyCode = () => {
    navigator.clipboard.writeText(currentUser.referralCode);
    setCopiedCode(true);
    setTimeout(() => setCopiedCode(false), 2000);
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      {/* Header */}
      <div>
        <span className="text-xs font-bold uppercase tracking-wider text-sky-600 dark:text-sky-400">
          Partner Program
        </span>
        <h1 className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-white mt-1">
          Refer Friends &amp; Earn {settings.referralCommissionPercent}% Commission
        </h1>
        <p className="text-xs sm:text-sm text-slate-500 mt-1">
          Share your custom Laracell link and receive automated bonus credits on every deposit made by your referrals.
        </p>
      </div>

      {/* Metrics */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <StatCard
          title="Total Referrals"
          value={currentUser.referralCount}
          subtitle="Signed Up via Link"
          icon={Users}
          color="sky"
        />
        <StatCard
          title="Commission Rate"
          value={`${settings.referralCommissionPercent}%`}
          subtitle="On Every Deposit"
          icon={Percent}
          color="violet"
        />
        <StatCard
          title="Referral Earnings"
          value={`$${currentUser.referralEarnings.toFixed(2)}`}
          subtitle="Credited to Balance"
          icon={Coins}
          color="emerald"
        />
      </div>

      {/* Referral Link & Code Box */}
      <div className="bg-white dark:bg-slate-900 p-6 sm:p-8 rounded-3xl border border-slate-200 dark:border-slate-800 shadow-xs space-y-6">
        <h2 className="text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2">
          <Share2 className="w-5 h-5 text-sky-600 dark:text-sky-400" />
          Your Unique Referral Assets
        </h2>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {/* Link */}
          <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/80 space-y-2">
            <span className="text-xs font-bold text-slate-700 dark:text-slate-300">
              Personal Referral Registration Link
            </span>
            <div className="flex items-center gap-2">
              <input
                type="text"
                readOnly
                value={referralLink}
                className="w-full px-3 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-mono select-all text-slate-800 dark:text-slate-200"
              />
              <button
                onClick={handleCopyLink}
                className="px-3 py-2 bg-sky-600 hover:bg-sky-700 text-white rounded-xl text-xs font-bold flex items-center gap-1 shadow-xs transition-colors shrink-0"
              >
                {copiedLink ? <Check className="w-4 h-4 text-emerald-300" /> : <Copy className="w-4 h-4" />}
                <span>{copiedLink ? 'Copied!' : 'Copy'}</span>
              </button>
            </div>
          </div>

          {/* Referral Code */}
          <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/80 space-y-2">
            <span className="text-xs font-bold text-slate-700 dark:text-slate-300">
              Personal Promo / Referral Code
            </span>
            <div className="flex items-center gap-2">
              <input
                type="text"
                readOnly
                value={currentUser.referralCode}
                className="w-full px-3 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-mono font-bold select-all text-slate-800 dark:text-slate-200"
              />
              <button
                onClick={handleCopyCode}
                className="px-3 py-2 bg-slate-800 hover:bg-slate-700 text-white rounded-xl text-xs font-bold flex items-center gap-1 transition-colors shrink-0"
              >
                {copiedCode ? <Check className="w-4 h-4 text-emerald-400" /> : <Copy className="w-4 h-4" />}
                <span>{copiedCode ? 'Copied!' : 'Copy Code'}</span>
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Referred Users Table */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl shadow-xs overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-100 dark:border-slate-800 font-bold text-sm text-slate-900 dark:text-white">
          Referred Users ({referredUsers.length})
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 dark:bg-slate-800/60 border-b border-slate-200 dark:border-slate-800 text-slate-500 font-bold uppercase tracking-wider">
              <tr>
                <th className="px-6 py-3.5">User</th>
                <th className="px-6 py-3.5">Registered Date</th>
                <th className="px-6 py-3.5">Status</th>
                <th className="px-6 py-3.5 text-right">Commission Earned</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {referredUsers.length === 0 ? (
                <tr>
                  <td colSpan={4} className="px-6 py-8 text-center text-slate-400">
                    No users have signed up with your referral link yet. Share your link above to start earning!
                  </td>
                </tr>
              ) : (
                referredUsers.map(u => (
                  <tr key={u.id} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/40">
                    <td className="px-6 py-3.5 font-bold text-slate-900 dark:text-white">
                      {u.fullName} <span className="text-slate-400 font-normal">({u.email.replace(/(.{3})(.*)(@.*)/, '$1***$3')})</span>
                    </td>
                    <td className="px-6 py-3.5 text-slate-500">
                      {new Date(u.createdAt).toLocaleDateString()}
                    </td>
                    <td className="px-6 py-3.5">
                      <span className="px-2 py-0.5 rounded-full bg-emerald-50 dark:bg-emerald-950 text-emerald-600 font-semibold text-[10px]">
                        Active
                      </span>
                    </td>
                    <td className="px-6 py-3.5 text-right font-mono font-bold text-emerald-600 dark:text-emerald-400">
                      +${(u.balance * 0.1).toFixed(2)} USD
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
