import React, { useEffect, useState } from 'react';
import { useLaracell } from '../../hooks/useLaracell';
import { apiRequest } from '../../services/api/apiClient';
import {
  Radio,
  Lock,
  Mail,
  User as UserIcon,
  ArrowRight,
  CheckCircle2,
  AlertCircle,
  Eye,
  EyeOff,
  ShieldCheck,
  KeyRound,
} from 'lucide-react';

interface AuthPagesProps {
  mode: 'login' | 'register' | 'forgot-password' | 'reset-password' | 'verify-email';
  onNavigate: (route: string) => void;
}

function getHashToken(): string {
  const hash = window.location.hash || '';
  const qIdx = hash.indexOf('?');
  if (qIdx === -1) return '';
  const params = new URLSearchParams(hash.slice(qIdx + 1));
  return params.get('token') || '';
}

export const AuthPages: React.FC<AuthPagesProps> = ({ mode, onNavigate }) => {
  const { store } = useLaracell();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [confirmPassword, setConfirmPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [referralCode, setReferralCode] = useState('');
  const [totpCode, setTotpCode] = useState('');
  const [mfaStep, setMfaStep] = useState(false);
  const [resetToken, setResetToken] = useState(() => getHashToken());
  const [bootstrapRequired, setBootstrapRequired] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  useEffect(() => {
    setErrorMessage(null);
    setSuccessMessage(null);
    setMfaStep(false);
    setTotpCode('');
    setResetToken(getHashToken());

    if (mode === 'login') {
      apiRequest<{ bootstrapRequired: boolean }>('/auth/bootstrap-status')
        .then(res => setBootstrapRequired(Boolean(res.bootstrapRequired)))
        .catch(() => setBootstrapRequired(false));
    }

    if (mode === 'verify-email') {
      const token = getHashToken();
      if (!token) {
        setErrorMessage('Verification token is missing from the link.');
        return;
      }
      setIsSubmitting(true);
      apiRequest<{ message: string }>('/auth/verify-email', {
        method: 'POST',
        body: { token },
      })
        .then(res => setSuccessMessage(res.message || 'Email verified successfully.'))
        .catch(err => setErrorMessage(err.message || 'Email verification failed.'))
        .finally(() => setIsSubmitting(false));
    }
  }, [mode]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    setSuccessMessage(null);
    setIsSubmitting(true);

    try {
      if (mode === 'login' && bootstrapRequired) {
        if (password !== confirmPassword) {
          setErrorMessage('Passwords do not match.');
          return;
        }
        const res = await store.bootstrapAdmin(fullName.trim(), email.trim(), password);
        if (res.success) {
          setBootstrapRequired(false);
          onNavigate('/profile');
        } else {
          setErrorMessage(res.error || 'Setup failed.');
        }
        return;
      }

      if (mode === 'login') {
        const res = await store.login(email.trim(), password, mfaStep ? totpCode.trim() : undefined);
        if (res.mfaRequired && !res.success) {
          setMfaStep(true);
          if (mfaStep) setErrorMessage(res.error || 'Invalid authenticator code.');
          else setSuccessMessage(res.error || 'Enter your 6-digit authenticator code.');
          return;
        }
        if (res.success) {
          if (res.mfaEnrollmentRequired) {
            onNavigate('/profile');
          } else {
            onNavigate('/dashboard');
          }
        } else {
          setErrorMessage(res.error || 'Sign in failed.');
        }
      } else if (mode === 'register') {
        if (password !== confirmPassword) {
          setErrorMessage('Passwords do not match.');
          return;
        }
        const res = await store.register(fullName.trim(), email.trim(), password, referralCode.trim() || undefined);
        if (res.success) {
          onNavigate('/dashboard');
        } else {
          setErrorMessage(res.error || 'Registration failed.');
        }
      } else if (mode === 'forgot-password') {
        const res = await store.forgotPassword(email.trim());
        if (res.success) {
          setSuccessMessage(res.message || 'If an account exists, a password reset link has been sent.');
        } else {
          setErrorMessage(res.error || 'Unable to process reset request.');
        }
      } else if (mode === 'reset-password') {
        if (password !== confirmPassword) {
          setErrorMessage('Passwords do not match.');
          return;
        }
        const res = await store.resetPassword(resetToken.trim(), password);
        if (res.success) {
          setSuccessMessage(res.message || 'Password updated successfully.');
          setPassword('');
          setConfirmPassword('');
        } else {
          setErrorMessage(res.error || 'Failed to reset password.');
        }
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const isBootstrap = mode === 'login' && bootstrapRequired;

  return (
    <div className="min-h-[80vh] flex items-center justify-center px-4 py-12">
      <div className="w-full max-w-md bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-8 shadow-sm space-y-6">
        <div className="text-center space-y-2">
          <div className="w-11 h-11 rounded-xl bg-slate-900 dark:bg-white text-white dark:text-slate-950 flex items-center justify-center mx-auto">
            {isBootstrap ? <ShieldCheck className="w-5 h-5" /> : <Radio className="w-5 h-5" />}
          </div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white tracking-tight">
            {isBootstrap && 'Initial Admin Setup'}
            {!isBootstrap && mode === 'login' && (mfaStep ? 'Two-Factor Verification' : 'Sign in to LARACELL')}
            {mode === 'register' && 'Create your account'}
            {mode === 'forgot-password' && 'Reset your password'}
            {mode === 'reset-password' && 'Choose a new password'}
            {mode === 'verify-email' && 'Email verification'}
          </h1>
          <p className="text-xs text-slate-500">
            {isBootstrap && 'Create the primary Super Administrator account. This setup permanently locks after completion.'}
            {!isBootstrap && mode === 'login' && (mfaStep ? 'Enter the 6-digit code from your authenticator app or a recovery code.' : 'Enter your credentials to access your workspace.')}
            {mode === 'register' && 'Provision virtual numbers and manage verification SMS securely.'}
            {mode === 'forgot-password' && 'We will send a single-use reset link valid for 15 minutes (max 4 requests per 24 hours).'}
            {mode === 'reset-password' && 'Use at least 10 characters with uppercase, lowercase, and a number.'}
            {mode === 'verify-email' && 'Confirming your email address.'}
          </p>
        </div>

        {errorMessage && (
          <div className="p-3.5 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-xs flex items-start gap-2">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{errorMessage}</span>
          </div>
        )}

        {successMessage && (
          <div className="p-3.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300 text-xs flex items-start gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{successMessage}</span>
          </div>
        )}

        {mode !== 'verify-email' && (
          <form onSubmit={handleSubmit} className="space-y-4">
            {(mode === 'register' || isBootstrap) && (
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Full Name
                </label>
                <div className="relative">
                  <UserIcon className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={fullName}
                    onChange={e => setFullName(e.target.value)}
                    placeholder="Your full name"
                    className="w-full pl-9 pr-3.5 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-medium focus:outline-hidden focus:border-sky-500"
                    required
                  />
                </div>
              </div>
            )}

            {mode !== 'reset-password' && !mfaStep && (
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Email Address
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="email"
                    autoComplete="email"
                    value={email}
                    onChange={e => setEmail(e.target.value)}
                    placeholder="name@company.com"
                    className="w-full pl-9 pr-3.5 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-medium focus:outline-hidden focus:border-sky-500"
                    required
                  />
                </div>
              </div>
            )}

            {mode === 'reset-password' && (
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Reset Token
                </label>
                <input
                  type="text"
                  value={resetToken}
                  onChange={e => setResetToken(e.target.value)}
                  placeholder="Paste reset token from email"
                  className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-mono focus:outline-hidden focus:border-sky-500"
                  required
                />
              </div>
            )}

            {mode !== 'forgot-password' && !mfaStep && (
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                    {mode === 'reset-password' ? 'New Password' : 'Password'}
                  </label>
                  {mode === 'login' && !isBootstrap && (
                    <button
                      type="button"
                      onClick={() => onNavigate('/forgot-password')}
                      className="text-[11px] text-sky-600 hover:underline"
                    >
                      Forgot password?
                    </button>
                  )}
                </div>
                <div className="relative">
                  <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type={showPassword ? 'text' : 'password'}
                    autoComplete={mode === 'login' && !isBootstrap ? 'current-password' : 'new-password'}
                    value={password}
                    onChange={e => setPassword(e.target.value)}
                    placeholder="••••••••••"
                    className="w-full pl-9 pr-10 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-medium focus:outline-hidden focus:border-sky-500"
                    required
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                    aria-label="Toggle password visibility"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
                {(mode === 'register' || mode === 'reset-password' || isBootstrap) && (
                  <p className="text-[11px] text-slate-400 mt-1">
                    Min 10 characters, with uppercase, lowercase, and a number.
                  </p>
                )}
              </div>
            )}

            {(mode === 'register' || mode === 'reset-password' || isBootstrap) && (
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Confirm Password
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="password"
                    autoComplete="new-password"
                    value={confirmPassword}
                    onChange={e => setConfirmPassword(e.target.value)}
                    placeholder="Repeat password"
                    className="w-full pl-9 pr-3.5 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-medium focus:outline-hidden focus:border-sky-500"
                    required
                  />
                </div>
              </div>
            )}

            {mfaStep && (
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Authenticator or Recovery Code
                </label>
                <div className="relative">
                  <KeyRound className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    autoComplete="one-time-code"
                    value={totpCode}
                    onChange={e => setTotpCode(e.target.value)}
                    placeholder="123456 or XXXX-XXXX"
                    className="w-full pl-9 pr-3.5 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm font-mono tracking-widest focus:outline-hidden focus:border-sky-500"
                    required
                    autoFocus
                  />
                </div>
              </div>
            )}

            {mode === 'register' && (
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Referral Code (Optional)
                </label>
                <input
                  type="text"
                  value={referralCode}
                  onChange={e => setReferralCode(e.target.value.toUpperCase())}
                  placeholder="Optional referral code"
                  className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-mono focus:outline-hidden focus:border-sky-500"
                />
              </div>
            )}

            <button
              type="submit"
              disabled={isSubmitting}
              className="w-full py-2.5 px-4 rounded-xl bg-slate-900 hover:bg-slate-800 dark:bg-white dark:hover:bg-slate-100 text-white dark:text-slate-950 font-semibold text-xs transition-colors flex items-center justify-center gap-2 disabled:opacity-60"
            >
              <span>
                {isSubmitting && 'Processing...'}
                {!isSubmitting && isBootstrap && 'Create Super Administrator'}
                {!isSubmitting && !isBootstrap && mode === 'login' && (mfaStep ? 'Verify & Sign In' : 'Sign In')}
                {!isSubmitting && mode === 'register' && 'Create Account'}
                {!isSubmitting && mode === 'forgot-password' && 'Send Reset Link'}
                {!isSubmitting && mode === 'reset-password' && 'Update Password'}
              </span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </form>
        )}

        <div className="text-center text-xs text-slate-500 pt-3 border-t border-slate-100 dark:border-slate-800">
          {mode === 'login' && !isBootstrap && (
            <p>
              Don't have an account?{' '}
              <button onClick={() => onNavigate('/register')} className="font-semibold text-sky-600 hover:underline">
                Create account
              </button>
            </p>
          )}
          {mode === 'register' && (
            <p>
              Already have an account?{' '}
              <button onClick={() => onNavigate('/login')} className="font-semibold text-sky-600 hover:underline">
                Sign in
              </button>
            </p>
          )}
          {(mode === 'forgot-password' || mode === 'reset-password' || mode === 'verify-email') && (
            <button onClick={() => onNavigate('/login')} className="font-semibold text-sky-600 hover:underline">
              Back to Sign In
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
