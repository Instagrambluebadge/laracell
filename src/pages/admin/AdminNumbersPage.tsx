import React, { useState } from 'react';
import { useLaracell } from '../../hooks/useLaracell';
import { ServiceItem, Country } from '../../types';
import { Modal } from '../../components/common/Modal';
import {
  Smartphone,
  Percent,
  DollarSign,
  TrendingUp,
  TrendingDown,
  Save,
  CheckCircle2,
  Clock,
  Radio,
  Search,
  Plus,
  Minus,
  Edit2,
  Sparkles,
  ArrowRight,
  Globe,
  Sliders,
  Filter,
} from 'lucide-react';

export const AdminNumbersPage: React.FC = () => {
  const { settings, orders, countries, services, currentUser, store } = useLaracell();
  const [markupPercent, setMarkupPercent] = useState<number>(settings.defaultMarkupPercent || 35);
  const [savedNotice, setSavedNotice] = useState(false);
  const [activeTab, setActiveTab] = useState<'services' | 'countries' | 'markup' | 'leases'>('services');

  // Search & Filter
  const [searchService, setSearchService] = useState('');
  const [searchCountry, setSearchCountry] = useState('');

  // Bulk Price Update Modal State
  const [isBulkModalOpen, setIsBulkModalOpen] = useState(false);
  const [bulkMode, setBulkMode] = useState<'increase' | 'decrease'>('increase');
  const [bulkPercentage, setBulkPercentage] = useState<number>(10);
  const [bulkCategory, setBulkCategory] = useState<string>('all');
  const [bulkReason, setBulkReason] = useState<string>('Periodic wholesale margin adjustment');
  const [bulkSuccessNotice, setBulkSuccessNotice] = useState<string | null>(null);

  // Edit Single Service Modal State
  const [editingService, setEditingService] = useState<ServiceItem | null>(null);
  const [serviceBasePrice, setServiceBasePrice] = useState<number>(0.35);
  const [serviceMarkup, setServiceMarkup] = useState<number>(35);
  const [serviceCustomerPrice, setServiceCustomerPrice] = useState<number>(0.47);

  // Edit Single Country Modal State
  const [editingCountry, setEditingCountry] = useState<Country | null>(null);
  const [countryBasePrice, setCountryBasePrice] = useState<number>(0.30);
  const [countryMarkup, setCountryMarkup] = useState<number>(35);

  // Feedback Toast
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3000);
  };

  const activeOrders = orders.filter(o => o.status === 'waiting_sms');

  // Save Global Markup %
  const handleSaveMarkup = (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser) return;

    store.updateSettings(
      currentUser.id,
      { defaultMarkupPercent: markupPercent },
      `Updated global default retail markup to ${markupPercent}%`
    );
    setSavedNotice(true);
    showToast(`Global markup updated to ${markupPercent}%`);
    setTimeout(() => setSavedNotice(false), 2500);
  };

  // 1-Click Inline Stepper for Service
  const handleInlineServiceAdjust = (s: ServiceItem, delta: number) => {
    if (!currentUser) return;
    store.adjustServicePrice(
      currentUser.id,
      s.id,
      delta,
      'dollar',
      `Inline adjustment of ${delta >= 0 ? '+' : ''}$${delta} on ${s.name}`
    );
    showToast(`${delta >= 0 ? 'Increased' : 'Decreased'} ${s.name} price by $${Math.abs(delta).toFixed(2)}`);
  };

  // 1-Click Inline Stepper for Country Line
  const handleInlineCountryAdjust = (c: Country, delta: number) => {
    if (!currentUser) return;
    const newBase = Math.max(0.10, Number((c.basePrice + delta).toFixed(2)));
    const newCust = Number((newBase * (1 + (c.markupPercent || 35) / 100)).toFixed(2));
    store.updateCountry(c.id, {
      basePrice: newBase,
      customerPrice: newCust,
    });
    showToast(`${delta >= 0 ? 'Increased' : 'Decreased'} ${c.name} line fee by $${Math.abs(delta).toFixed(2)}`);
  };

  // Open Edit Service Modal
  const handleOpenEditService = (s: ServiceItem) => {
    setEditingService(s);
    setServiceBasePrice(s.basePrice);
    setServiceMarkup(s.markupPercent);
    setServiceCustomerPrice(s.customerPrice);
  };

  const handleSaveServiceEdit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingService || !currentUser) return;

    store.updateServicePrice(
      currentUser.id,
      editingService.id,
      {
        basePrice: serviceBasePrice,
        markupPercent: serviceMarkup,
        customerPrice: serviceCustomerPrice,
      },
      `Configured custom price for ${editingService.name}`
    );
    showToast(`Updated pricing for ${editingService.name}`);
    setEditingService(null);
  };

  // Open Edit Country Modal
  const handleOpenEditCountry = (c: Country) => {
    setEditingCountry(c);
    setCountryBasePrice(c.basePrice);
    setCountryMarkup(c.markupPercent);
  };

  const handleSaveCountryEdit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingCountry) return;

    const newCust = Number((countryBasePrice * (1 + countryMarkup / 100)).toFixed(2));
    store.updateCountry(editingCountry.id, {
      basePrice: countryBasePrice,
      markupPercent: countryMarkup,
      customerPrice: newCust,
    });
    showToast(`Updated line rate for ${editingCountry.name}`);
    setEditingCountry(null);
  };

  // Execute Bulk Update
  const handleExecuteBulkUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser) return;

    const res = await store.bulkUpdateServicePrices(currentUser.id, {
      percentage: bulkPercentage,
      mode: bulkMode,
      category: bulkCategory === 'all' ? undefined : bulkCategory,
      reason: bulkReason || `Bulk ${bulkMode} of ${bulkPercentage}% across services`,
    });

    if (res.success) {
      setBulkSuccessNotice(res.message || `Successfully applied ${bulkMode === 'increase' ? '+' : '-'}${bulkPercentage}% to ${res.count} services!`);
      showToast(`Bulk updated ${res.count} services (${bulkMode === 'increase' ? '+' : '-'}${bulkPercentage}%)`);
      setTimeout(() => {
        setIsBulkModalOpen(false);
        setBulkSuccessNotice(null);
      }, 1600);
    }
  };

  const filteredServices = services.filter(s =>
    s.name.toLowerCase().includes(searchService.toLowerCase()) ||
    s.category.toLowerCase().includes(searchService.toLowerCase())
  );

  const filteredCountries = countries.filter(c =>
    c.name.toLowerCase().includes(searchCountry.toLowerCase()) ||
    c.code.toLowerCase().includes(searchCountry.toLowerCase()) ||
    c.dialCode.includes(searchCountry)
  );

  const targetBulkCount = services.filter(s =>
    bulkCategory === 'all' ? true : s.category === bulkCategory
  ).length;

  return (
    <div className="space-y-6">
      {/* Toast Notification */}
      {toastMessage && (
        <div className="fixed bottom-6 right-6 z-50 flex items-center gap-2 bg-slate-900 text-white px-4 py-3 rounded-2xl shadow-2xl border border-slate-700 text-xs font-bold animate-in fade-in slide-in-from-bottom-3">
          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
          <span>{toastMessage}</span>
        </div>
      )}

      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="px-2 py-0.5 rounded-md bg-purple-100 dark:bg-purple-950 text-purple-700 dark:text-purple-300 font-bold text-[10px] uppercase tracking-wide">
              Carrier Lines &amp; SMS Rates
            </span>
          </div>
          <h1 className="text-2xl font-black text-slate-900 dark:text-white mt-1">
            Numbers &amp; SMS Cost Directorate
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Increase or decrease number and SMS costs yourself, configure global wholesale margins, or bulk update all service prices by percentage.
          </p>
        </div>

        {/* Action Button: Bulk Update */}
        <div className="flex items-center gap-2.5">
          <button
            onClick={() => setIsBulkModalOpen(true)}
            className="px-4 py-2.5 rounded-xl bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-700 hover:to-indigo-700 text-white font-bold text-xs shadow-md shadow-purple-500/20 flex items-center gap-2 transition-all hover:scale-[1.02] active:scale-[0.98]"
          >
            <Sparkles className="w-4 h-4 text-amber-300" />
            <span>⚡ Bulk Update Prices by %</span>
          </button>
        </div>
      </div>

      {/* Navigation Tabs */}
      <div className="flex items-center gap-2 border-b border-slate-200 dark:border-slate-800 pb-2 overflow-x-auto scrollbar-none">
        <button
          onClick={() => setActiveTab('services')}
          className={`px-4 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-2 whitespace-nowrap ${
            activeTab === 'services'
              ? 'bg-purple-600 text-white shadow-xs'
              : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-400 border border-slate-200 dark:border-slate-800 hover:text-slate-900'
          }`}
        >
          <Radio className="w-3.5 h-3.5" />
          <span>Service &amp; SMS Costs ({services.length})</span>
        </button>

        <button
          onClick={() => setActiveTab('countries')}
          className={`px-4 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-2 whitespace-nowrap ${
            activeTab === 'countries'
              ? 'bg-purple-600 text-white shadow-xs'
              : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-400 border border-slate-200 dark:border-slate-800 hover:text-slate-900'
          }`}
        >
          <Globe className="w-3.5 h-3.5" />
          <span>Country Line Rates ({countries.length})</span>
        </button>

        <button
          onClick={() => setActiveTab('markup')}
          className={`px-4 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-2 whitespace-nowrap ${
            activeTab === 'markup'
              ? 'bg-purple-600 text-white shadow-xs'
              : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-400 border border-slate-200 dark:border-slate-800 hover:text-slate-900'
          }`}
        >
          <Percent className="w-3.5 h-3.5" />
          <span>Global Markup Formula</span>
        </button>

        <button
          onClick={() => setActiveTab('leases')}
          className={`px-4 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-2 whitespace-nowrap ${
            activeTab === 'leases'
              ? 'bg-purple-600 text-white shadow-xs'
              : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-400 border border-slate-200 dark:border-slate-800 hover:text-slate-900'
          }`}
        >
          <Smartphone className="w-3.5 h-3.5" />
          <span>Active Leases ({activeOrders.length})</span>
        </button>
      </div>

      {/* --- TAB 1: SERVICE & SMS COSTS DIRECTORY --- */}
      {activeTab === 'services' && (
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white dark:bg-slate-900 p-4 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xs">
            <div>
              <h3 className="font-bold text-sm text-slate-900 dark:text-white">Individual Service Rates &amp; Costs</h3>
              <p className="text-xs text-slate-500">Quickly adjust base wholesale cost or retail price for any service</p>
            </div>
            <div className="relative w-full sm:w-64">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchService}
                onChange={e => setSearchService(e.target.value)}
                placeholder="Search service..."
                className="w-full pl-9 pr-3 py-1.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs"
              />
            </div>
          </div>

          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl shadow-xs overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 dark:bg-slate-800/60 border-b border-slate-200 dark:border-slate-800 text-slate-500 font-bold uppercase tracking-wider">
                  <tr>
                    <th className="px-5 py-3.5">Service</th>
                    <th className="px-5 py-3.5">Wholesale Base Cost</th>
                    <th className="px-5 py-3.5">Markup</th>
                    <th className="px-5 py-3.5">Retail Price (Customer)</th>
                    <th className="px-5 py-3.5 text-center">Increase / Decrease Price</th>
                    <th className="px-5 py-3.5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {filteredServices.map(s => (
                    <tr key={s.id} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/40">
                      <td className="px-5 py-3.5 font-bold text-slate-900 dark:text-white flex items-center gap-2.5">
                        <div className="w-7 h-7 rounded-lg bg-purple-50 dark:bg-purple-950 text-purple-600 flex items-center justify-center font-bold text-xs shrink-0">
                          {s.name.charAt(0)}
                        </div>
                        <div>
                          <div>{s.name}</div>
                          <span className="text-[10px] text-slate-400 capitalize">{s.category}</span>
                        </div>
                      </td>
                      <td className="px-5 py-3.5 font-mono font-bold text-slate-900 dark:text-white">
                        ${s.basePrice.toFixed(2)}
                      </td>
                      <td className="px-5 py-3.5 font-mono text-purple-600 font-bold">
                        +{s.markupPercent}%
                      </td>
                      <td className="px-5 py-3.5 font-mono font-bold text-sm text-slate-900 dark:text-white">
                        ${s.customerPrice.toFixed(2)}
                      </td>
                      <td className="px-5 py-3.5">
                        <div className="flex items-center justify-center gap-1">
                          <button
                            type="button"
                            onClick={() => handleInlineServiceAdjust(s, -0.05)}
                            className="px-2 py-1 rounded-lg bg-rose-50 dark:bg-rose-950/40 text-rose-600 hover:bg-rose-100 font-mono font-bold text-[11px] flex items-center gap-0.5"
                          >
                            <Minus className="w-3 h-3" /> $0.05
                          </button>
                          <button
                            type="button"
                            onClick={() => handleInlineServiceAdjust(s, 0.05)}
                            className="px-2 py-1 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 hover:bg-emerald-100 font-mono font-bold text-[11px] flex items-center gap-0.5"
                          >
                            <Plus className="w-3 h-3" /> $0.05
                          </button>
                        </div>
                      </td>
                      <td className="px-5 py-3.5 text-right">
                        <button
                          onClick={() => handleOpenEditService(s)}
                          className="px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-purple-50 hover:text-purple-600 text-slate-700 font-bold text-xs transition-colors inline-flex items-center gap-1"
                        >
                          <Edit2 className="w-3.5 h-3.5" />
                          <span>Change Price</span>
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* --- TAB 2: COUNTRY LINE RATES --- */}
      {activeTab === 'countries' && (
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white dark:bg-slate-900 p-4 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xs">
            <div>
              <h3 className="font-bold text-sm text-slate-900 dark:text-white">Country Telecom Line Costs</h3>
              <p className="text-xs text-slate-500">Carrier origin base fees and sovereign line margins</p>
            </div>
            <div className="relative w-full sm:w-64">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchCountry}
                onChange={e => setSearchCountry(e.target.value)}
                placeholder="Search country..."
                className="w-full pl-9 pr-3 py-1.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs"
              />
            </div>
          </div>

          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl shadow-xs overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 dark:bg-slate-800/60 border-b border-slate-200 dark:border-slate-800 text-slate-500 font-bold uppercase tracking-wider">
                  <tr>
                    <th className="px-5 py-3.5">Country</th>
                    <th className="px-5 py-3.5">Wholesale Base Line Cost</th>
                    <th className="px-5 py-3.5">Markup</th>
                    <th className="px-5 py-3.5">Retail Price</th>
                    <th className="px-5 py-3.5 text-center">Increase / Decrease Line Cost</th>
                    <th className="px-5 py-3.5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {filteredCountries.map(c => (
                    <tr key={c.id} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/40">
                      <td className="px-5 py-3.5 font-bold text-slate-900 dark:text-white flex items-center gap-2">
                        <span className="text-lg">{c.flag}</span>
                        <div>
                          <div>{c.name}</div>
                          <span className="text-[10px] text-slate-400 font-mono">{c.code} ({c.dialCode})</span>
                        </div>
                      </td>
                      <td className="px-5 py-3.5 font-mono font-bold text-slate-900 dark:text-white">
                        ${c.basePrice.toFixed(2)}
                      </td>
                      <td className="px-5 py-3.5 font-mono text-purple-600 font-bold">
                        +{c.markupPercent}%
                      </td>
                      <td className="px-5 py-3.5 font-mono font-bold text-slate-900 dark:text-white">
                        ${c.customerPrice.toFixed(2)}
                      </td>
                      <td className="px-5 py-3.5">
                        <div className="flex items-center justify-center gap-1">
                          <button
                            type="button"
                            onClick={() => handleInlineCountryAdjust(c, -0.05)}
                            className="px-2 py-1 rounded-lg bg-rose-50 dark:bg-rose-950/40 text-rose-600 hover:bg-rose-100 font-mono font-bold text-[11px] flex items-center gap-0.5"
                          >
                            <Minus className="w-3 h-3" /> $0.05
                          </button>
                          <button
                            type="button"
                            onClick={() => handleInlineCountryAdjust(c, 0.05)}
                            className="px-2 py-1 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 hover:bg-emerald-100 font-mono font-bold text-[11px] flex items-center gap-0.5"
                          >
                            <Plus className="w-3 h-3" /> $0.05
                          </button>
                        </div>
                      </td>
                      <td className="px-5 py-3.5 text-right">
                        <button
                          onClick={() => handleOpenEditCountry(c)}
                          className="px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-purple-50 hover:text-purple-600 text-slate-700 font-bold text-xs transition-colors inline-flex items-center gap-1"
                        >
                          <Edit2 className="w-3.5 h-3.5" />
                          <span>Change Rate</span>
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* --- TAB 3: GLOBAL FORMULA & MARKUP --- */}
      {activeTab === 'markup' && (
        <div className="bg-white dark:bg-slate-900 p-6 rounded-3xl border border-slate-200 dark:border-slate-800 shadow-xs space-y-6">
          <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
            <div>
              <h3 className="font-bold text-sm text-slate-900 dark:text-white flex items-center gap-2">
                <Percent className="w-4 h-4 text-purple-600" />
                Global Telecommunications Markup Formula
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Formula: Customer Price = (Provider Base Country Cost + Service Cost) &times; (1 + Markup %)
              </p>
            </div>
            {savedNotice && (
              <span className="text-xs font-bold text-emerald-600 flex items-center gap-1">
                <CheckCircle2 className="w-4 h-4" /> Changes Applied
              </span>
            )}
          </div>

          <form onSubmit={handleSaveMarkup} className="grid grid-cols-1 sm:grid-cols-3 gap-6 items-end">
            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                Default Markup Percentage (%)
              </label>
              <div className="relative">
                <input
                  type="number"
                  min="0"
                  max="200"
                  value={markupPercent}
                  onChange={e => setMarkupPercent(parseFloat(e.target.value) || 0)}
                  className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-bold font-mono focus:outline-hidden focus:border-purple-500"
                  required
                />
                <span className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400 font-bold text-xs">
                  %
                </span>
              </div>
            </div>

            {/* Example Calculation Box */}
            <div className="p-3.5 bg-slate-50 dark:bg-slate-800/60 rounded-2xl border border-slate-200 dark:border-slate-700 text-xs space-y-1">
              <span className="text-[10px] text-slate-400 font-bold uppercase">Pricing Model Preview</span>
              <div className="flex justify-between">
                <span className="text-slate-500">Provider Wholesale Cost:</span>
                <span className="font-mono font-bold">$0.35</span>
              </div>
              <div className="flex justify-between text-purple-600 font-bold">
                <span>Customer Price:</span>
                <span className="font-mono">${(0.35 * (1 + markupPercent / 100)).toFixed(2)}</span>
              </div>
            </div>

            <div>
              <button
                type="submit"
                className="w-full py-2.5 px-4 rounded-xl bg-purple-600 hover:bg-purple-700 text-white font-bold text-xs shadow-xs transition-colors flex items-center justify-center gap-1.5"
              >
                <Save className="w-4 h-4" />
                Update Global Markup
              </button>
            </div>
          </form>
        </div>
      )}

      {/* --- TAB 4: ACTIVE LEASES --- */}
      {activeTab === 'leases' && (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl shadow-xs overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-100 dark:border-slate-800 font-bold text-sm text-slate-900 dark:text-white flex items-center justify-between">
            <span>Active Provider Leases ({activeOrders.length})</span>
            <span className="text-xs text-slate-400 font-normal">Live telecom line allocations</span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 dark:bg-slate-800/60 border-b border-slate-200 dark:border-slate-800 text-slate-500 font-bold uppercase tracking-wider">
                <tr>
                  <th className="px-6 py-3.5">Order ID</th>
                  <th className="px-6 py-3.5">User</th>
                  <th className="px-6 py-3.5">Assigned Number</th>
                  <th className="px-6 py-3.5">Country &amp; Service</th>
                  <th className="px-6 py-3.5">Price</th>
                  <th className="px-6 py-3.5">Expires</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {activeOrders.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-6 py-8 text-center text-slate-400">
                      No active line reservations at this moment.
                    </td>
                  </tr>
                ) : (
                  activeOrders.map(o => (
                    <tr key={o.id} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/40">
                      <td className="px-6 py-3.5 font-mono font-bold text-slate-900 dark:text-white">{o.id}</td>
                      <td className="px-6 py-3.5 text-slate-600 dark:text-slate-300 font-mono">{o.userId}</td>
                      <td className="px-6 py-3.5 font-mono font-bold text-sky-600 dark:text-sky-400">{o.number}</td>
                      <td className="px-6 py-3.5">
                        {o.countryFlag} {o.countryName} &bull; {o.serviceName}
                      </td>
                      <td className="px-6 py-3.5 font-mono font-bold">${o.price.toFixed(2)}</td>
                      <td className="px-6 py-3.5 text-slate-500">
                        {new Date(o.expiresAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* --- BULK PRICE UPDATE MODAL --- */}
      {isBulkModalOpen && (
        <Modal
          isOpen={isBulkModalOpen}
          onClose={() => setIsBulkModalOpen(false)}
          title="⚡ Bulk Update Service Prices by Percentage"
          subtitle="Increase or decrease prices for all services or specific categories by percentage."
          maxWidth="md"
        >
          {bulkSuccessNotice ? (
            <div className="p-6 text-center space-y-3">
              <div className="w-12 h-12 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center mx-auto">
                <CheckCircle2 className="w-6 h-6" />
              </div>
              <h3 className="font-bold text-base text-slate-900 dark:text-white">Pricing Updated Successfully</h3>
              <p className="text-xs text-slate-500">{bulkSuccessNotice}</p>
            </div>
          ) : (
            <form onSubmit={handleExecuteBulkUpdate} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                  1. Direction
                </label>
                <div className="grid grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={() => setBulkMode('increase')}
                    className={`p-3 rounded-2xl border text-left transition-all flex items-center gap-2.5 ${
                      bulkMode === 'increase'
                        ? 'border-emerald-500 bg-emerald-50/50 dark:bg-emerald-950/30 text-emerald-900 dark:text-emerald-200'
                        : 'border-slate-200 dark:border-slate-700'
                    }`}
                  >
                    <TrendingUp className="w-5 h-5 text-emerald-600" />
                    <div>
                      <div className="font-bold text-xs text-emerald-800 dark:text-emerald-300">Increase Prices (+)</div>
                      <div className="text-[10px] text-slate-500">Raise margin</div>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => setBulkMode('decrease')}
                    className={`p-3 rounded-2xl border text-left transition-all flex items-center gap-2.5 ${
                      bulkMode === 'decrease'
                        ? 'border-amber-500 bg-amber-50/50 dark:bg-amber-950/30 text-amber-900 dark:text-amber-200'
                        : 'border-slate-200 dark:border-slate-700'
                    }`}
                  >
                    <TrendingDown className="w-5 h-5 text-amber-600" />
                    <div>
                      <div className="font-bold text-xs text-amber-800 dark:text-amber-300">Decrease Prices (-)</div>
                      <div className="text-[10px] text-slate-500">Discount or drop</div>
                    </div>
                  </button>
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="text-xs font-bold text-slate-700 dark:text-slate-300">
                    2. Percentage (%)
                  </label>
                  <span className="font-mono font-bold text-xs text-purple-600">
                    {bulkMode === 'increase' ? '+' : '-'}{bulkPercentage}%
                  </span>
                </div>
                <div className="grid grid-cols-6 gap-1.5 mb-2">
                  {[5, 10, 15, 20, 25, 30].map(pct => (
                    <button
                      key={pct}
                      type="button"
                      onClick={() => setBulkPercentage(pct)}
                      className={`py-1 rounded-lg font-mono font-bold text-xs ${
                        bulkPercentage === pct
                          ? 'bg-purple-600 text-white'
                          : 'bg-slate-100 dark:bg-slate-800 text-slate-600'
                      }`}
                    >
                      {bulkMode === 'increase' ? '+' : '-'}{pct}%
                    </button>
                  ))}
                </div>
                <input
                  type="number"
                  min="1"
                  max="100"
                  value={bulkPercentage}
                  onChange={e => setBulkPercentage(Math.max(1, parseFloat(e.target.value) || 1))}
                  className="w-full px-3.5 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-mono font-bold"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  3. Target Scope
                </label>
                <select
                  value={bulkCategory}
                  onChange={e => setBulkCategory(e.target.value)}
                  className="w-full px-3.5 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-medium"
                >
                  <option value="all">All Services ({services.length} items)</option>
                  <option value="messaging">Messaging Only</option>
                  <option value="social">Social Media Only</option>
                  <option value="finance">Finance Only</option>
                  <option value="e-commerce">E-Commerce Only</option>
                  <option value="entertainment">Entertainment Only</option>
                  <option value="other">Other Services</option>
                </select>
              </div>

              <div className="p-3 bg-purple-50 dark:bg-purple-950/40 rounded-xl border border-purple-200 dark:border-purple-800 text-xs">
                <span className="font-bold text-purple-900 dark:text-purple-200">
                  Will adjust {targetBulkCount} services by {bulkMode === 'increase' ? '+' : '-'}{bulkPercentage}%
                </span>
              </div>

              <div className="flex items-center gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setIsBulkModalOpen(false)}
                  className="flex-1 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-600 font-bold text-xs"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className={`flex-2 py-2.5 rounded-xl text-white font-bold text-xs shadow-md ${
                    bulkMode === 'increase' ? 'bg-emerald-600 hover:bg-emerald-700' : 'bg-amber-600 hover:bg-amber-700'
                  }`}
                >
                  Apply {bulkMode === 'increase' ? '+' : '-'}{bulkPercentage}% to {targetBulkCount} Services
                </button>
              </div>
            </form>
          )}
        </Modal>
      )}

      {/* --- EDIT SERVICE MODAL --- */}
      {editingService && (
        <Modal
          isOpen={Boolean(editingService)}
          onClose={() => setEditingService(null)}
          title={`Change Price: ${editingService.name}`}
          subtitle="Increase, decrease or customize base and retail pricing."
          maxWidth="sm"
        >
          <form onSubmit={handleSaveServiceEdit} className="space-y-4">
            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                Wholesale Base Rate ($ USD)
              </label>
              <input
                type="number"
                step="0.01"
                min="0.05"
                value={serviceBasePrice}
                onChange={e => {
                  const val = parseFloat(e.target.value) || 0;
                  setServiceBasePrice(val);
                  setServiceCustomerPrice(Number((val * (1 + serviceMarkup / 100)).toFixed(2)));
                }}
                className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-mono font-bold"
                required
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                Retail Markup (%)
              </label>
              <input
                type="number"
                value={serviceMarkup}
                onChange={e => {
                  const val = parseFloat(e.target.value) || 0;
                  setServiceMarkup(val);
                  setServiceCustomerPrice(Number((serviceBasePrice * (1 + val / 100)).toFixed(2)));
                }}
                className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-mono font-bold"
                required
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-emerald-700 dark:text-emerald-400 mb-1">
                Target Retail Customer Price ($ USD)
              </label>
              <input
                type="number"
                step="0.01"
                value={serviceCustomerPrice}
                onChange={e => {
                  const val = parseFloat(e.target.value) || 0;
                  setServiceCustomerPrice(val);
                  setServiceBasePrice(Math.max(0.05, Number((val / (1 + serviceMarkup / 100)).toFixed(2))));
                }}
                className="w-full px-3 py-2 bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-300 dark:border-emerald-800 rounded-xl text-xs font-mono font-bold text-emerald-700 dark:text-emerald-300"
                required
              />
            </div>

            <div className="flex items-center gap-2 pt-2">
              <button
                type="button"
                onClick={() => setEditingService(null)}
                className="flex-1 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-600 font-bold text-xs"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="flex-1 py-2 rounded-xl bg-purple-600 hover:bg-purple-700 text-white font-bold text-xs shadow-xs"
              >
                Save Price
              </button>
            </div>
          </form>
        </Modal>
      )}

      {/* --- EDIT COUNTRY MODAL --- */}
      {editingCountry && (
        <Modal
          isOpen={Boolean(editingCountry)}
          onClose={() => setEditingCountry(null)}
          title={`Configure Line Cost: ${editingCountry.name}`}
          subtitle="Adjust wholesale line carrier cost for this country."
          maxWidth="sm"
        >
          <form onSubmit={handleSaveCountryEdit} className="space-y-4">
            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                Wholesale Line Cost ($ USD)
              </label>
              <input
                type="number"
                step="0.01"
                min="0.10"
                value={countryBasePrice}
                onChange={e => setCountryBasePrice(parseFloat(e.target.value) || 0)}
                className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-mono font-bold"
                required
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                Country Markup (%)
              </label>
              <input
                type="number"
                value={countryMarkup}
                onChange={e => setCountryMarkup(parseFloat(e.target.value) || 0)}
                className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-mono font-bold"
                required
              />
            </div>

            <div className="flex items-center gap-2 pt-2">
              <button
                type="button"
                onClick={() => setEditingCountry(null)}
                className="flex-1 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-600 font-bold text-xs"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="flex-1 py-2 rounded-xl bg-purple-600 hover:bg-purple-700 text-white font-bold text-xs shadow-xs"
              >
                Save Country Rate
              </button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
};
