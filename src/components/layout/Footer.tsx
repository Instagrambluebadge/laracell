import React from 'react';

interface FooterProps {
  onNavigate: (route: string) => void;
}

export const Footer: React.FC<FooterProps> = ({ onNavigate }) => {
  return (
    <footer className="bg-white dark:bg-[#090d16] text-slate-600 dark:text-slate-400 border-t border-slate-200 dark:border-slate-800/80">
      <div className="max-w-7xl mx-auto px-6 lg:px-8 py-16">
        <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-6 gap-10">
          {/* Brand Column */}
          <div className="col-span-2">
            <button
              type="button"
              onClick={() => onNavigate('/')}
              className="font-display text-lg font-extrabold tracking-tight text-slate-950 dark:text-white"
            >
              LARACELL
            </button>
            <p className="mt-4 text-sm text-slate-600 dark:text-slate-400 max-w-xs leading-relaxed">
              Cloud telecommunications platform for virtual phone numbers, automated SMS verification, and programmable routing APIs.
            </p>
            <p className="mt-5 text-xs text-slate-500">
              Multi-currency billing supported: USD · TZS · KES · NGN · GHS · ZAR · EUR
            </p>
          </div>

          {/* Product */}
          <div>
            <h4 className="text-xs font-semibold text-slate-950 dark:text-white mb-4">Product</h4>
            <ul className="space-y-2.5 text-sm">
              <li>
                <button type="button" onClick={() => onNavigate('/numbers')} className="hover:text-slate-950 dark:hover:text-white transition-colors">
                  Virtual Numbers
                </button>
              </li>
              <li>
                <button type="button" onClick={() => onNavigate('/pricing')} className="hover:text-slate-950 dark:hover:text-white transition-colors">
                  Pricing
                </button>
              </li>
              <li>
                <button type="button" onClick={() => onNavigate('/services')} className="hover:text-slate-950 dark:hover:text-white transition-colors">
                  Supported Services
                </button>
              </li>
              <li>
                <button type="button" onClick={() => onNavigate('/how-it-works')} className="hover:text-slate-950 dark:hover:text-white transition-colors">
                  How It Works
                </button>
              </li>
            </ul>
          </div>

          {/* Developers */}
          <div>
            <h4 className="text-xs font-semibold text-slate-950 dark:text-white mb-4">Developers</h4>
            <ul className="space-y-2.5 text-sm">
              <li>
                <button type="button" onClick={() => onNavigate('/api')} className="hover:text-slate-950 dark:hover:text-white transition-colors">
                  API Documentation
                </button>
              </li>
              <li>
                <button type="button" onClick={() => onNavigate('/dashboard')} className="hover:text-slate-950 dark:hover:text-white transition-colors">
                  Console Dashboard
                </button>
              </li>
              <li>
                <button type="button" onClick={() => onNavigate('/referrals')} className="hover:text-slate-950 dark:hover:text-white transition-colors">
                  Partner Program
                </button>
              </li>
            </ul>
          </div>

          {/* Resources */}
          <div>
            <h4 className="text-xs font-semibold text-slate-950 dark:text-white mb-4">Support</h4>
            <ul className="space-y-2.5 text-sm">
              <li>
                <button type="button" onClick={() => onNavigate('/faq')} className="hover:text-slate-950 dark:hover:text-white transition-colors">
                  Help &amp; FAQ
                </button>
              </li>
              <li>
                <button type="button" onClick={() => onNavigate('/contact')} className="hover:text-slate-950 dark:hover:text-white transition-colors">
                  Contact Sales
                </button>
              </li>
              <li>
                <button type="button" onClick={() => onNavigate('/support')} className="hover:text-slate-950 dark:hover:text-white transition-colors">
                  Support Desk
                </button>
              </li>
            </ul>
          </div>

          {/* Legal */}
          <div>
            <h4 className="text-xs font-semibold text-slate-950 dark:text-white mb-4">Legal</h4>
            <ul className="space-y-2.5 text-sm">
              <li>
                <button type="button" onClick={() => onNavigate('/terms')} className="hover:text-slate-950 dark:hover:text-white transition-colors">
                  Terms of Service
                </button>
              </li>
              <li>
                <button type="button" onClick={() => onNavigate('/privacy')} className="hover:text-slate-950 dark:hover:text-white transition-colors">
                  Privacy Policy
                </button>
              </li>
              <li>
                <button type="button" onClick={() => onNavigate('/refund-policy')} className="hover:text-slate-950 dark:hover:text-white transition-colors">
                  Refund Policy
                </button>
              </li>
              <li>
                <button type="button" onClick={() => onNavigate('/acceptable-use')} className="hover:text-slate-950 dark:hover:text-white transition-colors">
                  Acceptable Use
                </button>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-14 pt-6 border-t border-slate-200 dark:border-slate-800/80 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs text-slate-500">
          <p>&copy; {new Date().getFullYear()} LARACELL Telecom Technologies Inc. All rights reserved.</p>
          <p>FimiPay · Mobile Money · Cards · Bank Transfer</p>
        </div>
      </div>
    </footer>
  );
};
