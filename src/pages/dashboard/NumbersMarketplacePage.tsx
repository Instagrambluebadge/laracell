import React, { useState } from 'react';
import { useLaracell } from '../../hooks/useLaracell';
import { Modal } from '../../components/common/Modal';
import { Country, ServiceItem } from '../../types';
import {
  Search,
  Filter,
  Smartphone,
  CheckCircle2,
  AlertCircle,
  PlusCircle,
  Radio,
  ArrowRight,
  Clock,
  Sparkles,
  Layers,
} from 'lucide-react';

interface NumbersMarketplacePageProps {
  onNavigate: (route: string) => void;
  onOpenDeposit: () => void;
}

export const NumbersMarketplacePage: React.FC<NumbersMarketplacePageProps> = ({
  onNavigate,
  onOpenDeposit,
}) => {
  const { countries, services, currentUser, store, settings } = useLaracell();

  const [selectedCountryId, setSelectedCountryId] = useState<string>('all');
  const [selectedServiceId, setSelectedServiceId] = useState<string>('all');
  const [numberType, setNumberType] = useState<'activation' | 'rental'>('activation');
  const [search, setSearch] = useState<string>('');
  const [maxPrice, setMaxPrice] = useState<number>(5.0);

  // Modal State for purchasing
  const [pendingPurchase, setPendingPurchase] = useState<{
    country: Country;
    service: ServiceItem;
    price: number;
  } | null>(null);

  const [isPurchasing, setIsPurchasing] = useState(false);
  const [purchaseError, setPurchaseError] = useState<string | null>(null);

  // Filter countries and services
  const activeCountries = countries.filter(c => c.active);
  const activeServices = services.filter(s => s.active);

  // Generate catalog combinations
  const displayItems: Array<{
    country: Country;
    service: ServiceItem;
    price: number;
    availableCount: number;
  }> = [];

  activeCountries.forEach(country => {
    if (selectedCountryId !== 'all' && country.id !== selectedCountryId) return;

    activeServices.forEach(service => {
      if (selectedServiceId !== 'all' && service.id !== selectedServiceId) return;

      const matchesSearch =
        service.name.toLowerCase().includes(search.toLowerCase()) ||
        country.name.toLowerCase().includes(search.toLowerCase());
      if (!matchesSearch) return;

      const base = country.basePrice + service.basePrice;
      const rate = ((service.markupPercent !== undefined ? service.markupPercent : settings.defaultMarkupPercent) || 35) / 100;
      let calculated = Number((base * (1 + rate)).toFixed(2));
      if (numberType === 'rental') {
        calculated = Number((calculated * 3.5).toFixed(2)); // Rental multiplier
      }

      if (calculated <= maxPrice) {
        displayItems.push({
          country,
          service,
          price: calculated,
          availableCount: country.availableCount,
        });
      }
    });
  });

  const handleOpenPurchase = (country: Country, service: ServiceItem, price: number) => {
    setPurchaseError(null);
    setPendingPurchase({ country, service, price });
  };

  const handleConfirmPurchase = async () => {
    if (!pendingPurchase || !currentUser) return;
    setIsPurchasing(true);
    setPurchaseError(null);

    const res = await store.buyNumber(
      pendingPurchase.service.id,
      pendingPurchase.country.id,
      numberType
    );

    setIsPurchasing(false);

    if (res.success && res.order) {
      setPendingPurchase(null);
      onNavigate('/orders');
    } else {
      setPurchaseError(res.error || 'Failed to complete order');
    }
  };

  const userBalance = currentUser?.balance || 0;
  const isBalanceSufficient = pendingPurchase ? userBalance >= pendingPurchase.price : false;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      {/* Page Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <span className="text-xs font-bold uppercase tracking-wider text-sky-600 dark:text-sky-400">
            Carrier Inventory Pool
          </span>
          <h1 className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-white mt-1">
            Browse &amp; Buy Virtual Phone Numbers
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-1">
            Reserve clean cellular lines from 14+ countries with instant SMS code delivery.
          </p>
        </div>

        {/* Number Type Toggle (Activation vs Rental) */}
        <div className="inline-flex p-1 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xs">
          <button
            onClick={() => setNumberType('activation')}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition-all ${
              numberType === 'activation'
                ? 'bg-sky-600 text-white shadow-xs'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
            }`}
          >
            One-Time SMS (20 Min)
          </button>
          <button
            onClick={() => setNumberType('rental')}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition-all ${
              numberType === 'rental'
                ? 'bg-sky-600 text-white shadow-xs'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
            }`}
          >
            Number Rental (4h - 30d)
          </button>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="bg-white dark:bg-slate-900 p-5 rounded-3xl border border-slate-200 dark:border-slate-800 shadow-xs space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {/* Search Input */}
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={e => setSearch(e.target.value)}
              placeholder="Search service or country..."
              className="w-full pl-9 pr-3.5 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-medium focus:outline-hidden focus:border-sky-500"
            />
          </div>

          {/* Country Filter */}
          <div>
            <select
              value={selectedCountryId}
              onChange={e => setSelectedCountryId(e.target.value)}
              className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-medium focus:outline-hidden focus:border-sky-500"
            >
              <option value="all">🌍 All Countries (Global)</option>
              {activeCountries.map(c => (
                <option key={c.id} value={c.id}>
                  {c.flag} {c.name} ({c.dialCode})
                </option>
              ))}
            </select>
          </div>

          {/* Service Filter */}
          <div>
            <select
              value={selectedServiceId}
              onChange={e => setSelectedServiceId(e.target.value)}
              className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-medium focus:outline-hidden focus:border-sky-500"
            >
              <option value="all">📱 All Online Services (50+)</option>
              {activeServices.map(s => (
                <option key={s.id} value={s.id}>
                  {s.name} ({s.category})
                </option>
              ))}
            </select>
          </div>

          {/* Max Price Slider */}
          <div className="flex items-center gap-2 px-3 py-1 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs">
            <span className="text-slate-400 font-medium whitespace-nowrap">Max:</span>
            <input
              type="range"
              min="0.30"
              max="5.00"
              step="0.10"
              value={maxPrice}
              onChange={e => setMaxPrice(parseFloat(e.target.value))}
              className="w-full accent-sky-600"
            />
            <span className="font-bold text-slate-900 dark:text-white font-mono min-w-[45px]">
              ${maxPrice.toFixed(2)}
            </span>
          </div>
        </div>
      </div>

      {/* Available Numbers Table (Per Requirement 6) */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 dark:bg-slate-800/60 border-b border-slate-200 dark:border-slate-800 text-slate-500 font-bold uppercase tracking-wider">
              <tr>
                <th className="px-6 py-4">Country</th>
                <th className="px-6 py-4">Service</th>
                <th className="px-6 py-4">Number Allocation</th>
                <th className="px-6 py-4">Price</th>
                <th className="px-6 py-4">Pool Status</th>
                <th className="px-6 py-4 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {displayItems.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-6 py-12 text-center text-slate-400">
                    No matching numbers found. Try adjusting your filters.
                  </td>
                </tr>
              ) : (
                displayItems.slice(0, 30).map((item, idx) => (
                  <tr
                    key={`${item.country.id}-${item.service.id}-${idx}`}
                    className="hover:bg-slate-50/50 dark:hover:bg-slate-800/40 transition-colors"
                  >
                    {/* Country */}
                    <td className="px-6 py-4 font-bold text-slate-900 dark:text-white">
                      <div className="flex items-center gap-2">
                        <span className="text-xl">{item.country.flag}</span>
                        <div>
                          <span>{item.country.name}</span>
                          <span className="text-slate-400 font-normal ml-1">({item.country.dialCode})</span>
                        </div>
                      </div>
                    </td>

                    {/* Service */}
                    <td className="px-6 py-4">
                      <div className="flex items-center gap-2 font-bold text-slate-800 dark:text-slate-200">
                        <div className="w-6 h-6 rounded-lg bg-sky-50 dark:bg-sky-950 text-sky-600 dark:text-sky-400 flex items-center justify-center text-xs">
                          {item.service.name.charAt(0)}
                        </div>
                        <span>{item.service.name}</span>
                      </div>
                    </td>

                    {/* Number Type */}
                    <td className="px-6 py-4 font-mono text-slate-600 dark:text-slate-400">
                      <span className="px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-[11px] font-semibold">
                        {numberType === 'activation' ? '1x SMS (20 Min)' : 'Full Rental (7 Days)'}
                      </span>
                    </td>

                    {/* Price */}
                    <td className="px-6 py-4">
                      <span className="font-extrabold text-sm text-slate-900 dark:text-white font-mono">
                        ${item.price.toFixed(2)}
                      </span>
                    </td>

                    {/* Status */}
                    <td className="px-6 py-4">
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400 font-bold text-[11px] border border-emerald-200 dark:border-emerald-800">
                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                        Available ({item.availableCount} online)
                      </span>
                    </td>

                    {/* Action */}
                    <td className="px-6 py-4 text-right">
                      <button
                        onClick={() => handleOpenPurchase(item.country, item.service, item.price)}
                        className="px-4 py-2 rounded-xl bg-sky-600 hover:bg-sky-700 text-white font-bold text-xs shadow-xs transition-colors"
                      >
                        Buy Number
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Number Purchase Modal Flow (Per Requirement 7) */}
      {pendingPurchase && (
        <Modal
          isOpen={Boolean(pendingPurchase)}
          onClose={() => setPendingPurchase(null)}
          title="Confirm Virtual Number Purchase"
          subtitle="Review reservation parameters before carrier allocation"
          maxWidth="md"
        >
          <div className="space-y-4">
            {purchaseError && (
              <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-xs flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{purchaseError}</span>
              </div>
            )}

            {/* Specification Box */}
            <div className="bg-slate-50 dark:bg-slate-800/60 rounded-2xl p-4 border border-slate-200 dark:border-slate-700 space-y-2.5 text-xs">
              <div className="flex justify-between items-center py-1 border-b border-slate-200 dark:border-slate-700">
                <span className="text-slate-500">Service</span>
                <span className="font-bold text-slate-900 dark:text-white">
                  {pendingPurchase.service.name}
                </span>
              </div>

              <div className="flex justify-between items-center py-1 border-b border-slate-200 dark:border-slate-700">
                <span className="text-slate-500">Country Origin</span>
                <span className="font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                  <span>{pendingPurchase.country.flag}</span>
                  <span>{pendingPurchase.country.name} ({pendingPurchase.country.dialCode})</span>
                </span>
              </div>

              <div className="flex justify-between items-center py-1 border-b border-slate-200 dark:border-slate-700">
                <span className="text-slate-500">Number Allocation Type</span>
                <span className="font-bold text-slate-900 dark:text-white capitalize">
                  {numberType === 'activation' ? 'One-time SMS Verification (20 min)' : 'Dedicated Rental Line'}
                </span>
              </div>

              <div className="flex justify-between items-center py-1 border-b border-slate-200 dark:border-slate-700">
                <span className="text-slate-500">Holding Expiration</span>
                <span className="font-semibold text-slate-800 dark:text-slate-200">
                  {numberType === 'activation' ? '20 Minutes' : '7 Days'}
                </span>
              </div>

              <div className="flex justify-between items-center py-1 border-b border-slate-200 dark:border-slate-700">
                <span className="text-slate-500">Refund Guarantee</span>
                <span className="font-semibold text-emerald-600 dark:text-emerald-400">
                  100% Refund if no SMS received
                </span>
              </div>

              <div className="flex justify-between items-center pt-2 text-sm">
                <span className="font-bold text-slate-700 dark:text-slate-300">Price Required:</span>
                <span className="font-black text-lg text-slate-900 dark:text-white font-mono">
                  ${pendingPurchase.price.toFixed(2)}
                </span>
              </div>
            </div>

            {/* Balance check comparison */}
            <div className="p-3.5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex items-center justify-between text-xs">
              <div>
                <span className="text-slate-500 block">Your Current Balance</span>
                <span className="font-bold font-mono text-slate-900 dark:text-white text-sm">
                  ${userBalance.toFixed(2)}
                </span>
              </div>

              {isBalanceSufficient ? (
                <span className="font-semibold text-emerald-600 flex items-center gap-1">
                  <CheckCircle2 className="w-4 h-4" /> Sufficient Balance
                </span>
              ) : (
                <span className="font-semibold text-rose-600 flex items-center gap-1">
                  <AlertCircle className="w-4 h-4" /> Insufficient Balance
                </span>
              )}
            </div>

            {/* Action Buttons */}
            {isBalanceSufficient ? (
              <button
                onClick={handleConfirmPurchase}
                disabled={isPurchasing}
                className="w-full py-3 rounded-xl bg-sky-600 hover:bg-sky-700 disabled:bg-slate-400 text-white font-bold text-xs shadow-md transition-colors flex items-center justify-center gap-2"
              >
                {isPurchasing ? 'Allocating Cellular Line...' : `Confirm & Buy Number ($${pendingPurchase.price.toFixed(2)})`}
              </button>
            ) : (
              <div className="space-y-2">
                <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 text-rose-700 dark:text-rose-300 text-xs">
                  Insufficient balance. Please add funds to proceed with this number purchase.
                </div>
                <button
                  onClick={() => {
                    setPendingPurchase(null);
                    onOpenDeposit();
                  }}
                  className="w-full py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs shadow-md transition-colors flex items-center justify-center gap-2"
                >
                  <PlusCircle className="w-4 h-4" />
                  <span>Add Funds Now</span>
                </button>
              </div>
            )}
          </div>
        </Modal>
      )}
    </div>
  );
};
