import React, { useState } from 'react';
import { ChevronDown, HelpCircle, ArrowRight } from 'lucide-react';

interface FaqPageProps {
  onNavigate: (route: string) => void;
}

export const FaqPage: React.FC<FaqPageProps> = ({ onNavigate }) => {
  const [activeFaq, setActiveFaq] = useState<number | null>(0);

  const faqItems = [
    {
      cat: 'General & Numbers',
      items: [
        {
          q: 'What is LARACELL?',
          a: 'LARACELL is a professional telecommunications platform providing on-demand virtual phone numbers for receiving SMS verification codes and one-time passwords (OTPs) across major internet services.'
        },
        {
          q: 'Are the virtual numbers real mobile carrier lines?',
          a: 'Yes. All numbers are provisioned via genuine GSM/LTE carrier switches. They are non-VoIP cellular lines to guarantee compatibility with verification algorithms that reject virtual VoIP numbers.'
        },
        {
          q: 'How long do I have to receive the SMS code?',
          a: 'For one-time activations, numbers remain open for 20 minutes. If the service sends the SMS, it typically registers in your inbox within 5 to 15 seconds.'
        }
      ]
    },
    {
      cat: 'Payments & Billing',
      items: [
        {
          q: 'What happens if no SMS arrives?',
          a: 'If no code arrives within the 20-minute window, the order expires and 100% of the number price is instantly refunded to your balance. You can also cancel the line manually after 2 minutes.'
        },
        {
          q: 'How do I add funds?',
          a: 'You can deposit via Mobile Money (Vodacom M-Pesa, Airtel Money, Tigo Pesa, MTN MoMo), Credit/Debit Card (Visa, MasterCard), Crypto (USDT, BTC), or Bank Wire transfer.'
        },
        {
          q: 'Is there a minimum deposit amount?',
          a: 'The minimum deposit is $5.00 USD (or local currency equivalent). There are no monthly account maintenance fees.'
        }
      ]
    },
    {
      cat: 'Account & Security',
      items: [
        {
          q: 'Can other people access my SMS code?',
          a: 'Never. Each allocated virtual number session is dedicated exclusively to you for that specific service. Inboxes are protected by strict access control rules.'
        },
        {
          q: 'Do you offer an API for programmatic ordering?',
          a: 'Yes! Developers can generate API keys directly in the portal to integrate number reservations and SMS polling into their applications.'
        }
      ]
    }
  ];

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-12">
      <div className="text-center">
        <span className="text-xs font-bold uppercase tracking-wider text-sky-600 dark:text-sky-400">
          Knowledge Base
        </span>
        <h1 className="text-3xl sm:text-4xl font-black text-slate-900 dark:text-white mt-1">
          Frequently Asked Questions
        </h1>
        <p className="text-sm text-slate-600 dark:text-slate-400 mt-2">
          Find answers to common questions about virtual numbers, carrier compatibility, payments, and refunds.
        </p>
      </div>

      <div className="space-y-8">
        {faqItems.map((group, gIdx) => (
          <div key={gIdx} className="space-y-3">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400 pl-1">
              {group.cat}
            </h3>
            <div className="space-y-2.5">
              {group.items.map((item, iIdx) => {
                const index = gIdx * 10 + iIdx;
                const isOpen = activeFaq === index;
                return (
                  <div
                    key={iIdx}
                    className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden transition-all shadow-2xs"
                  >
                    <button
                      onClick={() => setActiveFaq(isOpen ? null : index)}
                      className="w-full px-6 py-4 flex items-center justify-between text-left font-bold text-sm text-slate-900 dark:text-white hover:text-sky-600 transition-colors"
                    >
                      <span>{item.q}</span>
                      <ChevronDown
                        className={`w-4 h-4 text-slate-400 transition-transform ${isOpen ? 'rotate-180' : ''}`}
                      />
                    </button>
                    {isOpen && (
                      <div className="px-6 pb-4 text-xs text-slate-600 dark:text-slate-400 leading-relaxed border-t border-slate-100 dark:border-slate-800/80 pt-3">
                        {item.a}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        ))}
      </div>

      {/* Still need help */}
      <div className="p-8 rounded-3xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-center space-y-3">
        <h3 className="font-bold text-base text-slate-900 dark:text-white">Have a question not listed here?</h3>
        <p className="text-xs text-slate-500 max-w-md mx-auto">
          Our engineering support team is available 24/7 to assist with carrier route optimizations or enterprise inquiries.
        </p>
        <button
          onClick={() => onNavigate('/contact')}
          className="mt-2 px-6 py-2.5 rounded-xl bg-sky-600 hover:bg-sky-700 text-white font-bold text-xs shadow-xs transition-colors inline-flex items-center gap-1.5"
        >
          <span>Contact Support Desk</span>
          <ArrowRight className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
};
