import React, { useState } from 'react';
import { useLaracell } from '../../hooks/useLaracell';
import heroWorkspaceImg from '../../assets/images/saas_telecom_workspace_1797701322388.jpg';
import infrastructureImg from '../../assets/images/saas_carrier_infrastructure_1797701320804.jpg';
import {
  ArrowRight,
  ChevronDown,
  Globe,
  ShieldCheck,
  Terminal,
  Copy,
  Check,
} from 'lucide-react';

interface HomePageProps {
  onNavigate: (route: string) => void;
  onOpenDeposit: () => void;
}

export const HomePage: React.FC<HomePageProps> = ({ onNavigate }) => {
  const { countries, services, currentUser } = useLaracell();
  const [selectedServiceId, setSelectedServiceId] = useState('whatsapp');
  const [selectedCountryId, setSelectedCountryId] = useState('us');
  const [activeFaq, setActiveFaq] = useState<number | null>(0);
  const [copiedCurl, setCopiedCurl] = useState(false);

  const selectedCountry = countries.find(c => c.id === selectedCountryId) || countries[0];
  const selectedService = services.find(s => s.id === selectedServiceId) || services[0];
  const markupPct = selectedService?.markupPercent ?? 35;
  const calculatedPrice = selectedCountry && selectedService
    ? Number(((selectedCountry.basePrice + selectedService.basePrice) * (1 + markupPct / 100)).toFixed(2))
    : 0.75;

  const curlSnippet = `curl -X POST https://api.laracell.com/v1/numbers/purchase \\
  -H "Authorization: Bearer lrc_live_your_key" \\
  -H "Content-Type: application/json" \\
  -d '{"country":"${selectedCountry?.code || 'US'}","service":"${selectedService?.id || 'whatsapp'}"}'`;

  const handleCopyCurl = () => {
    navigator.clipboard.writeText(curlSnippet);
    setCopiedCurl(true);
    setTimeout(() => setCopiedCurl(false), 2000);
  };

  const faqs = [
    {
      q: 'How quickly do SMS verification codes arrive?',
      a: 'Most carrier routes deliver verification messages within 5 to 15 seconds. If no SMS arrives before the 20-minute window closes, the order expires automatically and 100% of the balance returns to your wallet.',
    },
    {
      q: 'Are numbers real mobile carrier lines or VoIP?',
      a: 'Numbers are provisioned from cellular SIM pools across Tier-1 regional carriers, giving reliable acceptance across strict messaging, social, and finance verification flows.',
    },
    {
      q: 'Can we keep a number for repeat verifications?',
      a: 'Yes. Choose one-time activation for single OTP codes, or switch to long-term rentals ranging from 4 hours to 30 days inside the workspace.',
    },
    {
      q: 'Which billing methods are supported?',
      a: 'Fund your workspace wallet with FimiPay (M-Pesa, Airtel Money, Tigo Pesa, Halopesa, MTN MoMo), Visa and Mastercard, bank transfers, or USDT (TRC-20).',
    },
    {
      q: 'Can engineering teams automate reservations?',
      a: 'Yes. Use the REST API to query available pools, reserve numbers, poll or receive webhook payloads for incoming SMS, and manage orders programmatically.',
    },
  ];

  const capabilities = [
    {
      num: '01.',
      title: 'Select region and service',
      desc: 'Filter active carrier inventory by target country and destination platform before reserving a line.',
    },
    {
      num: '02.',
      title: 'Provision instantly on web or API',
      desc: 'Reserve a clean number with transparent per-code pricing directly in the desktop console or via JSON request.',
    },
    {
      num: '03.',
      title: 'Receive codes with auto-refund protection',
      desc: 'Incoming messages appear in your live inbox with one-click copy. Expired orders refund automatically.',
    },
  ];

  return (
    <div className="bg-white dark:bg-[#090d16]">
      {/* Hero Split — Desktop-first SaaS Website */}
      <section className="max-w-7xl mx-auto px-6 lg:px-8 pt-14 lg:pt-20 pb-16">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-stretch">
          {/* Left Copy Column */}
          <div className="lg:col-span-6 flex flex-col justify-center">
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400 tracking-wide mb-4">
              Virtual Numbers <span aria-hidden="true">·</span> SMS Verification <span aria-hidden="true">·</span> Developer API
            </p>
            <h1 className="font-display text-4xl sm:text-5xl lg:text-[3.5rem] font-extrabold tracking-tight text-slate-950 dark:text-white leading-[1.08] max-w-xl">
              Virtual phone numbers built for web teams.
            </h1>
            <p className="mt-6 text-base sm:text-lg text-slate-600 dark:text-slate-300 leading-relaxed max-w-lg">
              Provision carrier-grade numbers across 14+ countries, manage incoming OTP codes inside a shared desktop console, and fund your wallet seamlessly with FimiPay.
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-4">
              <button
                type="button"
                onClick={() => onNavigate(currentUser ? '/dashboard' : '/register')}
                className="px-6 py-3 rounded-lg bg-slate-900 hover:bg-slate-800 dark:bg-white dark:hover:bg-slate-100 text-white dark:text-slate-950 text-sm font-semibold transition-colors inline-flex items-center gap-2 whitespace-nowrap shrink-0"
              >
                <span>{currentUser ? 'Open Console' : 'Create Free Account'}</span>
                <ArrowRight className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => onNavigate('/pricing')}
                className="px-5 py-3 rounded-lg border border-slate-300 dark:border-slate-700 hover:border-slate-900 dark:hover:border-slate-400 text-slate-800 dark:text-slate-200 text-sm font-semibold transition-colors whitespace-nowrap shrink-0"
              >
                View Pricing
              </button>
            </div>
          </div>

          {/* Right Media Column */}
          <div className="lg:col-span-6">
            <div className="relative h-full min-h-[280px] lg:min-h-[420px] rounded-2xl overflow-hidden border border-slate-200 dark:border-slate-800 bg-gradient-to-br from-slate-200 to-slate-300 dark:from-slate-800 dark:to-slate-900 flex items-center justify-center">
              <img
                src={heroWorkspaceImg}
                alt="Operations engineers managing cloud telecom infrastructure in a modern desktop studio"
                referrerPolicy="no-referrer"
                loading="eager"
                className="w-full h-full object-cover"
              />
            </div>
          </div>
        </div>

        {/* Full-Width 4-Column Metric Strip */}
        <div className="mt-14 pt-10 border-t border-slate-200 dark:border-slate-800 grid grid-cols-2 lg:grid-cols-4 gap-8">
          <div>
            <div className="font-display text-3xl font-bold text-slate-950 dark:text-white tabular-nums">99.8%</div>
            <div className="mt-1 text-sm text-slate-500 dark:text-slate-400">SMS delivery rate across active carrier routes</div>
          </div>
          <div>
            <div className="font-display text-3xl font-bold text-slate-950 dark:text-white tabular-nums">&lt; 10s</div>
            <div className="mt-1 text-sm text-slate-500 dark:text-slate-400">Median arrival time for incoming verification codes</div>
          </div>
          <div>
            <div className="font-display text-3xl font-bold text-slate-950 dark:text-white tabular-nums">{countries.length}+</div>
            <div className="mt-1 text-sm text-slate-500 dark:text-slate-400">Country pools updated with live line stock</div>
          </div>
          <div>
            <div className="font-display text-3xl font-bold text-slate-950 dark:text-white tabular-nums">$0.35</div>
            <div className="mt-1 text-sm text-slate-500 dark:text-slate-400">Starting pay-per-code price with auto-refunds</div>
          </div>
        </div>
      </section>

      {/* Capabilities Asymmetric Bento: Live Estimator + Carrier Infrastructure */}
      <section className="border-t border-slate-200 dark:border-slate-800/80 bg-slate-50 dark:bg-[#0c1220] py-20">
        <div className="max-w-7xl mx-auto px-6 lg:px-8 space-y-12">
          <div className="max-w-2xl">
            <h2 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-slate-950 dark:text-white">
              Transparent rates before you reserve a line.
            </h2>
            <p className="mt-3 text-base text-slate-600 dark:text-slate-400 leading-relaxed">
              Check real-time stock and exact unit pricing by country and platform. Pay only when a verification code arrives.
            </p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
            {/* Live Rate Estimator (Primary Bento Card) */}
            <div className="lg:col-span-7 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-8 flex flex-col justify-between">
              <div className="space-y-6">
                <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-4">
                  <h3 className="font-display text-lg font-bold text-slate-950 dark:text-white">
                    Live Rate Estimator
                  </h3>
                  <span className="text-xs text-slate-500 font-medium">Pay-per-activation</span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                  <div>
                    <label htmlFor="est-country" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-2">
                      Country origin
                    </label>
                    <select
                      id="est-country"
                      value={selectedCountryId}
                      onChange={e => setSelectedCountryId(e.target.value)}
                      className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-sm font-medium text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-sky-600/30 focus:border-sky-600"
                    >
                      {countries.map(c => (
                        <option key={c.id} value={c.id}>
                          {c.flag} {c.name} ({c.dialCode}) · {c.availableCount} available
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label htmlFor="est-service" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-2">
                      Destination service
                    </label>
                    <select
                      id="est-service"
                      value={selectedServiceId}
                      onChange={e => setSelectedServiceId(e.target.value)}
                      className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-sm font-medium text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-sky-600/30 focus:border-sky-600"
                    >
                      {services.map(s => (
                        <option key={s.id} value={s.id}>
                          {s.name} ({s.category})
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              </div>

              <div className="mt-8 pt-6 border-t border-slate-100 dark:border-slate-800 flex flex-col sm:flex-row sm:items-end justify-between gap-6">
                <div>
                  <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
                    Unit price per verification code
                  </div>
                  <div className="mt-1 flex items-baseline gap-2">
                    <span className="font-display text-4xl font-bold text-slate-950 dark:text-white tabular-nums">
                      ${calculatedPrice.toFixed(2)}
                    </span>
                    <span className="text-sm text-slate-500">USD</span>
                  </div>
                  <div className="mt-1 text-xs text-slate-500 tabular-nums">
                    {selectedCountry?.availableCount ?? 0} lines ready · 100% refund if code does not arrive
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => onNavigate('/numbers')}
                  className="px-6 py-3 rounded-lg bg-sky-600 hover:bg-sky-700 text-white text-sm font-semibold transition-colors whitespace-nowrap shrink-0"
                >
                  Reserve Number
                </button>
              </div>
            </div>

            {/* Infrastructure Visual Card */}
            <div className="lg:col-span-5 bg-slate-950 border border-slate-800 rounded-2xl overflow-hidden flex flex-col justify-between">
              <div className="relative flex-1 min-h-[220px] bg-slate-900">
                <img
                  src={infrastructureImg}
                  alt="Carrier routing server racks and optical fiber infrastructure"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-slate-950 via-slate-950/30 to-transparent" />
              </div>
              <div className="p-6 text-white">
                <h3 className="font-display text-lg font-bold">Direct Carrier Routing</h3>
                <p className="mt-1.5 text-sm text-slate-400 leading-relaxed">
                  Degraded lines rotate out automatically. Active SMS gateways stay isolated per verification session for clean privacy hygiene.
                </p>
              </div>
            </div>
          </div>

          {/* 3-Step Workflow List */}
          <div className="pt-8 border-t border-slate-200 dark:border-slate-800 grid grid-cols-1 md:grid-cols-3 gap-10">
            {capabilities.map(item => (
              <div key={item.num}>
                <div className="font-mono text-xs font-semibold text-sky-600 dark:text-sky-400 mb-2">
                  {item.num}
                </div>
                <h3 className="font-display text-lg font-bold text-slate-950 dark:text-white">
                  {item.title}
                </h3>
                <p className="mt-2 text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                  {item.desc}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Supported Services Table Preview */}
      <section className="max-w-7xl mx-auto px-6 lg:px-8 py-20">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-10">
          <div>
            <h2 className="font-display text-3xl font-bold tracking-tight text-slate-950 dark:text-white">
              Popular verification catalogs
            </h2>
            <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
              Instant compatibility across messaging, social networks, commerce, and finance applications.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('/services')}
            className="text-sm font-semibold text-sky-600 dark:text-sky-400 hover:underline whitespace-nowrap shrink-0"
          >
            Browse all services
          </button>
        </div>

        <div className="border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden bg-white dark:bg-slate-900">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 dark:bg-slate-800/60 border-b border-slate-200 dark:border-slate-800 text-xs font-semibold text-slate-500 dark:text-slate-400">
                <tr>
                  <th className="px-6 py-3.5">Service</th>
                  <th className="px-6 py-3.5">Category</th>
                  <th className="px-6 py-3.5 text-right">Starting rate</th>
                  <th className="px-6 py-3.5">Protection</th>
                  <th className="px-6 py-3.5 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {services.slice(0, 8).map(svc => {
                  const rate = ((svc.basePrice + 0.25) * (1 + (svc.markupPercent ?? 35) / 100)).toFixed(2);
                  return (
                    <tr key={svc.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors">
                      <td className="px-6 py-3.5 font-semibold text-slate-900 dark:text-white">
                        {svc.name}
                      </td>
                      <td className="px-6 py-3.5 text-slate-500 dark:text-slate-400 capitalize">
                        {svc.category}
                      </td>
                      <td className="px-6 py-3.5 text-right font-mono font-semibold text-slate-900 dark:text-white tabular-nums">
                        ${rate}
                      </td>
                      <td className="px-6 py-3.5 text-xs text-emerald-700 dark:text-emerald-400 font-medium">
                        Auto-refund on expiry
                      </td>
                      <td className="px-6 py-3.5 text-right">
                        <button
                          type="button"
                          onClick={() => onNavigate('/numbers')}
                          className="text-xs font-semibold text-sky-600 dark:text-sky-400 hover:underline whitespace-nowrap"
                        >
                          Select line
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      {/* Developer API Split */}
      <section className="border-t border-slate-200 dark:border-slate-800/80 bg-slate-950 text-white py-20">
        <div className="max-w-7xl mx-auto px-6 lg:px-8 grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
          <div className="lg:col-span-5 space-y-6">
            <h2 className="font-display text-3xl sm:text-4xl font-bold tracking-tight">
              Automate verifications with one REST endpoint.
            </h2>
            <p className="text-sm sm:text-base text-slate-400 leading-relaxed">
              Integrate automated number provisioning, order polling, and SMS extraction directly into QA suites, CI pipelines, and internal dashboards.
            </p>
            <ul className="space-y-3 text-sm text-slate-300 border-t border-slate-800 pt-6">
              <li className="flex items-start gap-2.5">
                <Terminal className="w-4 h-4 text-sky-400 mt-0.5 shrink-0" />
                <span>Scoped bearer API keys with instant revocation</span>
              </li>
              <li className="flex items-start gap-2.5">
                <Globe className="w-4 h-4 text-sky-400 mt-0.5 shrink-0" />
                <span>Real-time polling endpoints and webhook dispatch</span>
              </li>
              <li className="flex items-start gap-2.5">
                <ShieldCheck className="w-4 h-4 text-sky-400 mt-0.5 shrink-0" />
                <span>Automatic refund ledger updates on timeout</span>
              </li>
            </ul>
            <div className="pt-2">
              <button
                type="button"
                onClick={() => onNavigate('/api')}
                className="px-5 py-2.5 rounded-lg bg-white text-slate-950 hover:bg-slate-100 text-sm font-semibold transition-colors whitespace-nowrap"
              >
                Read API Documentation
              </button>
            </div>
          </div>

          <div className="lg:col-span-7">
            <div className="rounded-xl border border-slate-800 bg-slate-900 overflow-hidden">
              <div className="flex items-center justify-between px-4 py-3 border-b border-slate-800 text-xs text-slate-400">
                <span className="font-mono">POST /v1/numbers/purchase</span>
                <button
                  type="button"
                  onClick={handleCopyCurl}
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-300 hover:text-white transition-colors"
                >
                  {copiedCurl ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copiedCurl ? 'Copied' : 'Copy'}</span>
                </button>
              </div>
              <pre className="p-6 text-xs sm:text-sm font-mono leading-relaxed text-slate-200 overflow-x-auto">
                <code>{curlSnippet}</code>
              </pre>
              <div className="px-6 py-5 border-t border-slate-800 bg-slate-950/60">
                <div className="text-[11px] font-mono text-slate-500 mb-2">Response (200 OK)</div>
                <pre className="text-xs font-mono text-sky-300 overflow-x-auto">
{`{
  "success": true,
  "orderId": "ORD-94182",
  "number": "+1 (555) 019-3382",
  "expiresInSeconds": 1200,
  "status": "waiting_sms"
}`}
                </pre>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* FAQ Section */}
      <section className="max-w-4xl mx-auto px-6 lg:px-8 py-20">
        <div className="mb-10">
          <h2 className="font-display text-3xl font-bold tracking-tight text-slate-950 dark:text-white">
            Frequently asked questions
          </h2>
        </div>

        <div className="divide-y divide-slate-200 dark:divide-slate-800 border-t border-b border-slate-200 dark:border-slate-800">
          {faqs.map((faq, idx) => {
            const isOpen = activeFaq === idx;
            return (
              <div key={idx}>
                <button
                  type="button"
                  onClick={() => setActiveFaq(isOpen ? null : idx)}
                  className="w-full py-5 flex items-center justify-between gap-4 text-left font-semibold text-base text-slate-950 dark:text-white hover:text-sky-600 dark:hover:text-sky-400 transition-colors"
                >
                  <span>{faq.q}</span>
                  <ChevronDown
                    className={`w-4 h-4 text-slate-400 shrink-0 transition-transform duration-200 ${
                      isOpen ? 'rotate-180' : ''
                    }`}
                  />
                </button>
                {isOpen && (
                  <p className="pb-5 text-sm text-slate-600 dark:text-slate-400 leading-relaxed max-w-2xl">
                    {faq.a}
                  </p>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* Closing CTA Band */}
      <section className="border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0c1220] py-20">
        <div className="max-w-4xl mx-auto px-6 lg:px-8 text-center">
          <h2 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-slate-950 dark:text-white">
            Start verifying from one web workspace.
          </h2>
          <p className="mt-4 text-base text-slate-600 dark:text-slate-400 max-w-xl mx-auto">
            No app installs or monthly subscriptions. Top up with FimiPay, cards, or bank transfer and pay per delivered code.
          </p>
          <div className="mt-8 flex flex-wrap items-center justify-center gap-4">
            <button
              type="button"
              onClick={() => onNavigate(currentUser ? '/dashboard' : '/register')}
              className="px-6 py-3 rounded-lg bg-slate-900 hover:bg-slate-800 dark:bg-white dark:hover:bg-slate-100 text-white dark:text-slate-950 text-sm font-semibold transition-colors whitespace-nowrap"
            >
              {currentUser ? 'Go to Dashboard' : 'Start Free Account'}
            </button>
            <button
              type="button"
              onClick={() => onNavigate('/contact')}
              className="px-6 py-3 rounded-lg border border-slate-300 dark:border-slate-700 hover:border-slate-900 dark:hover:border-slate-400 text-slate-800 dark:text-slate-200 text-sm font-semibold transition-colors whitespace-nowrap"
            >
              Contact Sales
            </button>
          </div>
        </div>
      </section>
    </div>
  );
};
