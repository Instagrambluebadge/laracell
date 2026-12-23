import React, { useEffect, useState } from 'react';
import { useLaracell } from '../../hooks/useLaracell';
import { apiRequest } from '../../services/api/apiClient';
import {
  User as UserIcon,
  Shield,
  Lock,
  CheckCircle2,
  AlertCircle,
  Eye,
  EyeOff,
  Smartphone,
  ShieldCheck,
  Trash2,
  LogOut,
  Mail,
  History,
} from 'lucide-react';

interface ProfilePageProps {
  onNavigate: (route: string) => void;
}

export const ProfilePage: React.FC<ProfilePageProps> = ({ onNavigate }) => {
  const { currentUser, store, isAdmin, mfaEnrollmentRequired } = useLaracell();
  const [activeTab, setActiveTab] = useState<'security' | 'password' | 'sessions' | 'profile'>(
    mfaEnrollmentRequired ? 'security' : 'security'
  );

  // Profile state
  const [fullName, setFullName] = useState(currentUser?.fullName || '');
  const [phone, setPhone] = useState(currentUser?.phone || '');

  // Password change state
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');
  const [showCurrentPass, setShowCurrentPass] = useState(false);
  const [showNewPass, setShowNewPass] = useState(false);

  // TOTP 2FA enrollment state
  const [mfaSetup, setMfaSetup] = useState<{ secret: string; qrCodeDataUrl: string } | null>(null);
  const [totpCode, setTotpCode] = useState('');
  const [recoveryCodes, setRecoveryCodes] = useState<string[] | null>(null);
  const [disablePassword, setDisablePassword] = useState('');

  // Sessions & login history state
  const [sessions, setSessions] = useState<any[]>([]);
  const [loginHistory, setLoginHistory] = useState<any[]>([]);

  // Account deletion request
  const [deleteReason, setDeleteReason] = useState('');
  const [message, setMessage] = useState<{ text: string; type: 'success' | 'error' } | null>(null);

  useEffect(() => {
    if (!currentUser) return;
    if (activeTab === 'sessions') {
      void loadSecurityActivity();
    }
  }, [activeTab, currentUser]);

  const loadSecurityActivity = async () => {
    try {
      const [sesRes, logRes] = await Promise.all([
        apiRequest<{ sessions: any[] }>('/auth/sessions'),
        apiRequest<{ history: any[] }>('/auth/login-activity'),
      ]);
      setSessions(sesRes.sessions || []);
      setLoginHistory(logRes.history || []);
    } catch {
      // ignore transient error
    }
  };

  if (!currentUser) return null;

  const notify = (text: string, type: 'success' | 'error') => {
    setMessage({ text, type });
    setTimeout(() => setMessage(null), 5000);
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newPassword !== confirmNewPassword) {
      return notify('New passwords do not match.', 'error');
    }
    const res = await store.changePassword(currentUser.id, currentPassword, newPassword);
    if (res.success) {
      setCurrentPassword('');
      setNewPassword('');
      setConfirmNewPassword('');
      notify('Password updated. All other active device sessions have been signed out.', 'success');
    } else {
      notify(res.error || 'Failed to change password.', 'error');
    }
  };

  const handleStartMfaSetup = async () => {
    try {
      const res = await apiRequest<{ secret: string; qrCodeDataUrl: string }>('/auth/mfa/setup', { method: 'POST' });
      setMfaSetup(res);
      setRecoveryCodes(null);
      setTotpCode('');
    } catch (err: any) {
      notify(err.message || 'Unable to start 2FA setup.', 'error');
    }
  };

  const handleEnableMfa = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await apiRequest<{ recoveryCodes: string[]; message: string }>('/auth/mfa/verify-enable', {
        method: 'POST',
        body: { code: totpCode.trim() },
      });
      setRecoveryCodes(res.recoveryCodes);
      setMfaSetup(null);
      setTotpCode('');
      await store.bootstrapSession();
      notify(res.message, 'success');
    } catch (err: any) {
      notify(err.message || 'Invalid authenticator code.', 'error');
    }
  };

  const handleDisableMfa = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await apiRequest<{ message: string }>('/auth/mfa/disable', {
        method: 'POST',
        body: { password: disablePassword },
      });
      setDisablePassword('');
      await store.bootstrapSession();
      notify(res.message, 'success');
    } catch (err: any) {
      notify(err.message || 'Could not disable 2FA.', 'error');
    }
  };

  const handleRevokeSession = async (id: string) => {
    try {
      await apiRequest(`/auth/sessions/${encodeURIComponent(id)}`, { method: 'DELETE' });
      await loadSecurityActivity();
      notify('Session revoked.', 'success');
    } catch (err: any) {
      notify(err.message || 'Failed to revoke session.', 'error');
    }
  };

  const handleRevokeAllOther = async () => {
    try {
      await apiRequest('/auth/sessions/revoke-all', { method: 'POST' });
      await loadSecurityActivity();
      notify('All other sessions signed out.', 'success');
    } catch (err: any) {
      notify(err.message || 'Failed to revoke sessions.', 'error');
    }
  };

  const handleResendVerification = async () => {
    try {
      const res = await apiRequest<{ message: string }>('/auth/resend-verification', { method: 'POST' });
      notify(res.message, 'success');
    } catch (err: any) {
      notify(err.message || 'Could not resend verification email.', 'error');
    }
  };

  const handleRequestDeletion = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await apiRequest<{ message: string }>('/auth/account/request-deletion', {
        method: 'POST',
        body: { reason: deleteReason || 'User requested account deletion' },
      });
      notify(res.message, 'success');
      await store.bootstrapSession();
    } catch (err: any) {
      notify(err.message || 'Request failed.', 'error');
    }
  };

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white tracking-tight">
            Profile &amp; Security
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            Manage two-factor authentication, password credentials, active sessions, and login history.
          </p>
        </div>
        {isAdmin && !mfaEnrollmentRequired && (
          <button
            type="button"
            onClick={() => onNavigate('/admin/security')}
            className="px-4 py-2 rounded-lg bg-slate-900 dark:bg-white text-white dark:text-slate-950 font-semibold text-xs flex items-center gap-1.5 self-start"
          >
            <ShieldCheck className="w-4 h-4" />
            <span>Security Console</span>
          </button>
        )}
      </div>

      {mfaEnrollmentRequired && (
        <div className="p-4 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-300 dark:border-amber-800 text-amber-900 dark:text-amber-200 text-xs flex items-start gap-2.5">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-amber-600" />
          <div>
            <p className="font-bold">Mandatory Administrator 2FA Required</p>
            <p className="mt-0.5">
              Enable TOTP Two-Factor Authentication below to unlock access to the Admin Console and security settings.
            </p>
          </div>
        </div>
      )}

      {message && (
        <div
          className={`p-3.5 rounded-xl text-xs flex items-center gap-2 border ${
            message.type === 'success'
              ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200'
              : 'bg-rose-50 dark:bg-rose-950/40 border-rose-200 dark:border-rose-800 text-rose-800 dark:text-rose-200'
          }`}
        >
          {message.type === 'success' ? <CheckCircle2 className="w-4 h-4 shrink-0" /> : <AlertCircle className="w-4 h-4 shrink-0" />}
          <span>{message.text}</span>
        </div>
      )}

      {/* Account Summary */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white dark:bg-slate-900 p-4 rounded-xl border border-slate-200 dark:border-slate-800">
          <span className="text-[11px] font-semibold text-slate-400">Account</span>
          <div className="font-bold text-sm text-slate-900 dark:text-white mt-1 truncate">{currentUser.fullName}</div>
          <span className="text-[11px] text-slate-500 capitalize">{currentUser.role.replace('_', ' ')}</span>
        </div>
        <div className="bg-white dark:bg-slate-900 p-4 rounded-xl border border-slate-200 dark:border-slate-800">
          <span className="text-[11px] font-semibold text-slate-400">Email Status</span>
          <div className="font-semibold text-xs text-slate-900 dark:text-white mt-1 truncate">{currentUser.email}</div>
          {currentUser.emailVerified ? (
            <span className="text-[11px] text-emerald-600 font-semibold">Verified</span>
          ) : (
            <button type="button" onClick={handleResendVerification} className="text-[11px] text-sky-600 hover:underline flex items-center gap-1 mt-0.5">
              <Mail className="w-3 h-3" /> Send verification link
            </button>
          )}
        </div>
        <div className="bg-white dark:bg-slate-900 p-4 rounded-xl border border-slate-200 dark:border-slate-800">
          <span className="text-[11px] font-semibold text-slate-400">Wallet Balance</span>
          <div className="font-bold text-base font-mono text-slate-900 dark:text-white mt-1">
            ${currentUser.balance.toFixed(2)} {currentUser.currency}
          </div>
          <span className="text-[11px] text-slate-500">Ledger verified</span>
        </div>
        <div className="bg-white dark:bg-slate-900 p-4 rounded-xl border border-slate-200 dark:border-slate-800">
          <span className="text-[11px] font-semibold text-slate-400">2FA Protection</span>
          <div className={`font-bold text-sm mt-1 ${currentUser.twoFactorEnabled ? 'text-emerald-600' : 'text-amber-600'}`}>
            {currentUser.twoFactorEnabled ? 'Enabled (TOTP)' : 'Not Enabled'}
          </div>
          <span className="text-[11px] text-slate-500">Authenticator app</span>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-1 border-b border-slate-200 dark:border-slate-800 pb-2">
        {[
          { id: 'security', label: 'Two-Factor Auth', icon: Shield },
          { id: 'password', label: 'Change Password', icon: Lock },
          { id: 'sessions', label: 'Sessions & Activity', icon: History },
          { id: 'profile', label: 'Account Details', icon: UserIcon },
        ].map(tab => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              type="button"
              key={tab.id}
              onClick={() => setActiveTab(tab.id as any)}
              className={`px-3.5 py-2 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-colors ${
                active
                  ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-950'
                  : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* 2FA Tab */}
      {activeTab === 'security' && (
        <div className="bg-white dark:bg-slate-900 p-6 rounded-xl border border-slate-200 dark:border-slate-800 space-y-5">
          <div>
            <h2 className="text-base font-bold text-slate-900 dark:text-white">TOTP Authenticator App (2FA)</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Protect your account with Google Authenticator, Authy, 1Password, or any RFC 6238 authenticator app.
            </p>
          </div>

          {!currentUser.twoFactorEnabled && !mfaSetup && (
            <button
              type="button"
              onClick={handleStartMfaSetup}
              className="px-4 py-2.5 rounded-lg bg-slate-900 hover:bg-slate-800 dark:bg-white dark:text-slate-950 text-white font-semibold text-xs"
            >
              Set Up Two-Factor Authentication
            </button>
          )}

          {mfaSetup && (
            <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 space-y-4">
              <p className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                1. Scan this QR code with your authenticator app:
              </p>
              <div className="flex flex-col sm:flex-row items-start sm:items-center gap-5">
                <img src={mfaSetup.qrCodeDataUrl} alt="2FA QR code" className="w-40 h-40 rounded-lg border border-slate-200 bg-white p-1" />
                <div className="space-y-2 text-xs">
                  <span className="text-slate-500 block">Manual setup key:</span>
                  <code className="block px-3 py-2 bg-white dark:bg-slate-900 rounded-lg border border-slate-200 dark:border-slate-700 font-mono text-xs break-all">
                    {mfaSetup.secret}
                  </code>
                </div>
              </div>
              <form onSubmit={handleEnableMfa} className="space-y-3 max-w-xs">
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  2. Enter the 6-digit verification code:
                </label>
                <input
                  type="text"
                  inputMode="numeric"
                  maxLength={6}
                  value={totpCode}
                  onChange={e => setTotpCode(e.target.value)}
                  placeholder="123456"
                  className="w-full px-3.5 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-sm font-mono tracking-widest"
                  required
                />
                <button type="submit" className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-xs">
                  Verify &amp; Enable 2FA
                </button>
              </form>
            </div>
          )}

          {recoveryCodes && (
            <div className="p-4 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 space-y-2">
              <p className="text-xs font-bold text-amber-900 dark:text-amber-200">
                Save Your One-Time Backup Recovery Codes
              </p>
              <p className="text-[11px] text-amber-800 dark:text-amber-300">
                These codes are hashed on our server and will not be shown again. Store them in a secure password manager.
              </p>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-2">
                {recoveryCodes.map(code => (
                  <code key={code} className="px-2.5 py-1.5 bg-white dark:bg-slate-900 rounded border border-amber-200 dark:border-amber-700 text-xs font-mono text-center font-bold">
                    {code}
                  </code>
                ))}
              </div>
            </div>
          )}

          {currentUser.twoFactorEnabled && !isAdmin && (
            <form onSubmit={handleDisableMfa} className="pt-4 border-t border-slate-100 dark:border-slate-800 space-y-3 max-w-sm">
              <p className="text-xs text-slate-500">To disable 2FA, confirm your current password:</p>
              <input
                type="password"
                value={disablePassword}
                onChange={e => setDisablePassword(e.target.value)}
                placeholder="Current password"
                className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-xs"
                required
              />
              <button type="submit" className="px-4 py-2 rounded-lg bg-rose-600 hover:bg-rose-700 text-white font-semibold text-xs">
                Disable 2FA
              </button>
            </form>
          )}
          {currentUser.twoFactorEnabled && isAdmin && (
            <p className="text-xs text-emerald-700 dark:text-emerald-400 font-medium">
              2FA is active and mandatory for administrator accounts.
            </p>
          )}
        </div>
      )}

      {/* Password Tab */}
      {activeTab === 'password' && (
        <div className="bg-white dark:bg-slate-900 p-6 rounded-xl border border-slate-200 dark:border-slate-800 space-y-5">
          <div>
            <h2 className="text-base font-bold text-slate-900 dark:text-white">Change Password</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Changing your password invalidates pending reset links and signs out all other active devices.
            </p>
          </div>
          <form onSubmit={handleChangePassword} className="space-y-4 max-w-md">
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Current Password</label>
              <div className="relative">
                <input
                  type={showCurrentPass ? 'text' : 'password'}
                  value={currentPassword}
                  onChange={e => setCurrentPassword(e.target.value)}
                  className="w-full px-3.5 py-2 pr-10 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-xs"
                  required
                />
                <button type="button" onClick={() => setShowCurrentPass(!showCurrentPass)} className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400">
                  {showCurrentPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">New Password</label>
              <div className="relative">
                <input
                  type={showNewPass ? 'text' : 'password'}
                  value={newPassword}
                  onChange={e => setNewPassword(e.target.value)}
                  placeholder="Min 10 chars, upper, lower & number"
                  className="w-full px-3.5 py-2 pr-10 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-xs"
                  required
                />
                <button type="button" onClick={() => setShowNewPass(!showNewPass)} className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400">
                  {showNewPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Confirm New Password</label>
              <input
                type="password"
                value={confirmNewPassword}
                onChange={e => setConfirmNewPassword(e.target.value)}
                className="w-full px-3.5 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-xs"
                required
              />
            </div>
            <button type="submit" className="px-5 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 dark:bg-white dark:text-slate-950 text-white font-semibold text-xs">
              Update Password
            </button>
          </form>
        </div>
      )}

      {/* Sessions & Activity Tab */}
      {activeTab === 'sessions' && (
        <div className="space-y-6">
          <div className="bg-white dark:bg-slate-900 p-6 rounded-xl border border-slate-200 dark:border-slate-800 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold text-slate-900 dark:text-white">Active Device Sessions</h2>
              <button
                type="button"
                onClick={handleRevokeAllOther}
                className="text-xs font-semibold text-rose-600 hover:underline flex items-center gap-1"
              >
                <LogOut className="w-3.5 h-3.5" /> Sign out all other devices
              </button>
            </div>
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {sessions.map(s => (
                <div key={s.id} className="py-3 flex items-center justify-between text-xs gap-4">
                  <div className="flex items-center gap-3">
                    <Smartphone className="w-4 h-4 text-slate-400 shrink-0" />
                    <div>
                      <div className="font-semibold text-slate-900 dark:text-white">
                        {s.deviceLabel} {s.isCurrent && <span className="text-emerald-600 ml-1">(Current)</span>}
                      </div>
                      <div className="text-[11px] text-slate-500">
                        IP: {s.ipAddress} &bull; Last active {new Date(s.lastActiveAt).toLocaleString()}
                      </div>
                    </div>
                  </div>
                  {!s.isCurrent && (
                    <button type="button" onClick={() => handleRevokeSession(s.id)} className="text-xs text-rose-600 hover:underline font-medium">
                      Revoke
                    </button>
                  )}
                </div>
              ))}
              {sessions.length === 0 && <p className="text-xs text-slate-500 py-4">No active sessions found.</p>}
            </div>
          </div>

          <div className="bg-white dark:bg-slate-900 p-6 rounded-xl border border-slate-200 dark:border-slate-800 space-y-4">
            <h2 className="text-base font-bold text-slate-900 dark:text-white">Recent Login History</h2>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="text-slate-500 border-b border-slate-100 dark:border-slate-800">
                  <tr>
                    <th className="py-2 pr-4">Time</th>
                    <th className="py-2 pr-4">IP Address</th>
                    <th className="py-2 pr-4">Result</th>
                    <th className="py-2">Notes</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {loginHistory.map(item => (
                    <tr key={item.id}>
                      <td className="py-2 pr-4 whitespace-nowrap text-slate-600 dark:text-slate-400">
                        {new Date(item.createdAt).toLocaleString()}
                      </td>
                      <td className="py-2 pr-4 font-mono">{item.ipAddress}</td>
                      <td className="py-2 pr-4 font-semibold">
                        <span className={item.success ? 'text-emerald-600' : 'text-rose-600'}>
                          {item.success ? 'Success' : 'Failed'}
                        </span>
                      </td>
                      <td className="py-2 text-slate-500">
                        {item.suspicious ? 'Unusual activity flagged' : item.failureReason || 'Verified sign-in'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* Account Details & Deletion Request Tab */}
      {activeTab === 'profile' && (
        <div className="space-y-6">
          <div className="bg-white dark:bg-slate-900 p-6 rounded-xl border border-slate-200 dark:border-slate-800 space-y-4">
            <h2 className="text-base font-bold text-slate-900 dark:text-white">Profile Information</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
              <div>
                <label className="block font-semibold text-slate-600 dark:text-slate-400 mb-1">Full Name</label>
                <input
                  type="text"
                  value={fullName}
                  onChange={e => setFullName(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg"
                  disabled
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-600 dark:text-slate-400 mb-1">Phone</label>
                <input
                  type="text"
                  value={phone}
                  onChange={e => setPhone(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg"
                  disabled
                />
              </div>
            </div>
          </div>

          <div className="bg-white dark:bg-slate-900 p-6 rounded-xl border border-rose-200 dark:border-rose-900/60 space-y-3">
            <h2 className="text-base font-bold text-rose-700 dark:text-rose-400 flex items-center gap-2">
              <Trash2 className="w-4 h-4" />
              Request Account Deletion
            </h2>
            <p className="text-xs text-slate-500">
              Submit a formal account deletion request. Our compliance team will verify pending orders and wallet balances before finalizing deletion.
            </p>
            {currentUser.deletionRequestedAt ? (
              <p className="text-xs font-semibold text-amber-600">
                Deletion request submitted on {new Date(currentUser.deletionRequestedAt).toLocaleString()}.
              </p>
            ) : (
              <form onSubmit={handleRequestDeletion} className="flex flex-col sm:flex-row gap-3">
                <input
                  type="text"
                  value={deleteReason}
                  onChange={e => setDeleteReason(e.target.value)}
                  placeholder="Optional reason for closing account"
                  className="flex-1 px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-xs"
                />
                <button type="submit" className="px-4 py-2 rounded-lg bg-rose-600 hover:bg-rose-700 text-white font-semibold text-xs shrink-0">
                  Submit Deletion Request
                </button>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
