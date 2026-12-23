import React, { useState } from 'react';
import { useLaracell } from '../../hooks/useLaracell';
import { Country } from '../../types';
import { Modal } from '../../components/common/Modal';
import {
  Globe,
  Plus,
  Minus,
  Edit2,
  Check,
  X,
  Search,
  Sparkles,
  TrendingUp,
  TrendingDown,
  Percent,
  CheckCircle2,
} from 'lucide-react';

export const AdminCountriesPage: React.FC = () => {
  const { countries, currentUser, store } = useLaracell();
  const [search, setSearch] = useState('');
  const [editingCountry, setEditingCountry] = useState<Country | null>(null);
  const [basePrice, setBasePrice] = useState<number>(0.30);
  const [markupPercent, setMarkupPercent] = useState<number>(35);
  const [customerPrice, setCustomerPrice] = useState<number>(0.40);

  // Bulk update country modal
  const [isBulkOpen, setIsBulkOpen] = useState(false);
  const [bulkMode, setBulkMode] = useState<'increase' | 'decrease'>('increase');
  const [bulkPercentage, setBulkPercentage] = useState<number>(10);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3000);
  };

  const filtered = countries.filter(c =>
    c.name.toLowerCase().includes(search.toLowerCase()) ||
    c.code.toLowerCase().includes(search.toLowerCase()) ||
    c.dialCode.includes(search)
  );

  const handleToggleActive = (c: Country) => {
    store.updateCountry(c.id, { active: !c.active });
    showToast(`${c.name} line pool set to ${!c.active ? 'Enabled' : 'Disabled'}.`);
  };

  const handleOpenEdit = (c: Country) => {
    setEditingCountry(c);
    setBasePrice(c.basePrice);
    setMarkupPercent(c.markupPercent);
    setCustomerPrice(c.customerPrice || Number((c.basePrice * (1 + (c.markupPercent || 35) / 100)).toFixed(2)));
  };

  const handleInlineAdjust = (c: Country, delta: number) => {
    if (!currentUser) return;
    const newBase = Math.max(0.10, Number((c.basePrice + delta).toFixed(2)));
    const newCust = Number((newBase * (1 + (c.markupPercent || 35) / 100)).toFixed(2));
    store.updateCountry(c.id, {
      basePrice: newBase,
      customerPrice: newCust,
    });
    showToast(`${delta >= 0 ? 'Increased' : 'Decreased'} ${c.name} base fee by $${Math.abs(delta).toFixed(2)}`);
  };

  const handleSaveEdit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingCountry) return;

    const newCust = Number((basePrice * (1 + markupPercent / 100)).toFixed(2));
    store.updateCountry(editingCountry.id, {
      basePrice,
      markupPercent,
      customerPrice: newCust,
    });
    showToast(`Updated pricing for ${editingCountry.name}`);
    setEditingCountry(null);
  };

  const handleExecuteBulk = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser) return;

    const res = await store.bulkUpdateCountryPrices(currentUser.id, {
      percentage: bulkPercentage,
      mode: bulkMode,
      reason: `Bulk ${bulkMode} of country lines by ${bulkPercentage}%`,
    });

    if (res.success) {
      showToast(res.message || 'Updated all country rates.');
      setIsBulkOpen(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Toast */}
      {toastMessage && (
        <div className="fixed bottom-6 right-6 z-50 flex items-center gap-2 bg-slate-900 text-white px-4 py-3 rounded-2xl shadow-2xl border border-slate-700 text-xs font-bold animate-in fade-in slide-in-from-bottom-3">
          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
          <span>{toastMessage}</span>
        </div>
      )}

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black text-slate-900 dark:text-white">Country Telecom Pools</h1>
          <p className="text-xs text-slate-500 mt-1">
            Enable or disable sovereign origin destinations and adjust carrier base fees.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            onClick={() => setIsBulkOpen(true)}
            className="px-3.5 py-2 rounded-xl bg-purple-600 hover:bg-purple-700 text-white font-bold text-xs shadow-xs flex items-center gap-1.5"
          >
            <Sparkles className="w-3.5 h-3.5 text-amber-300" />
            <span>Bulk Adjust Country Fees</span>
          </button>

          <div className="relative w-full sm:w-64">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={e => setSearch(e.target.value)}
              placeholder="Search country..."
              className="w-full pl-9 pr-3.5 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl text-xs font-medium focus:outline-hidden"
            />
          </div>
        </div>
      </div>

      {/* Countries Table */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 dark:bg-slate-800/60 border-b border-slate-200 dark:border-slate-800 text-slate-500 font-bold uppercase tracking-wider">
              <tr>
                <th className="px-6 py-4">Country</th>
                <th className="px-6 py-4">ISO &amp; Dial Code</th>
                <th className="px-6 py-4">Wholesale Base Cost</th>
                <th className="px-6 py-4">Markup</th>
                <th className="px-6 py-4">Retail Line Rate</th>
                <th className="px-6 py-4 text-center">Quick Adjust</th>
                <th className="px-6 py-4">Status</th>
                <th className="px-6 py-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {filtered.map(c => (
                <tr key={c.id} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/40">
                  <td className="px-6 py-4 font-bold text-slate-900 dark:text-white flex items-center gap-2">
                    <span className="text-xl">{c.flag}</span>
                    <span>{c.name}</span>
                  </td>
                  <td className="px-6 py-4 font-mono text-slate-500">
                    {c.code} ({c.dialCode})
                  </td>
                  <td className="px-6 py-4 font-mono font-bold">
                    ${c.basePrice.toFixed(2)}
                  </td>
                  <td className="px-6 py-4 font-mono text-purple-600 font-bold">
                    +{c.markupPercent}%
                  </td>
                  <td className="px-6 py-4 font-mono font-bold text-slate-900 dark:text-white">
                    ${c.customerPrice.toFixed(2)}
                  </td>
                  <td className="px-6 py-4 text-center">
                    <div className="flex items-center justify-center gap-1">
                      <button
                        type="button"
                        onClick={() => handleInlineAdjust(c, -0.05)}
                        className="px-2 py-1 rounded-lg bg-rose-50 dark:bg-rose-950 text-rose-600 font-mono font-bold text-[11px] hover:bg-rose-100 flex items-center gap-0.5"
                      >
                        <Minus className="w-3 h-3" /> $0.05
                      </button>
                      <button
                        type="button"
                        onClick={() => handleInlineAdjust(c, 0.05)}
                        className="px-2 py-1 rounded-lg bg-emerald-50 dark:bg-emerald-950 text-emerald-600 font-mono font-bold text-[11px] hover:bg-emerald-100 flex items-center gap-0.5"
                      >
                        <Plus className="w-3 h-3" /> $0.05
                      </button>
                    </div>
                  </td>
                  <td className="px-6 py-4">
                    <span
                      className={`px-2 py-0.5 rounded-full font-bold text-[10px] ${
                        c.active ? 'bg-emerald-50 text-emerald-600' : 'bg-rose-50 text-rose-600'
                      }`}
                    >
                      {c.active ? 'Enabled' : 'Disabled'}
                    </span>
                  </td>
                  <td className="px-6 py-4 text-right">
                    <div className="flex items-center justify-end gap-1.5">
                      <button
                        onClick={() => handleOpenEdit(c)}
                        className="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs"
                      >
                        Edit Price
                      </button>
                      <button
                        onClick={() => handleToggleActive(c)}
                        className={`px-2.5 py-1 rounded-lg font-bold text-xs ${
                          c.active ? 'bg-rose-50 text-rose-600 hover:bg-rose-100' : 'bg-emerald-50 text-emerald-600 hover:bg-emerald-100'
                        }`}
                      >
                        {c.active ? 'Disable' : 'Enable'}
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Edit Modal */}
      {editingCountry && (
        <Modal
          isOpen={Boolean(editingCountry)}
          onClose={() => setEditingCountry(null)}
          title={`Configure Country: ${editingCountry.name}`}
          subtitle="Adjust wholesale provider cost and retail customer margin"
          maxWidth="sm"
        >
          <form onSubmit={handleSaveEdit} className="space-y-4">
            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                Wholesale Carrier Base Cost ($ USD)
              </label>
              <input
                type="number"
                step="0.01"
                min="0.10"
                value={basePrice}
                onChange={e => setBasePrice(parseFloat(e.target.value) || 0)}
                className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-mono font-bold"
                required
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                Markup Percentage (%)
              </label>
              <input
                type="number"
                value={markupPercent}
                onChange={e => setMarkupPercent(parseFloat(e.target.value) || 0)}
                className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-mono font-bold"
                required
              />
            </div>

            <button
              type="submit"
              className="w-full py-2.5 rounded-xl bg-purple-600 hover:bg-purple-700 text-white font-bold text-xs shadow-xs transition-colors"
            >
              Save Country Pricing
            </button>
          </form>
        </Modal>
      )}

      {/* Bulk Country Modal */}
      {isBulkOpen && (
        <Modal
          isOpen={isBulkOpen}
          onClose={() => setIsBulkOpen(false)}
          title="Bulk Adjust Country Line Fees"
          subtitle="Increase or decrease carrier line rates for all sovereign destinations."
          maxWidth="sm"
        >
          <form onSubmit={handleExecuteBulk} className="space-y-4">
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setBulkMode('increase')}
                className={`py-2 px-3 rounded-xl border text-xs font-bold ${
                  bulkMode === 'increase' ? 'bg-emerald-50 text-emerald-700 border-emerald-500' : 'border-slate-200'
                }`}
              >
                Increase (+)
              </button>
              <button
                type="button"
                onClick={() => setBulkMode('decrease')}
                className={`py-2 px-3 rounded-xl border text-xs font-bold ${
                  bulkMode === 'decrease' ? 'bg-amber-50 text-amber-700 border-amber-500' : 'border-slate-200'
                }`}
              >
                Decrease (-)
              </button>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                Percentage (%)
              </label>
              <input
                type="number"
                min="1"
                max="100"
                value={bulkPercentage}
                onChange={e => setBulkPercentage(parseFloat(e.target.value) || 1)}
                className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-mono font-bold"
                required
              />
            </div>

            <button
              type="submit"
              className="w-full py-2.5 rounded-xl bg-purple-600 hover:bg-purple-700 text-white font-bold text-xs"
            >
              Apply {bulkMode === 'increase' ? '+' : '-'}{bulkPercentage}% to all {countries.length} Countries
            </button>
          </form>
        </Modal>
      )}
    </div>
  );
};
