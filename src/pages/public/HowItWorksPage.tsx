import React from 'react';
import { Radio, ArrowRight, ShieldCheck, CheckCircle2, RefreshCw, Smartphone, Key, Bell, HelpCircle, Laptop } from 'lucide-react';
import heroVirtualNumbersImg from '../../assets/images/hero_virtual_numbers_1790433008112.jpg';

interface HowItWorksPageProps {
  onNavigate: (route: string) => void;
}

export const HowItWorksPage: React.FC<HowItWorksPageProps> = ({ onNavigate }) => {
  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-16">
      <div className="text-center max-w-3xl mx-auto">
        <span className="text-xs font-bold uppercase tracking-wider text-sky-600 dark:text-sky-400">
          User Guide
        </span>
        <h1 className="text-3xl sm:text-4xl font-black text-slate-900 dark:text-white mt-1">
          How SMS Verification with Laracell Works
        </h1>
        <p className="text-sm text-slate-600 dark:text-slate-400 mt-2">
          From number allocation to one-click OTP reception. A transparent overview of our telecom architecture.
        </p>
      </div>

      {/* Visual Workflow Steps */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
        <div className="bg-white dark:bg-slate-900 p-6 rounded-3xl border border-slate-200 dark:border-slate-800 shadow-xs relative flex flex-col justify-between">
          <div>
            <div className="w-10 h-10 rounded-xl bg-sky-100 dark:bg-sky-950 text-sky-600 dark:text-sky-400 flex items-center justify-center font-black text-sm mb-4">
              01
            </div>
            <h3 className="font-bold text-sm text-slate-900 dark:text-white mb-1.5">
              1. Add Balance
            </h3>
            <p className="text-xs text-slate-500 leading-relaxed">
              Deposit funds using Mobile Money (M-Pesa, Airtel, Tigo, MTN), Card, or Crypto. Starting from just $5.
            </p>
          </div>
          <div className="mt-6 pt-4 border-t border-slate-100 dark:border-slate-800 text-[11px] text-slate-400 flex items-center gap-1">
            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" /> Instant wallet credit
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 p-6 rounded-3xl border border-slate-200 dark:border-slate-800 shadow-xs relative flex flex-col justify-between">
          <div>
            <div className="w-10 h-10 rounded-xl bg-indigo-100 dark:bg-indigo-950 text-indigo-600 dark:text-indigo-400 flex items-center justify-center font-black text-sm mb-4">
              02
            </div>
            <h3 className="font-bold text-sm text-slate-900 dark:text-white mb-1.5">
              2. Reserve Virtual Line
            </h3>
            <p className="text-xs text-slate-500 leading-relaxed">
              Choose the service you want to register (e.g. WhatsApp, Google, Telegram) and desired country.
            </p>
          </div>
          <div className="mt-6 pt-4 border-t border-slate-100 dark:border-slate-800 text-[11px] text-slate-400 flex items-center gap-1">
            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" /> Direct Tier-1 cellular route
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 p-6 rounded-3xl border border-slate-200 dark:border-slate-800 shadow-xs relative flex flex-col justify-between">
          <div>
            <div className="w-10 h-10 rounded-xl bg-amber-100 dark:bg-amber-950 text-amber-600 dark:text-amber-400 flex items-center justify-center font-black text-sm mb-4">
              03
            </div>
            <h3 className="font-bold text-sm text-slate-900 dark:text-white mb-1.5">
              3. Request Verification Code
            </h3>
            <p className="text-xs text-slate-500 leading-relaxed">
              Copy the allocated virtual number into the service app. Trigger the SMS code request.
            </p>
          </div>
          <div className="mt-6 pt-4 border-t border-slate-100 dark:border-slate-800 text-[11px] text-slate-400 flex items-center gap-1">
            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" /> 20-minute holding window
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 p-6 rounded-3xl border border-slate-200 dark:border-slate-800 shadow-xs relative flex flex-col justify-between">
          <div>
            <div className="w-10 h-10 rounded-xl bg-emerald-100 dark:bg-emerald-950 text-emerald-600 dark:text-emerald-400 flex items-center justify-center font-black text-sm mb-4">
              04
            </div>
            <h3 className="font-bold text-sm text-slate-900 dark:text-white mb-1.5">
              4. Instant Code Capture
            </h3>
            <p className="text-xs text-slate-500 leading-relaxed">
              Your code appears in real-time in your Laracell dashboard inbox. Copy and paste to finish verification.
            </p>
          </div>
          <div className="mt-6 pt-4 border-t border-slate-100 dark:border-slate-800 text-[11px] text-slate-400 flex items-center gap-1">
            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" /> Sub-10s transmission
          </div>
        </div>
      </div>

      {/* Visual Platform Showcase optimized for mobile and laptop */}
      <div className="rounded-3xl overflow-hidden bg-slate-950 border border-slate-800 shadow-2xl p-4 sm:p-8">
        <div className="flex flex-col md:flex-row items-center justify-between gap-6 mb-6">
          <div>
            <span className="text-xs font-bold uppercase tracking-wider text-sky-400">
              Cross-Platform Telephony Infrastructure
            </span>
            <h2 className="text-2xl font-bold text-white mt-1">
              Live Gateway Active on Mobile and Laptop
            </h2>
            <p className="text-xs sm:text-sm text-slate-400 mt-1 max-w-xl">
              Access real-time OTP delivery on your smartphone browser or desktop workstation with instant synchronization.
            </p>
          </div>
          <div className="flex items-center gap-3 shrink-0">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-slate-900 border border-slate-800 text-slate-300 text-xs font-medium">
              <Laptop className="w-3.5 h-3.5 text-sky-400" /> Laptop Ready
            </span>
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-slate-900 border border-slate-800 text-slate-300 text-xs font-medium">
              <Smartphone className="w-3.5 h-3.5 text-emerald-400" /> Phone Ready
            </span>
          </div>
        </div>

        <div className="relative rounded-2xl overflow-hidden aspect-[16/9] sm:aspect-[21/9] bg-slate-900">
          <img
            src={heroVirtualNumbersImg}
            alt="Laracell Virtual Numbers & SMS Verification Platform Dashboard"
            referrerPolicy="no-referrer"
            loading="lazy"
            className="w-full h-full object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-slate-950/70 via-transparent to-transparent pointer-events-none" />
          <div className="absolute bottom-4 left-4 right-4 flex flex-wrap items-center justify-between gap-2 text-white">
            <div className="flex items-center gap-2 bg-slate-900/80 backdrop-blur-md px-3 py-1.5 rounded-xl border border-slate-700/60 text-xs font-semibold">
              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
              <span>Real-time cellular handshake latency: 4.8s</span>
            </div>
            <div className="bg-slate-900/80 backdrop-blur-md px-3 py-1.5 rounded-xl border border-slate-700/60 text-xs text-sky-300 font-semibold">
              Tier-1 Direct Telecom Carrier Connections
            </div>
          </div>
        </div>
      </div>

      {/* Guarantee & Policy */}
      <div className="p-8 rounded-3xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800 grid grid-cols-1 md:grid-cols-2 gap-8 items-center">
        <div>
          <span className="text-xs font-bold uppercase tracking-wider text-sky-600 dark:text-sky-400">
            Fair Play Guarantee
          </span>
          <h2 className="text-2xl font-black text-slate-900 dark:text-white mt-1">
            Zero Charge If Code Is Not Received
          </h2>
          <p className="text-xs text-slate-600 dark:text-slate-400 mt-3 leading-relaxed">
            We operate on a strict success-first model. If an online service delays or blocks carrier delivery and you do not receive an SMS within 20 minutes, or if you cancel the number while waiting, your funds are automatically restored to your wallet balance.
          </p>
          <div className="mt-6">
            <button
              onClick={() => onNavigate('/numbers')}
              className="px-6 py-3 rounded-xl bg-sky-600 hover:bg-sky-700 text-white font-bold text-xs shadow-md transition-colors inline-flex items-center gap-2"
            >
              <span>Test with a Virtual Number</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="space-y-3">
          <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex items-start gap-3">
            <div className="p-2 rounded-xl bg-emerald-50 dark:bg-emerald-950 text-emerald-600 shrink-0">
              <CheckCircle2 className="w-5 h-5" />
            </div>
            <div>
              <h4 className="font-bold text-xs text-slate-900 dark:text-white">Fresh Non-Recycled Pool</h4>
              <p className="text-[11px] text-slate-500 mt-0.5">
                Every line is isolated for the requested service to prevent overlap with previous registrations.
              </p>
            </div>
          </div>

          <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex items-start gap-3">
            <div className="p-2 rounded-xl bg-sky-50 dark:bg-sky-950 text-sky-600 shrink-0">
              <RefreshCw className="w-5 h-5" />
            </div>
            <div>
              <h4 className="font-bold text-xs text-slate-900 dark:text-white">Auto-Polling Real-time Feed</h4>
              <p className="text-[11px] text-slate-500 mt-0.5">
                No need to mash refresh. Our web client and background listeners capture SMS packets as soon as they hit our telecom switch.
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
