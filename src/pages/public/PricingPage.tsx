import React, { useState } from 'react';
import { useLaracell } from '../../hooks/useLaracell';
import { Search } from 'lucide-react';

interface PricingPageProps {
  onNavigate: (route: string) => void;
}

export const PricingPage: React.FC<PricingPageProps> = ({ onNavigate }) => {
  const { countries, services } = useLaracell();
  const [search, setSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [activeTab, setActiveTab] = useState<'activation' | 'rental'>('activation');

  const categories = ['all', 'messaging', 'social', 'e-commerce', 'finance', 'entertainment'];

  const filteredServices = services.filter(s => {
    const matchSearch = s.name.toLowerCase().includes(search.toLowerCase());
    const matchCat = selectedCategory === 'all' || s.category === selectedCategory;
    return matchSearch && matchCat;
  });

  return (
    <div className="max-w-7xl mx-auto px-6 lg:px-8 py-16 space-y-14">
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-8 pb-8 border-b border-slate-200 dark:border-slate-800">
        <div className="max-w-2xl">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400 mb-2">
            Transparent Rates · No Monthly Fees
          </p>
          <h1 className="font-display text-3xl sm:text-4xl font-extrabold tracking-tight text-slate-950 dark:text-white">
            Pay-per-SMS and number rental pricing
          </h1>
          <p className="text-base text-slate-600 dark:text-slate-400 mt-3 leading-relaxed">
            Only pay when a verification code arrives. Expired or cancelled orders refund 100% automatically to your wallet balance.
          </p>
        </div>

        {/* Segmented Billing Mode Switcher */}
        <div className="inline-flex p-1 rounded-lg bg-slate-100 dark:bg-slate-800 shrink-0">
          <button
            type="button"
            onClick={() => setActiveTab('activation')}
            className={`px-4 py-2 rounded-md text-xs font-semibold transition-colors whitespace-nowrap ${
              activeTab === 'activation'
                ? 'bg-white dark:bg-slate-900 text-slate-950 dark:text-white shadow-xs'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            One-Time Activation
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('rental')}
            className={`px-4 py-2 rounded-md text-xs font-semibold transition-colors whitespace-nowrap ${
              activeTab === 'rental'
                ? 'bg-white dark:bg-slate-900 text-slate-950 dark:text-white shadow-xs'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            Long-Term Rental
          </button>
        </div>
      </div>

      {/* Country Base Rates Grid */}
      <section>
        <h2 className="text-sm font-semibold text-slate-950 dark:text-white mb-4">
          Base country line rates
        </h2>
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 lg:grid-cols-7 gap-3">
          {countries.slice(0, 14).map(c => (
            <div
              key={c.id}
              className="p-3.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl"
            >
              <div className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                {c.flag} {c.name}
              </div>
              <div className="mt-1 text-xs text-slate-500 font-mono tabular-nums">
                From ${(c.basePrice * 1.35).toFixed(2)}
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Filter Toolbar + Pricing Matrix */}
      <section className="space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="relative w-full md:w-80">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={e => setSearch(e.target.value)}
              placeholder="Search service (WhatsApp, Google...)"
              className="w-full pl-9 pr-4 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-sky-600/30 focus:border-sky-600"
            />
          </div>

          <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg overflow-x-auto">
            {categories.map(cat => (
              <button
                type="button"
                key={cat}
                onClick={() => setSelectedCategory(cat)}
                className={`px-3 py-1.5 rounded-md text-xs font-semibold capitalize whitespace-nowrap transition-colors ${
                  selectedCategory === cat
                    ? 'bg-white dark:bg-slate-900 text-slate-950 dark:text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 dark:bg-slate-800/60 border-b border-slate-200 dark:border-slate-800 text-xs font-semibold text-slate-500">
                <tr>
                  <th className="px-6 py-3.5">Service</th>
                  <th className="px-6 py-3.5">Category</th>
                  <th className="px-6 py-3.5 text-right">US / Europe</th>
                  <th className="px-6 py-3.5 text-right">Africa / Asia</th>
                  <th className="px-6 py-3.5">Refund policy</th>
                  <th className="px-6 py-3.5 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {filteredServices.map(svc => {
                  const markup = 1 + (svc.markupPercent ?? 35) / 100;
                  const usaBase = (0.40 + svc.basePrice) * markup;
                  const asiaBase = (0.28 + svc.basePrice) * markup;
                  const usaFinal = activeTab === 'activation' ? usaBase : usaBase * 3.5;
                  const asiaFinal = activeTab === 'activation' ? asiaBase : asiaBase * 3.5;

                  return (
                    <tr key={svc.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors">
                      <td className="px-6 py-3.5 font-semibold text-slate-900 dark:text-white">{svc.name}</td>
                      <td className="px-6 py-3.5 text-slate-500 capitalize">{svc.category}</td>
                      <td className="px-6 py-3.5 text-right font-mono font-semibold text-slate-900 dark:text-white tabular-nums">
                        ${usaFinal.toFixed(2)}
                      </td>
                      <td className="px-6 py-3.5 text-right font-mono font-semibold text-slate-900 dark:text-white tabular-nums">
                        ${asiaFinal.toFixed(2)}
                      </td>
                      <td className="px-6 py-3.5 text-xs text-emerald-700 dark:text-emerald-400 font-medium">
                        100% auto-refund
                      </td>
                      <td className="px-6 py-3.5 text-right">
                        <button
                          type="button"
                          onClick={() => onNavigate('/numbers')}
                          className="text-xs font-semibold text-sky-600 dark:text-sky-400 hover:underline whitespace-nowrap"
                        >
                          Reserve number
                        </button>
                      </td>
                    </tr>
                  );
                })}
                {filteredServices.length === 0 && (
                  <tr>
                    <td colSpan={6} className="px-6 py-10 text-center text-sm text-slate-500">
                      No services matched your search filter.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      {/* Enterprise Callout */}
      <div className="p-8 rounded-2xl bg-slate-950 text-white border border-slate-800 flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div>
          <h3 className="font-display text-xl font-bold">High-volume pricing for 5,000+ SMS per day</h3>
          <p className="text-slate-400 text-sm mt-1">
            Dedicated carrier pools, custom volume discounts, and SLA-backed support for engineering teams.
          </p>
        </div>
        <button
          type="button"
          onClick={() => onNavigate('/contact')}
          className="px-5 py-2.5 rounded-lg bg-white text-slate-950 font-semibold text-sm hover:bg-slate-100 whitespace-nowrap transition-colors shrink-0"
        >
          Contact Sales
        </button>
      </div>
    </div>
  );
};
