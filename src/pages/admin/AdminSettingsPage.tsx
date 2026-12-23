import React, { useState } from 'react';
import { useLaracell } from '../../hooks/useLaracell';
import {
  Settings,
  Save,
  CheckCircle2,
  AlertCircle,
  Globe,
  DollarSign,
  Percent,
  Mail,
  Shield,
  Activity,
} from 'lucide-react';

export const AdminSettingsPage: React.FC = () => {
  const { settings, currentUser, store } = useLaracell();

  const [siteName, setSiteName] = useState(settings.siteName);
  const [currency, setCurrency] = useState(settings.currency);
  const [minDeposit, setMinDeposit] = useState(settings.minDeposit);
  const [maxDeposit, setMaxDeposit] = useState(settings.maxDeposit);
  const [referralPercent, setReferralPercent] = useState(settings.referralCommissionPercent);
  const [supportEmail, setSupportEmail] = useState(settings.supportEmail);
  const [telegramSupport, setTelegramSupport] = useState(settings.telegramSupport);
  const [analyticsId, setAnalyticsId] = useState(settings.googleAnalyticsId);
  const [maintenanceMode, setMaintenanceMode] = useState(settings.maintenanceMode);
  const [orderTimeout, setOrderTimeout] = useState(settings.orderTimeoutMinutes);
  const [savedSuccess, setSavedSuccess] = useState(false);

  const currencyOptions = [
    { code: 'USD', symbol: '$', name: 'US Dollar (USD)' },
    { code: 'TZS', symbol: 'TSh', name: 'Tanzanian Shilling (TZS)' },
    { code: 'KES', symbol: 'KSh', name: 'Kenyan Shilling (KES)' },
    { code: 'UGX', symbol: 'USh', name: 'Ugandan Shilling (UGX)' },
    { code: 'NGN', symbol: '₦', name: 'Nigerian Naira (NGN)' },
    { code: 'GHS', symbol: 'GH₵', name: 'Ghanaian Cedi (GHS)' },
    { code: 'ZAR', symbol: 'R', name: 'South African Rand (ZAR)' },
    { code: 'EUR', symbol: '€', name: 'Euro (EUR)' },
  ];

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser) return;

    const currMeta = currencyOptions.find(c => c.code === currency) || currencyOptions[0];

    store.updateSettings(
      currentUser.id,
      {
        siteName,
        currency,
        currencySymbol: currMeta.symbol,
        minDeposit,
        maxDeposit,
        referralCommissionPercent: referralPercent,
        supportEmail,
        telegramSupport,
        googleAnalyticsId: analyticsId,
        maintenanceMode,
        orderTimeoutMinutes: orderTimeout,
      },
      'Updated global platform operational settings'
    );

    setSavedSuccess(true);
    setTimeout(() => setSavedSuccess(false), 2500);
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-black text-slate-900 dark:text-white">Platform Global Configuration</h1>
          <p className="text-xs text-slate-500 mt-1">
            Manage system-wide parameters, supported currencies, deposit constraints, and integrations.
          </p>
        </div>

        {savedSuccess && (
          <span className="text-xs font-bold text-emerald-600 flex items-center gap-1.5 animate-in fade-in">
            <CheckCircle2 className="w-4 h-4" />
            Configuration Saved &amp; Audited
          </span>
        )}
      </div>

      <form onSubmit={handleSave} className="space-y-6">
        {/* Core Identity & Brand */}
        <div className="bg-white dark:bg-slate-900 p-6 sm:p-8 rounded-3xl border border-slate-200 dark:border-slate-800 shadow-xs space-y-4">
          <h2 className="text-sm font-bold uppercase tracking-wider text-slate-400">
            Brand Identity &amp; Currencies
          </h2>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                Platform Name
              </label>
              <input
                type="text"
                value={siteName}
                onChange={e => setSiteName(e.target.value)}
                className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-medium focus:outline-hidden focus:border-purple-500"
                required
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                Default Currency System (Requirement 35)
              </label>
              <select
                value={currency}
                onChange={e => setCurrency(e.target.value)}
                className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-medium focus:outline-hidden focus:border-purple-500"
              >
                {currencyOptions.map(c => (
                  <option key={c.code} value={c.code}>
                    {c.name} ({c.symbol})
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>

        {/* Deposit & Wallet Constraints */}
        <div className="bg-white dark:bg-slate-900 p-6 sm:p-8 rounded-3xl border border-slate-200 dark:border-slate-800 shadow-xs space-y-4">
          <h2 className="text-sm font-bold uppercase tracking-wider text-slate-400">
            Financial &amp; Commission Constraints
          </h2>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                Minimum Deposit ($)
              </label>
              <input
                type="number"
                step="0.01"
                value={minDeposit}
                onChange={e => setMinDeposit(parseFloat(e.target.value) || 0)}
                className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-mono font-bold"
                required
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                Maximum Deposit ($)
              </label>
              <input
                type="number"
                step="0.01"
                value={maxDeposit}
                onChange={e => setMaxDeposit(parseFloat(e.target.value) || 0)}
                className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-mono font-bold"
                required
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                Referral Partner Commission (%)
              </label>
              <input
                type="number"
                value={referralPercent}
                onChange={e => setReferralPercent(parseFloat(e.target.value) || 0)}
                className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-mono font-bold"
                required
              />
            </div>
          </div>
        </div>

        {/* Support, Maintenance & Analytics */}
        <div className="bg-white dark:bg-slate-900 p-6 sm:p-8 rounded-3xl border border-slate-200 dark:border-slate-800 shadow-xs space-y-4">
          <h2 className="text-sm font-bold uppercase tracking-wider text-slate-400">
            Operations &amp; Telemetry
          </h2>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                Official Support Email
              </label>
              <input
                type="email"
                value={supportEmail}
                onChange={e => setSupportEmail(e.target.value)}
                className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-medium"
                required
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                Telegram Support Handle
              </label>
              <input
                type="text"
                value={telegramSupport}
                onChange={e => setTelegramSupport(e.target.value)}
                className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-medium"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                Google Analytics Measurement ID
              </label>
              <input
                type="text"
                value={analyticsId}
                onChange={e => setAnalyticsId(e.target.value)}
                placeholder="G-XXXXXXXXXX"
                className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-mono"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                SMS Holding Timeout (Minutes)
              </label>
              <input
                type="number"
                value={orderTimeout}
                onChange={e => setOrderTimeout(parseInt(e.target.value) || 20)}
                className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-mono font-bold"
                required
              />
            </div>
          </div>

          <div className="pt-2 flex items-center gap-3">
            <input
              type="checkbox"
              id="maintenanceToggle"
              checked={maintenanceMode}
              onChange={e => setMaintenanceMode(e.target.checked)}
              className="w-4 h-4 rounded-md text-purple-600 focus:ring-purple-500"
            />
            <label htmlFor="maintenanceToggle" className="text-xs font-bold text-slate-700 dark:text-slate-300 cursor-pointer">
              Maintenance Mode (Suspends customer line ordering temporarily)
            </label>
          </div>
        </div>

        <div className="text-right">
          <button
            type="submit"
            className="px-6 py-3 rounded-xl bg-purple-600 hover:bg-purple-700 text-white font-bold text-xs shadow-md transition-colors inline-flex items-center gap-2"
          >
            <Save className="w-4 h-4" />
            <span>Save Global Settings</span>
          </button>
        </div>
      </form>
    </div>
  );
};
