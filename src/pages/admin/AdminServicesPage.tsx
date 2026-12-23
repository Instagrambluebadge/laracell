import React, { useState } from 'react';
import { useLaracell } from '../../hooks/useLaracell';
import { ServiceItem } from '../../types';
import { Modal } from '../../components/common/Modal';
import {
  MessageSquare,
  Plus,
  Minus,
  Edit2,
  Check,
  X,
  Search,
  Percent,
  TrendingUp,
  TrendingDown,
  DollarSign,
  Sparkles,
  RefreshCw,
  Sliders,
  CheckCircle2,
  AlertCircle,
  HelpCircle,
  ArrowRight,
} from 'lucide-react';

export const AdminServicesPage: React.FC = () => {
  const { services, currentUser, store } = useLaracell();
  const [search, setSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  
  // Single Service Edit State
  const [editingService, setEditingService] = useState<ServiceItem | null>(null);
  const [basePrice, setBasePrice] = useState<number>(0.35);
  const [markupPercent, setMarkupPercent] = useState<number>(35);
  const [customerPrice, setCustomerPrice] = useState<number>(0.47);
  const [singleEditReason, setSingleEditReason] = useState<string>('');

  // Bulk Price Update Modal State
  const [isBulkModalOpen, setIsBulkModalOpen] = useState(false);
  const [bulkMode, setBulkMode] = useState<'increase' | 'decrease'>('increase');
  const [bulkPercentage, setBulkPercentage] = useState<number>(10);
  const [bulkCategory, setBulkCategory] = useState<string>('all');
  const [bulkReason, setBulkReason] = useState<string>('Strategic periodic price adjustment');
  const [bulkSuccessNotice, setBulkSuccessNotice] = useState<string | null>(null);

  // Success toast for inline adjustments
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3500);
  };

  const categories = ['all', 'messaging', 'social', 'e-commerce', 'finance', 'entertainment', 'other'];

  const filtered = services.filter(s => {
    const matchesSearch =
      s.name.toLowerCase().includes(search.toLowerCase()) ||
      s.category.toLowerCase().includes(search.toLowerCase());
    const matchesCategory = selectedCategory === 'all' || s.category === selectedCategory;
    return matchesSearch && matchesCategory;
  });

  // Analytics Metrics
  const avgBasePrice = services.length
    ? (services.reduce((acc, s) => acc + s.basePrice, 0) / services.length).toFixed(2)
    : '0.00';
  const avgCustomerPrice = services.length
    ? (services.reduce((acc, s) => acc + s.customerPrice, 0) / services.length).toFixed(2)
    : '0.00';
  const minPriceService = services.reduce((min, s) => (s.basePrice < min.basePrice ? s : min), services[0] || { basePrice: 0, name: '-' });
  const maxPriceService = services.reduce((max, s) => (s.basePrice > max.basePrice ? s : max), services[0] || { basePrice: 0, name: '-' });

  // Toggle Service Active/Disabled
  const handleToggleActive = (s: ServiceItem) => {
    store.updateService(s.id, { active: !s.active });
    showToast(`${s.name} verification status set to ${!s.active ? 'Active' : 'Disabled'}.`);
  };

  // Open Edit Service Modal
  const handleOpenEdit = (s: ServiceItem) => {
    setEditingService(s);
    setBasePrice(s.basePrice);
    setMarkupPercent(s.markupPercent);
    setCustomerPrice(s.customerPrice);
    setSingleEditReason(`Price update for ${s.name}`);
  };

  // Change base price in single modal & sync customer price
  const handleBasePriceChange = (val: number) => {
    setBasePrice(val);
    const newCust = Number((val * (1 + markupPercent / 100)).toFixed(2));
    setCustomerPrice(newCust);
  };

  // Change markup in single modal & sync customer price
  const handleMarkupChange = (val: number) => {
    setMarkupPercent(val);
    const newCust = Number((basePrice * (1 + val / 100)).toFixed(2));
    setCustomerPrice(newCust);
  };

  // Change customer price directly & recompute base price
  const handleCustomerPriceChange = (val: number) => {
    setCustomerPrice(val);
    const ratio = 1 + markupPercent / 100;
    const newBase = Number((val / ratio).toFixed(2));
    setBasePrice(Math.max(0.05, newBase));
  };

  // Quick adjust in single modal
  const handleQuickAdjustSingle = (deltaDollars: number) => {
    const newBase = Math.max(0.05, Number((basePrice + deltaDollars).toFixed(2)));
    handleBasePriceChange(newBase);
  };

  const handleQuickAdjustSinglePercent = (deltaPct: number) => {
    const factor = 1 + deltaPct / 100;
    const newBase = Math.max(0.05, Number((basePrice * factor).toFixed(2)));
    handleBasePriceChange(newBase);
  };

  // Save Single Edit
  const handleSaveEdit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingService || !currentUser) return;

    store.updateServicePrice(
      currentUser.id,
      editingService.id,
      {
        basePrice,
        markupPercent,
        customerPrice,
      },
      singleEditReason || `Manual price adjustment for ${editingService.name}`
    );

    showToast(`Updated pricing for ${editingService.name} (Base: $${basePrice.toFixed(2)}, Retail: $${customerPrice.toFixed(2)})`);
    setEditingService(null);
  };

  // Inline Quick Adjust (Increments / Decrements with 1-click)
  const handleInlineAdjust = (service: ServiceItem, deltaDollars: number) => {
    if (!currentUser) return;
    store.adjustServicePrice(
      currentUser.id,
      service.id,
      deltaDollars,
      'dollar',
      `Inline 1-click ${deltaDollars >= 0 ? 'increase' : 'decrease'} ($${Math.abs(deltaDollars).toFixed(2)}) for ${service.name}`
    );
    const direction = deltaDollars >= 0 ? 'Increased' : 'Decreased';
    showToast(`${direction} ${service.name} price by $${Math.abs(deltaDollars).toFixed(2)}`);
  };

  // Quick percent adjust for single item inline
  const handleInlinePercentAdjust = (service: ServiceItem, deltaPercent: number) => {
    if (!currentUser) return;
    store.adjustServicePrice(
      currentUser.id,
      service.id,
      deltaPercent,
      'percent',
      `Inline 1-click ${deltaPercent >= 0 ? '+' : ''}${deltaPercent}% adjustment for ${service.name}`
    );
    showToast(`Adjusted ${service.name} price by ${deltaPercent >= 0 ? '+' : ''}${deltaPercent}%`);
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
    } else {
      setBulkSuccessNotice(res.error || 'Failed to apply bulk update.');
    }
  };

  // Targeted services count for bulk preview
  const bulkTargetServices = services.filter(s =>
    bulkCategory === 'all' ? true : s.category === bulkCategory
  );

  return (
    <div className="space-y-6">
      {/* Toast Notification */}
      {toastMessage && (
        <div className="fixed bottom-6 right-6 z-50 flex items-center gap-2 bg-slate-900 text-white px-4 py-3 rounded-2xl shadow-2xl border border-slate-700 text-xs font-bold animate-in fade-in slide-in-from-bottom-3">
          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
          <span>{toastMessage}</span>
        </div>
      )}

      {/* Header with Title and Primary Actions */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="px-2 py-0.5 rounded-md bg-purple-100 dark:bg-purple-950 text-purple-700 dark:text-purple-300 font-bold text-[10px] uppercase tracking-wide">
              Tariff &amp; Cost Control
            </span>
            <span className="text-xs text-slate-400 font-medium">Real-Time Wholesale Margins</span>
          </div>
          <h1 className="text-2xl font-black text-slate-900 dark:text-white mt-1">
            Services Catalog &amp; SMS Pricing Directorate
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Increase or decrease individual SMS and virtual number rates, or execute bulk price updates across the entire catalog by percentage.
          </p>
        </div>

        {/* Action Buttons */}
        <div className="flex items-center gap-2.5 flex-wrap">
          <button
            onClick={() => setIsBulkModalOpen(true)}
            className="px-4 py-2.5 rounded-xl bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-700 hover:to-indigo-700 text-white font-bold text-xs shadow-md shadow-purple-500/20 flex items-center gap-2 transition-all hover:scale-[1.02] active:scale-[0.98]"
          >
            <Sparkles className="w-4 h-4 text-amber-300" />
            <span>⚡ Bulk Update Prices by %</span>
          </button>
        </div>
      </div>

      {/* Pricing Insights Metrics */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="p-4 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xs">
          <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Average Wholesale Cost</span>
          <div className="text-xl font-black text-slate-900 dark:text-white mt-1 font-mono">${avgBasePrice}</div>
          <span className="text-[10px] text-slate-500">Base provider cost</span>
        </div>
        <div className="p-4 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xs">
          <span className="text-[10px] font-bold text-purple-600 dark:text-purple-400 uppercase tracking-wider block">Average Customer Retail</span>
          <div className="text-xl font-black text-purple-600 dark:text-purple-400 mt-1 font-mono">${avgCustomerPrice}</div>
          <span className="text-[10px] text-slate-500">Retail price to users</span>
        </div>
        <div className="p-4 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xs">
          <span className="text-[10px] font-bold text-emerald-600 uppercase tracking-wider block">Lowest Cost Service</span>
          <div className="text-sm font-bold text-slate-900 dark:text-white mt-1 truncate">
            {minPriceService.name} <span className="font-mono text-emerald-600">(${minPriceService.basePrice.toFixed(2)})</span>
          </div>
          <span className="text-[10px] text-slate-500">High volume channel</span>
        </div>
        <div className="p-4 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xs">
          <span className="text-[10px] font-bold text-sky-600 uppercase tracking-wider block">Total Active Services</span>
          <div className="text-xl font-black text-slate-900 dark:text-white mt-1">
            {services.filter(s => s.active).length} <span className="text-xs font-normal text-slate-400">/ {services.length}</span>
          </div>
          <span className="text-[10px] text-slate-500">Catalog verification targets</span>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="bg-white dark:bg-slate-900 p-4 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-3">
        {/* Category Pills */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 md:pb-0 scrollbar-none">
          {categories.map(cat => (
            <button
              key={cat}
              onClick={() => setSelectedCategory(cat)}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold capitalize whitespace-nowrap transition-all ${
                selectedCategory === cat
                  ? 'bg-purple-600 text-white shadow-xs'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 hover:text-slate-900'
              }`}
            >
              {cat === 'all' ? 'All Services' : cat}
            </button>
          ))}
        </div>

        {/* Search Input */}
        <div className="relative w-full md:w-72">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={e => setSearch(e.target.value)}
            placeholder="Search service name, category..."
            className="w-full pl-9 pr-3.5 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-medium focus:outline-hidden focus:border-purple-500"
          />
        </div>
      </div>

      {/* Services Table */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 dark:bg-slate-800/60 border-b border-slate-200 dark:border-slate-800 text-slate-500 font-bold uppercase tracking-wider">
              <tr>
                <th className="px-5 py-4">Service</th>
                <th className="px-5 py-4">Category</th>
                <th className="px-5 py-4">Wholesale Base Cost</th>
                <th className="px-5 py-4">Markup %</th>
                <th className="px-5 py-4">Retail Price (Customer)</th>
                <th className="px-5 py-4 text-center">Quick Adjust</th>
                <th className="px-5 py-4">Status</th>
                <th className="px-5 py-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-6 py-12 text-center text-slate-400">
                    No services found matching your search criteria.
                  </td>
                </tr>
              ) : (
                filtered.map(s => (
                  <tr key={s.id} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/40 transition-colors">
                    {/* Service Name */}
                    <td className="px-5 py-3.5 font-bold text-slate-900 dark:text-white flex items-center gap-2.5">
                      <div className="w-7 h-7 rounded-lg bg-purple-50 dark:bg-purple-950 text-purple-600 flex items-center justify-center font-bold text-xs shrink-0">
                        {s.name.charAt(0)}
                      </div>
                      <div>
                        <div className="font-bold">{s.name}</div>
                        <div className="text-[10px] text-slate-400 font-mono">id: {s.id}</div>
                      </div>
                    </td>

                    {/* Category */}
                    <td className="px-5 py-3.5 capitalize text-slate-500 font-medium">
                      <span className="px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 text-[11px]">
                        {s.category}
                      </span>
                    </td>

                    {/* Base Cost */}
                    <td className="px-5 py-3.5 font-mono font-bold text-slate-900 dark:text-white">
                      ${s.basePrice.toFixed(2)}
                    </td>

                    {/* Markup */}
                    <td className="px-5 py-3.5 font-mono text-purple-600 font-bold">
                      +{s.markupPercent}%
                    </td>

                    {/* Retail Customer Price */}
                    <td className="px-5 py-3.5">
                      <div className="flex items-center gap-1.5">
                        <span className="font-mono font-bold text-sm text-slate-900 dark:text-white">
                          ${s.customerPrice.toFixed(2)}
                        </span>
                        <span className="text-[10px] text-slate-400">USD</span>
                      </div>
                    </td>

                    {/* Quick Stepper Adjust Controls */}
                    <td className="px-5 py-3.5">
                      <div className="flex items-center justify-center gap-1">
                        <button
                          type="button"
                          onClick={() => handleInlineAdjust(s, -0.05)}
                          title="Decrease price by $0.05"
                          className="px-2 py-1 rounded-lg bg-rose-50 dark:bg-rose-950/40 text-rose-600 hover:bg-rose-100 font-mono font-bold text-[11px] transition-colors flex items-center gap-0.5"
                        >
                          <Minus className="w-3 h-3" />
                          <span>$0.05</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleInlineAdjust(s, 0.05)}
                          title="Increase price by $0.05"
                          className="px-2 py-1 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 hover:bg-emerald-100 font-mono font-bold text-[11px] transition-colors flex items-center gap-0.5"
                        >
                          <Plus className="w-3 h-3" />
                          <span>$0.05</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleInlinePercentAdjust(s, 10)}
                          title="Increase price by 10%"
                          className="px-1.5 py-1 rounded-lg bg-purple-50 dark:bg-purple-950/40 text-purple-600 hover:bg-purple-100 font-mono font-bold text-[10px] transition-colors"
                        >
                          +10%
                        </button>
                        <button
                          type="button"
                          onClick={() => handleInlinePercentAdjust(s, -10)}
                          title="Decrease price by 10%"
                          className="px-1.5 py-1 rounded-lg bg-amber-50 dark:bg-amber-950/40 text-amber-600 hover:bg-amber-100 font-mono font-bold text-[10px] transition-colors"
                        >
                          -10%
                        </button>
                      </div>
                    </td>

                    {/* Status */}
                    <td className="px-5 py-3.5">
                      <span
                        className={`px-2 py-0.5 rounded-full font-bold text-[10px] ${
                          s.active ? 'bg-emerald-50 text-emerald-600' : 'bg-rose-50 text-rose-600'
                        }`}
                      >
                        {s.active ? 'Active' : 'Disabled'}
                      </span>
                    </td>

                    {/* Actions */}
                    <td className="px-5 py-3.5 text-right">
                      <div className="flex items-center justify-end gap-1.5">
                        <button
                          onClick={() => handleOpenEdit(s)}
                          className="px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-purple-50 hover:text-purple-600 text-slate-700 font-bold text-xs transition-colors flex items-center gap-1"
                        >
                          <Edit2 className="w-3.5 h-3.5" />
                          <span>Edit Price</span>
                        </button>
                        <button
                          onClick={() => handleToggleActive(s)}
                          className={`px-2.5 py-1.5 rounded-lg font-bold text-xs transition-colors ${
                            s.active
                              ? 'bg-rose-50 text-rose-600 hover:bg-rose-100'
                              : 'bg-emerald-50 text-emerald-600 hover:bg-emerald-100'
                          }`}
                        >
                          {s.active ? 'Disable' : 'Enable'}
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* --- BULK PRICE UPDATE MODAL --- */}
      {isBulkModalOpen && (
        <Modal
          isOpen={isBulkModalOpen}
          onClose={() => setIsBulkModalOpen(false)}
          title="⚡ Bulk Update Service Prices by Percentage"
          subtitle="Apply a percentage increase or decrease across the entire services catalog or specific categories."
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
            <form onSubmit={handleExecuteBulkUpdate} className="space-y-5">
              {/* Step 1: Mode Choice (Increase vs Decrease) */}
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-2">
                  1. Price Adjustment Direction
                </label>
                <div className="grid grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={() => setBulkMode('increase')}
                    className={`p-3.5 rounded-2xl border text-left transition-all flex items-center gap-3 ${
                      bulkMode === 'increase'
                        ? 'border-emerald-500 bg-emerald-50/50 dark:bg-emerald-950/30 text-emerald-900 dark:text-emerald-200 ring-2 ring-emerald-500/20'
                        : 'border-slate-200 dark:border-slate-700 hover:border-slate-300'
                    }`}
                  >
                    <div className="w-9 h-9 rounded-xl bg-emerald-100 dark:bg-emerald-900/60 text-emerald-600 flex items-center justify-center shrink-0">
                      <TrendingUp className="w-5 h-5" />
                    </div>
                    <div>
                      <div className="font-bold text-xs text-emerald-800 dark:text-emerald-300">
                        Increase Prices (+)
                      </div>
                      <div className="text-[10px] text-slate-500">Raise margin or pass telecom fee</div>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => setBulkMode('decrease')}
                    className={`p-3.5 rounded-2xl border text-left transition-all flex items-center gap-3 ${
                      bulkMode === 'decrease'
                        ? 'border-amber-500 bg-amber-50/50 dark:bg-amber-950/30 text-amber-900 dark:text-amber-200 ring-2 ring-amber-500/20'
                        : 'border-slate-200 dark:border-slate-700 hover:border-slate-300'
                    }`}
                  >
                    <div className="w-9 h-9 rounded-xl bg-amber-100 dark:bg-amber-900/60 text-amber-600 flex items-center justify-center shrink-0">
                      <TrendingDown className="w-5 h-5" />
                    </div>
                    <div>
                      <div className="font-bold text-xs text-amber-800 dark:text-amber-300">
                        Decrease Prices (-)
                      </div>
                      <div className="text-[10px] text-slate-500">Promotional discount or price drop</div>
                    </div>
                  </button>
                </div>
              </div>

              {/* Step 2: Percentage Selection */}
              <div>
                <div className="flex items-center justify-between mb-2">
                  <label className="text-xs font-bold text-slate-700 dark:text-slate-300">
                    2. Adjustment Percentage (%)
                  </label>
                  <span className="font-mono font-bold text-xs text-purple-600">
                    {bulkMode === 'increase' ? '+' : '-'}{bulkPercentage}%
                  </span>
                </div>

                {/* Preset Pills */}
                <div className="grid grid-cols-6 gap-1.5 mb-2.5">
                  {[5, 10, 15, 20, 25, 30].map(pct => (
                    <button
                      key={pct}
                      type="button"
                      onClick={() => setBulkPercentage(pct)}
                      className={`py-1.5 rounded-xl font-mono font-bold text-xs transition-all ${
                        bulkPercentage === pct
                          ? 'bg-purple-600 text-white shadow-xs'
                          : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200'
                      }`}
                    >
                      {bulkMode === 'increase' ? '+' : '-'}{pct}%
                    </button>
                  ))}
                </div>

                {/* Custom Number Input Slider */}
                <div className="relative">
                  <input
                    type="number"
                    min="1"
                    max="100"
                    step="1"
                    value={bulkPercentage}
                    onChange={e => setBulkPercentage(Math.max(1, parseFloat(e.target.value) || 1))}
                    className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-mono font-bold focus:outline-hidden focus:border-purple-500"
                    required
                  />
                  <span className="absolute right-3.5 top-1/2 -translate-y-1/2 text-xs font-bold text-slate-400">
                    %
                  </span>
                </div>
              </div>

              {/* Step 3: Target Scope / Category */}
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                  3. Target Scope
                </label>
                <select
                  value={bulkCategory}
                  onChange={e => setBulkCategory(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-medium focus:outline-hidden focus:border-purple-500"
                >
                  <option value="all">All Services (Entire Platform - {services.length} items)</option>
                  <option value="messaging">Messaging Only (WhatsApp, Telegram, Signal, etc.)</option>
                  <option value="social">Social Media Only (Instagram, TikTok, Twitter, etc.)</option>
                  <option value="finance">Finance &amp; Banking Only (PayPal, Crypto, Stripe, etc.)</option>
                  <option value="e-commerce">E-Commerce Only (Amazon, eBay, etc.)</option>
                  <option value="entertainment">Entertainment (Netflix, Spotify, Steam, etc.)</option>
                  <option value="other">Other Services</option>
                </select>
              </div>

              {/* Live Preview Card */}
              <div className="p-3.5 bg-purple-50/60 dark:bg-purple-950/30 rounded-2xl border border-purple-200 dark:border-purple-800 text-xs space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-purple-900 dark:text-purple-200 flex items-center gap-1.5">
                    <Sparkles className="w-3.5 h-3.5 text-purple-600" />
                    Live Calculation Preview
                  </span>
                  <span className="px-2 py-0.5 rounded-full bg-purple-200 dark:bg-purple-900 text-purple-800 dark:text-purple-200 font-bold text-[10px]">
                    Affects {bulkTargetServices.length} Services
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-2 pt-1 font-mono text-[11px]">
                  <div className="p-2 rounded-xl bg-white/80 dark:bg-slate-900/80 border border-purple-100 dark:border-purple-900">
                    <span className="text-slate-400 block text-[9px] uppercase">Example: $0.40 service</span>
                    <span className="text-slate-500 line-through">$0.40</span>
                    <ArrowRight className="w-3 h-3 inline mx-1 text-slate-400" />
                    <span className="font-bold text-purple-600">
                      ${Math.max(0.05, 0.40 * (bulkMode === 'increase' ? (1 + bulkPercentage / 100) : (1 - bulkPercentage / 100))).toFixed(2)}
                    </span>
                  </div>

                  <div className="p-2 rounded-xl bg-white/80 dark:bg-slate-900/80 border border-purple-100 dark:border-purple-900">
                    <span className="text-slate-400 block text-[9px] uppercase">Example: $0.70 service</span>
                    <span className="text-slate-500 line-through">$0.70</span>
                    <ArrowRight className="w-3 h-3 inline mx-1 text-slate-400" />
                    <span className="font-bold text-purple-600">
                      ${Math.max(0.05, 0.70 * (bulkMode === 'increase' ? (1 + bulkPercentage / 100) : (1 - bulkPercentage / 100))).toFixed(2)}
                    </span>
                  </div>
                </div>
              </div>

              {/* Step 4: Audit Reason */}
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  4. Audit Log Note (Reason for change)
                </label>
                <input
                  type="text"
                  value={bulkReason}
                  onChange={e => setBulkReason(e.target.value)}
                  placeholder="e.g., Telco upstream rate update or promotional discount"
                  className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-medium focus:outline-hidden"
                  required
                />
              </div>

              {/* Submit Button */}
              <div className="flex items-center gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setIsBulkModalOpen(false)}
                  className="flex-1 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 font-bold text-xs hover:bg-slate-100"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className={`flex-2 py-2.5 rounded-xl text-white font-bold text-xs shadow-md transition-all flex items-center justify-center gap-2 ${
                    bulkMode === 'increase'
                      ? 'bg-emerald-600 hover:bg-emerald-700 shadow-emerald-500/20'
                      : 'bg-amber-600 hover:bg-amber-700 shadow-amber-500/20'
                  }`}
                >
                  <span>
                    Apply {bulkMode === 'increase' ? '+' : '-'}{bulkPercentage}% to {bulkTargetServices.length} Services
                  </span>
                </button>
              </div>
            </form>
          )}
        </Modal>
      )}

      {/* --- SINGLE SERVICE EDIT MODAL --- */}
      {editingService && (
        <Modal
          isOpen={Boolean(editingService)}
          onClose={() => setEditingService(null)}
          title={`Configure Service Pricing: ${editingService.name}`}
          subtitle="Increase or decrease costs manually, set retail markup, or adjust pass-through margin."
          maxWidth="md"
        >
          <form onSubmit={handleSaveEdit} className="space-y-4">
            {/* Quick Adjustment Chips */}
            <div className="p-3 bg-slate-50 dark:bg-slate-800/60 rounded-2xl border border-slate-200 dark:border-slate-700">
              <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block mb-2">
                1-Click Quick Price Steps
              </span>
              <div className="flex items-center gap-1.5 flex-wrap">
                <button
                  type="button"
                  onClick={() => handleQuickAdjustSingle(-0.10)}
                  className="px-2 py-1 rounded-lg bg-rose-50 dark:bg-rose-950 text-rose-600 font-mono font-bold text-xs hover:bg-rose-100"
                >
                  -$0.10
                </button>
                <button
                  type="button"
                  onClick={() => handleQuickAdjustSingle(-0.05)}
                  className="px-2 py-1 rounded-lg bg-rose-50 dark:bg-rose-950 text-rose-600 font-mono font-bold text-xs hover:bg-rose-100"
                >
                  -$0.05
                </button>
                <button
                  type="button"
                  onClick={() => handleQuickAdjustSingle(0.05)}
                  className="px-2 py-1 rounded-lg bg-emerald-50 dark:bg-emerald-950 text-emerald-600 font-mono font-bold text-xs hover:bg-emerald-100"
                >
                  +$0.05
                </button>
                <button
                  type="button"
                  onClick={() => handleQuickAdjustSingle(0.10)}
                  className="px-2 py-1 rounded-lg bg-emerald-50 dark:bg-emerald-950 text-emerald-600 font-mono font-bold text-xs hover:bg-emerald-100"
                >
                  +$0.10
                </button>
                <span className="text-slate-300 dark:text-slate-700">|</span>
                <button
                  type="button"
                  onClick={() => handleQuickAdjustSinglePercent(-10)}
                  className="px-2 py-1 rounded-lg bg-amber-50 dark:bg-amber-950 text-amber-600 font-mono font-bold text-xs hover:bg-amber-100"
                >
                  -10%
                </button>
                <button
                  type="button"
                  onClick={() => handleQuickAdjustSinglePercent(10)}
                  className="px-2 py-1 rounded-lg bg-purple-50 dark:bg-purple-950 text-purple-600 font-mono font-bold text-xs hover:bg-purple-100"
                >
                  +10%
                </button>
                <button
                  type="button"
                  onClick={() => handleQuickAdjustSinglePercent(25)}
                  className="px-2 py-1 rounded-lg bg-purple-50 dark:bg-purple-950 text-purple-600 font-mono font-bold text-xs hover:bg-purple-100"
                >
                  +25%
                </button>
              </div>
            </div>

            {/* Wholesale Base Rate */}
            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="text-xs font-bold text-slate-700 dark:text-slate-300">
                  Wholesale Base Service Cost ($ USD)
                </label>
                <span className="text-[10px] text-slate-400">Carrier acquisition rate</span>
              </div>
              <div className="relative">
                <DollarSign className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="number"
                  step="0.01"
                  min="0.05"
                  max="50"
                  value={basePrice}
                  onChange={e => handleBasePriceChange(parseFloat(e.target.value) || 0)}
                  className="w-full pl-9 pr-3.5 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-mono font-bold focus:outline-hidden focus:border-purple-500"
                  required
                />
              </div>
            </div>

            {/* Markup Margin */}
            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="text-xs font-bold text-slate-700 dark:text-slate-300">
                  Platform Markup Percentage (%)
                </label>
                <span className="text-[10px] text-purple-600 font-bold">Margin profit</span>
              </div>
              <div className="relative">
                <Percent className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="number"
                  step="1"
                  min="0"
                  max="300"
                  value={markupPercent}
                  onChange={e => handleMarkupChange(parseFloat(e.target.value) || 0)}
                  className="w-full pl-9 pr-3.5 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-mono font-bold focus:outline-hidden focus:border-purple-500"
                  required
                />
              </div>
            </div>

            {/* Direct Customer Retail Price Input */}
            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="text-xs font-bold text-slate-700 dark:text-slate-300">
                  Target Customer Retail Price ($ USD)
                </label>
                <span className="text-[10px] text-emerald-600 font-bold">What users pay</span>
              </div>
              <div className="relative">
                <DollarSign className="w-4 h-4 text-emerald-600 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="number"
                  step="0.01"
                  min="0.08"
                  value={customerPrice}
                  onChange={e => handleCustomerPriceChange(parseFloat(e.target.value) || 0)}
                  className="w-full pl-9 pr-3.5 py-2.5 bg-emerald-50/40 dark:bg-emerald-950/20 border border-emerald-200 dark:border-emerald-800 rounded-xl text-xs font-mono font-bold text-emerald-700 dark:text-emerald-300 focus:outline-hidden focus:border-emerald-500"
                  required
                />
              </div>
              <p className="text-[10px] text-slate-400 mt-1">
                Editing the retail price will automatically synchronize the base cost using the current markup ratio.
              </p>
            </div>

            {/* Reason for Audit Log */}
            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                Audit Reason
              </label>
              <input
                type="text"
                value={singleEditReason}
                onChange={e => setSingleEditReason(e.target.value)}
                placeholder="Reason for rate adjustment"
                className="w-full px-3.5 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-medium"
              />
            </div>

            <div className="flex items-center gap-3 pt-2">
              <button
                type="button"
                onClick={() => setEditingService(null)}
                className="flex-1 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-600 font-bold text-xs"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="flex-2 py-2.5 rounded-xl bg-purple-600 hover:bg-purple-700 text-white font-bold text-xs shadow-md transition-colors"
              >
                Save Service Pricing
              </button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
};

