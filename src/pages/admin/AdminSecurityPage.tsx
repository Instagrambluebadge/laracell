import React, { useEffect, useState } from 'react';
import { apiRequest } from '../../services/api/apiClient';
import {
  ShieldAlert,
  ShieldCheck,
  Ban,
  RefreshCw,
  CheckCircle2,
  AlertCircle,
  Lock,
  Save,
} from 'lucide-react';

export const AdminSecurityPage: React.FC = () => {
  const [data, setData] = useState<any | null>(null);
  const [settingsDraft, setSettingsDraft] = useState<any | null>(null);
  const [blockIpInput, setBlockIpInput] = useState('');
  const [blockReasonInput, setBlockReasonInput] = useState('');
  const [reauthPassword, setReauthPassword] = useState('');
  const [reauthTotp, setReauthTotp] = useState('');
  const [showReauthModal, setShowReauthModal] = useState(false);
  const [message, setMessage] = useState<{ text: string; type: 'success' | 'error' } | null>(null);

  const loadOverview = async () => {
    try {
      const res = await apiRequest<any>('/admin/security/overview');
      setData(res);
      setSettingsDraft(res.securitySettings);
    } catch (err: any) {
      setMessage({ text: err.message || 'Unable to load security console.', type: 'error' });
    }
  };

  useEffect(() => {
    void loadOverview();
  }, []);

  const flash = (text: string, type: 'success' | 'error') => {
    setMessage({ text, type });
    setTimeout(() => setMessage(null), 5000);
  };

  const handleResolveEvent = async (id: string) => {
    try {
      await apiRequest(`/admin/security/events/${encodeURIComponent(id)}/resolve`, { method: 'POST' });
      await loadOverview();
      flash('Security alert marked as resolved.', 'success');
    } catch (err: any) {
      flash(err.message || 'Failed to resolve event.', 'error');
    }
  };

  const handleBlockIp = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiRequest('/admin/security/blocked-ips', {
        method: 'POST',
        body: {
          ipAddress: blockIpInput.trim(),
          reason: blockReasonInput.trim() || 'Blocked via Admin Security Console',
          ttlHours: 24,
        },
      });
      setBlockIpInput('');
      setBlockReasonInput('');
      await loadOverview();
      flash('IP address blocked for 24 hours.', 'success');
    } catch (err: any) {
      flash(err.message || 'Could not block IP.', 'error');
    }
  };

  const handleUnblockIp = async (ip: string) => {
    try {
      await apiRequest(`/admin/security/blocked-ips/${encodeURIComponent(ip)}`, { method: 'DELETE' });
      await loadOverview();
      flash(`Unblocked ${ip}.`, 'success');
    } catch (err: any) {
      flash(err.message || 'Could not unblock IP.', 'error');
    }
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiRequest('/admin/security/settings', {
        method: 'PATCH',
        body: settingsDraft,
      });
      await loadOverview();
      flash('Security settings updated and recorded in the immutable audit log.', 'success');
    } catch (err: any) {
      if (err.code === 'REAUTH_REQUIRED') {
        setShowReauthModal(true);
      } else {
        flash(err.message || 'Failed to update security settings.', 'error');
      }
    }
  };

  const handleReauthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiRequest('/auth/reauth', {
        method: 'POST',
        body: { password: reauthPassword, totpCode: reauthTotp },
      });
      setShowReauthModal(false);
      setReauthPassword('');
      setReauthTotp('');
      await apiRequest('/admin/security/settings', { method: 'PATCH', body: settingsDraft });
      await loadOverview();
      flash('Re-authenticated and saved security settings.', 'success');
    } catch (err: any) {
      flash(err.message || 'Re-authentication failed.', 'error');
    }
  };

  if (!data) {
    return (
      <div className="p-8 text-sm text-slate-500">
        {message?.text || 'Loading security telemetry...'}
      </div>
    );
  }

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white tracking-tight">
            Security Monitoring &amp; Settings
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            Monitor suspicious logins, password-reset limits, webhook integrity, blocked IPs, and configure anti-abuse policies.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void loadOverview()}
          className="px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold flex items-center gap-1.5 self-start hover:bg-slate-50 dark:hover:bg-slate-800"
        >
          <RefreshCw className="w-3.5 h-3.5" /> Refresh
        </button>
      </div>

      {message && (
        <div
          className={`p-3.5 rounded-xl text-xs flex items-center gap-2 border ${
            message.type === 'success'
              ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 text-emerald-800 dark:text-emerald-200'
              : 'bg-rose-50 dark:bg-rose-950/40 border-rose-200 text-rose-800 dark:text-rose-200'
          }`}
        >
          {message.type === 'success' ? <CheckCircle2 className="w-4 h-4" /> : <AlertCircle className="w-4 h-4" />}
          <span>{message.text}</span>
        </div>
      )}

      {/* Summary KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
        {[
          { label: 'Failed Logins (24h)', value: data.summary.failedLogins24h, tone: 'text-rose-600' },
          { label: 'Open Security Alerts', value: data.summary.suspiciousEventsOpen, tone: 'text-amber-600' },
          { label: 'Blocked IPs', value: data.summary.blockedIpsCount, tone: 'text-slate-900 dark:text-white' },
          { label: 'Reset Limits Triggered', value: data.summary.passwordResetBlocks, tone: 'text-sky-600' },
          { label: 'Webhook Alerts', value: data.summary.webhookAlerts, tone: 'text-rose-600' },
        ].map(k => (
          <div key={k.label} className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4">
            <div className="text-[11px] font-semibold text-slate-500">{k.label}</div>
            <div className={`text-2xl font-bold font-mono tabular-nums mt-1 ${k.tone}`}>{k.value}</div>
          </div>
        ))}
      </div>

      {/* Security Alerts Feed */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center gap-2">
          <ShieldAlert className="w-4 h-4 text-rose-600" />
          <h2 className="text-sm font-bold text-slate-900 dark:text-white">Security Events &amp; Alerts</h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 dark:bg-slate-800/60 text-slate-500 font-semibold">
              <tr>
                <th className="px-5 py-3">Time</th>
                <th className="px-5 py-3">Severity</th>
                <th className="px-5 py-3">Type</th>
                <th className="px-5 py-3">IP</th>
                <th className="px-5 py-3">Summary</th>
                <th className="px-5 py-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {data.events.map((ev: any) => (
                <tr key={ev.id}>
                  <td className="px-5 py-3 whitespace-nowrap text-slate-500">{new Date(ev.createdAt).toLocaleString()}</td>
                  <td className="px-5 py-3 font-bold uppercase text-[11px]">
                    <span className={
                      ev.severity === 'critical' ? 'text-rose-600' :
                      ev.severity === 'high' ? 'text-amber-600' :
                      'text-slate-600 dark:text-slate-400'
                    }>
                      {ev.severity}
                    </span>
                  </td>
                  <td className="px-5 py-3 font-mono text-[11px]">{ev.eventType}</td>
                  <td className="px-5 py-3 font-mono">{ev.ipAddress || '—'}</td>
                  <td className="px-5 py-3 max-w-md">{ev.summary}</td>
                  <td className="px-5 py-3 text-right">
                    {ev.resolved ? (
                      <span className="text-emerald-600 font-semibold">Resolved</span>
                    ) : (
                      <button
                        type="button"
                        onClick={() => handleResolveEvent(ev.id)}
                        className="text-sky-600 hover:underline font-semibold"
                      >
                        Resolve
                      </button>
                    )}
                  </td>
                </tr>
              ))}
              {data.events.length === 0 && (
                <tr>
                  <td colSpan={6} className="px-5 py-6 text-center text-slate-500">No security events recorded.</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Blocked IP Management */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4">
        <div className="flex items-center gap-2">
          <Ban className="w-4 h-4 text-rose-600" />
          <h2 className="text-sm font-bold text-slate-900 dark:text-white">Blocked IP Addresses</h2>
        </div>
        <form onSubmit={handleBlockIp} className="flex flex-col sm:flex-row gap-3">
          <input
            type="text"
            value={blockIpInput}
            onChange={e => setBlockIpInput(e.target.value)}
            placeholder="IP address (e.g. 203.0.113.42)"
            className="px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-xs font-mono sm:w-56"
            required
          />
          <input
            type="text"
            value={blockReasonInput}
            onChange={e => setBlockReasonInput(e.target.value)}
            placeholder="Reason for blocking"
            className="flex-1 px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-xs"
          />
          <button type="submit" className="px-4 py-2 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold">
            Block IP (24h)
          </button>
        </form>
        <div className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
          {data.blockedIps.map((b: any) => (
            <div key={b.id} className="py-2.5 flex items-center justify-between gap-4">
              <div>
                <span className="font-mono font-bold text-slate-900 dark:text-white">{b.ipAddress}</span>
                <span className="text-slate-500 ml-3">{b.reason}</span>
              </div>
              <button type="button" onClick={() => handleUnblockIp(b.ipAddress)} className="text-sky-600 hover:underline font-semibold">
                Unblock
              </button>
            </div>
          ))}
          {data.blockedIps.length === 0 && <p className="text-slate-500 py-2">No IP addresses are currently blocked.</p>}
        </div>
      </div>

      {/* Configurable Security Policy Settings */}
      {settingsDraft && (
        <form onSubmit={handleSaveSettings} className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-emerald-600" />
              <h2 className="text-sm font-bold text-slate-900 dark:text-white">Security Policy Settings</h2>
            </div>
            <button type="submit" className="px-4 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 dark:bg-white dark:text-slate-950 text-white text-xs font-semibold flex items-center gap-1.5">
              <Save className="w-3.5 h-3.5" /> Save Policy
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 text-xs">
            {[
              { key: 'passwordResetMaxRequests', label: 'Max Password Resets / Window' },
              { key: 'passwordResetWindowHours', label: 'Reset Window (Hours)' },
              { key: 'passwordResetTokenMinutes', label: 'Reset Token Expiry (Minutes)' },
              { key: 'loginMaxFailedAttempts', label: 'Failed Login Limit' },
              { key: 'loginThrottleMinutes', label: 'Login Throttle Duration (Min)' },
              { key: 'sessionTtlHours', label: 'Session Duration (Hours)' },
              { key: 'sessionIdleTimeoutMinutes', label: 'Idle Session Timeout (Min)' },
              { key: 'apiRateLimitPerMinute', label: 'API Rate Limit (/min/IP)' },
              { key: 'smsPurchaseRateLimitPerMinute', label: 'SMS Purchase Limit (/min/User)' },
              { key: 'registrationRateLimitPerHour', label: 'Registration Limit (/hr/IP)' },
              { key: 'largeWithdrawalReviewThresholdUsd', label: 'Withdrawal Review Threshold ($)' },
              { key: 'largeDepositAlertThresholdUsd', label: 'Deposit Alert Threshold ($)' },
            ].map(field => (
              <label key={field.key} className="block space-y-1">
                <span className="font-semibold text-slate-600 dark:text-slate-400">{field.label}</span>
                <input
                  type="number"
                  value={settingsDraft[field.key]}
                  onChange={e => setSettingsDraft({ ...settingsDraft, [field.key]: Number(e.target.value) })}
                  className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg font-mono"
                />
              </label>
            ))}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 pt-2 text-xs">
            {[
              { key: 'requireAdminMfa', label: 'Require Admin 2FA' },
              { key: 'registrationEnabled', label: 'Allow New Registrations' },
              { key: 'blockDisposableEmails', label: 'Block Disposable Emails' },
              { key: 'captchaEnabled', label: 'Enable CAPTCHA' },
              { key: 'securityNotificationsEnabled', label: 'Security Email Alerts' },
            ].map(toggle => (
              <label key={toggle.key} className="flex items-center gap-2 p-2.5 rounded-lg border border-slate-200 dark:border-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={Boolean(settingsDraft[toggle.key])}
                  onChange={e => setSettingsDraft({ ...settingsDraft, [toggle.key]: e.target.checked })}
                />
                <span className="font-medium text-slate-700 dark:text-slate-300">{toggle.label}</span>
              </label>
            ))}
          </div>
        </form>
      )}

      {/* Re-authentication Modal for sensitive policy updates */}
      {showReauthModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4">
          <form onSubmit={handleReauthSubmit} className="w-full max-w-sm bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-6 space-y-4">
            <div className="flex items-center gap-2">
              <Lock className="w-4 h-4 text-sky-600" />
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">Confirm Identity</h3>
            </div>
            <p className="text-xs text-slate-500">Re-enter your password and 2FA code to save security policy changes.</p>
            <input
              type="password"
              value={reauthPassword}
              onChange={e => setReauthPassword(e.target.value)}
              placeholder="Current password"
              className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-xs"
              required
            />
            <input
              type="text"
              value={reauthTotp}
              onChange={e => setReauthTotp(e.target.value)}
              placeholder="6-digit authenticator code"
              className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-xs font-mono"
            />
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setShowReauthModal(false)} className="px-3 py-2 text-xs text-slate-500">Cancel</button>
              <button type="submit" className="px-4 py-2 rounded-lg bg-slate-900 text-white text-xs font-semibold">Verify &amp; Save</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
