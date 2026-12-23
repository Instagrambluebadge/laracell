import React from 'react';
import { ShieldAlert, FileText, RefreshCw, Lock } from 'lucide-react';

interface LegalPageProps {
  pageType: 'terms' | 'privacy' | 'refund-policy' | 'acceptable-use';
  onNavigate: (route: string) => void;
}

export const LegalPage: React.FC<LegalPageProps> = ({ pageType, onNavigate }) => {
  if (pageType === 'acceptable-use') {
    return (
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-8">
        <div className="border-b border-slate-200 dark:border-slate-800 pb-6">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-rose-50 dark:bg-rose-950 text-rose-700 dark:text-rose-400 font-bold text-xs mb-3">
            <ShieldAlert className="w-4 h-4" />
            Mandatory Telecommunications Compliance
          </div>
          <h1 className="text-3xl font-black text-slate-900 dark:text-white">
            Acceptable Use Policy (AUP)
          </h1>
          <p className="text-xs text-slate-500 mt-2">
            Last Updated: September 2026 &bull; LARACELL Telecommunications Security Directorate
          </p>
        </div>

        <div className="prose dark:prose-invert max-w-none text-xs sm:text-sm text-slate-700 dark:text-slate-300 space-y-6 leading-relaxed">
          <p>
            This Acceptable Use Policy outlines strictly prohibited actions on the LARACELL platform. Violations of this policy will result in immediate termination of service, forfeiture of wallet balance, and potential referral to global cybercrime and telecommunications authorities.
          </p>

          <div className="p-4 rounded-2xl bg-rose-50/70 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 space-y-3">
            <h3 className="text-sm font-bold text-rose-900 dark:text-rose-200 uppercase tracking-wide">
              Strictly Prohibited Activities:
            </h3>
            <ul className="list-disc pl-5 space-y-1.5 text-xs text-rose-800 dark:text-rose-300">
              <li><strong>Fraud &amp; Financial Exploitation:</strong> Creating fraudulent accounts, bypassing banking AML/KYC checks, payment gateway abuse, or synthetic identity creation.</li>
              <li><strong>Spam &amp; Bulk Unsolicited Communications:</strong> Automated mass-messaging, robocalls, unsolicited marketing, or harvesting phone numbers.</li>
              <li><strong>Harassment, Stalking &amp; Threats:</strong> Using numbers to intimidate, blackmail, bully, or target individuals.</li>
              <li><strong>Unauthorized Access &amp; Credential Stuffing:</strong> Attempting to access systems without authorization, hacking, malware distribution, or reverse-engineering platform security.</li>
              <li><strong>Scams &amp; Phishing:</strong> Operating deceptive campaigns, impersonating government agencies, banks, or corporate entities.</li>
              <li><strong>Illegal Activities:</strong> Narcotics trade, weapons trafficking, terrorism financing, child exploitation material, or any activity prohibited by international and local law.</li>
              <li><strong>Abuse of Platform Infrastructure:</strong> Automated scraping of numbers without purchasing, Denial-of-Service attacks, or attempting to compromise carrier gateways.</li>
            </ul>
          </div>

          <h3 className="text-base font-bold text-slate-900 dark:text-white">Zero Tolerance Enforcement</h3>
          <p>
            LARACELL employs automated anomaly detection and behavioral fraud heuristics. Any account flagged for malicious use will be instantly suspended with all associated numbers deactivated.
          </p>
        </div>
      </div>
    );
  }

  if (pageType === 'refund-policy') {
    return (
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-8">
        <div className="border-b border-slate-200 dark:border-slate-800 pb-6">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-50 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-400 font-bold text-xs mb-3">
            <RefreshCw className="w-4 h-4" />
            100% Fair Play Guarantee
          </div>
          <h1 className="text-3xl font-black text-slate-900 dark:text-white">
            Refund &amp; Credit Policy
          </h1>
          <p className="text-xs text-slate-500 mt-2">
            Last Updated: September 2026 &bull; LARACELL Billing Operations
          </p>
        </div>

        <div className="text-xs sm:text-sm text-slate-700 dark:text-slate-300 space-y-6 leading-relaxed">
          <div className="p-4 rounded-2xl bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800 space-y-2">
            <h3 className="font-bold text-emerald-900 dark:text-emerald-200 text-sm">
              Automated Number Cancellation &amp; Non-Delivery Refunds
            </h3>
            <p className="text-xs text-emerald-800 dark:text-emerald-300">
              If an SMS verification code is not received within the 20-minute holding window, the reservation expires and 100% of the number fee is automatically returned to your wallet balance without any deduction.
            </p>
          </div>

          <h3 className="text-base font-bold text-slate-900 dark:text-white">Manual Order Cancellation</h3>
          <p>
            Users may manually cancel any active number order after 2 minutes from reservation if the target service has not yet sent an SMS. The full purchase amount will be credited back to your balance immediately.
          </p>

          <h3 className="text-base font-bold text-slate-900 dark:text-white">Wallet Balance Withdrawals</h3>
          <p>
            Unused account balance can be withdrawn back to the original funding source upon request via our Support Desk, subject to identity verification and standard banking processing times (typically 1 to 3 business days).
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-8">
      <div className="border-b border-slate-200 dark:border-slate-800 pb-6">
        <h1 className="text-3xl font-black text-slate-900 dark:text-white">
          {pageType === 'privacy' ? 'Privacy Policy' : 'Terms of Service'}
        </h1>
        <p className="text-xs text-slate-500 mt-2">
          Last Updated: September 2026 &bull; LARACELL Telecommunications Group
        </p>
      </div>

      <div className="text-xs sm:text-sm text-slate-700 dark:text-slate-300 space-y-6 leading-relaxed">
        <p>
          By creating an account or accessing the LARACELL platform, you agree to comply with all applicable terms, carrier regulations, and data security mandates.
        </p>

        <h3 className="text-base font-bold text-slate-900 dark:text-white">Data Retention &amp; Privacy</h3>
        <p>
          We do not sell personal information. Received SMS verification codes are processed temporarily in volatile memory and encrypted at rest using industry-standard AES-256 protocols.
        </p>

        <h3 className="text-base font-bold text-slate-900 dark:text-white">Account Responsibility</h3>
        <p>
          Users are solely responsible for securing their API credentials and session authentications. Sharing account access with third parties is strictly prohibited.
        </p>
      </div>
    </div>
  );
};
