import React, { useState } from 'react';
import { useLaracell } from '../../hooks/useLaracell';
import { DepositRequest, PaymentGatewayConfig, PaymentMethodType } from '../../types';
import { Modal } from '../../components/common/Modal';
import {
  Wallet,
  Check,
  X,
  Clock,
  CheckCircle2,
  AlertCircle,
  Smartphone,
  CreditCard,
  Coins,
  Landmark,
  Plus,
  Edit2,
  Trash2,
  Key,
  ShieldCheck,
  Sliders,
} from 'lucide-react';

interface AdminTransactionsPageProps {
  initialTab?: 'deposits' | 'gateways' | 'ledger';
}

export const AdminTransactionsPage: React.FC<AdminTransactionsPageProps> = ({ initialTab = 'deposits' }) => {
  const { deposits, transactions, paymentGateways, currentUser, store } = useLaracell();
  const [activeTab, setActiveTab] = useState<'deposits' | 'gateways' | 'ledger'>(initialTab);
  const [filterDepositStatus, setFilterDepositStatus] = useState<string>('all');

  // Quick Preset Helper for Payment Gateways
  const applyGatewayPreset = (presetKey: string) => {
    if (presetKey === 'mpesa') {
      setGwName('Vodacom M-Pesa Express');
      setGwType('mobile_money');
      setGwChannel('Vodacom M-Pesa STK Push');
      setGwMerchantNumber('542910');
      setGwMin(5);
      setGwMax(2500);
      setGwInstructions('Paybill / Till 542910. Account Name: LARACELL WALLET. Instant STK push will be triggered to phone.');
    } else if (presetKey === 'airtel') {
      setGwName('Airtel Money International');
      setGwType('mobile_money');
      setGwChannel('Airtel Money STK & USSD');
      setGwMerchantNumber('891024');
      setGwMin(5);
      setGwMax(2500);
      setGwInstructions('Business Till 891024. Confirm payment prompt with your Airtel Money PIN.');
    } else if (presetKey === 'stripe') {
      setGwName('Stripe Cards & Apple Pay');
      setGwType('card');
      setGwChannel('Visa, Mastercard, Amex, Apple Pay');
      setGwApiKey('pk_live_stripe_production_key');
      setGwMin(10);
      setGwMax(5000);
      setGwInstructions('Instant 3D-Secure 2.0 checkout. Zero transaction fees for credit cards.');
    } else if (presetKey === 'crypto') {
      setGwName('USDT (TRC-20) Smart Contract');
      setGwType('crypto');
      setGwChannel('TRON Network USDT Transfer');
      setGwMerchantNumber('TXs5a9eX7vB3mYqLw1kZ4pE6rT8nF2cD1a');
      setGwMin(10);
      setGwMax(10000);
      setGwInstructions('Send exact USDT amount via TRON network (TRC-20 only). Auto-credited upon 12 block confirmations.');
    } else if (presetKey === 'flutterwave') {
      setGwName('Flutterwave Global Checkout');
      setGwType('card');
      setGwChannel('African & Global Card/Bank Hub');
      setGwApiKey('FLWPUBK_TEST-xxxxxxxxxxxx');
      setGwMin(5);
      setGwMax(3000);
      setGwInstructions('Supports MPesa, Card, Bank Transfer, and Mobile Wallets across Africa.');
    } else if (presetKey === 'bank') {
      setGwName('SWIFT International Bank Wire');
      setGwType('bank');
      setGwChannel('Direct Bank Transfer');
      setGwMerchantNumber('IBAN: US92 1004 8820 1928 31');
      setGwMin(50);
      setGwMax(50000);
      setGwInstructions('Beneficiary: LARACELL INC. Include deposit reference in wire memo.');
    }
  };

  // Gateway Modal State
  const [gatewayModalOpen, setGatewayModalOpen] = useState(false);
  const [editingGateway, setEditingGateway] = useState<PaymentGatewayConfig | null>(null);
  const [gwName, setGwName] = useState('');
  const [gwType, setGwType] = useState<PaymentMethodType>('mobile_money');
  const [gwChannel, setGwChannel] = useState('');
  const [gwMerchantNumber, setGwMerchantNumber] = useState('');
  const [gwApiKey, setGwApiKey] = useState('');
  const [gwApiSecret, setGwApiSecret] = useState('');
  const [gwWebhookSecret, setGwWebhookSecret] = useState('');
  const [gwInstructions, setGwInstructions] = useState('');
  const [gwMin, setGwMin] = useState<number>(5);
  const [gwMax, setGwMax] = useState<number>(5000);
  const [gwStatus, setGwStatus] = useState<'active' | 'inactive'>('active');

  const pendingDeposits = deposits.filter(d => d.status === 'pending');

  const filteredDeposits = deposits.filter(d => {
    if (filterDepositStatus === 'all') return true;
    return d.status === filterDepositStatus;
  });

  const handleApprove = (deposit: DepositRequest) => {
    if (!currentUser) return;
    const confirm = window.confirm(`Approve deposit of $${deposit.amount.toFixed(2)} for ${deposit.userEmail}? This will credit their wallet immediately.`);
    if (confirm) {
      store.approveDeposit(deposit.id, currentUser.id, 'Admin manual reconciliation confirmation');
    }
  };

  const handleReject = (deposit: DepositRequest) => {
    if (!currentUser) return;
    const reason = window.prompt(`Enter rejection reason for deposit ${deposit.referenceNumber}:`);
    if (reason && reason.trim()) {
      store.rejectDeposit(deposit.id, currentUser.id, reason.trim());
    }
  };

  const handleOpenAddGateway = () => {
    setEditingGateway(null);
    setGwName('');
    setGwType('mobile_money');
    setGwChannel('');
    setGwMerchantNumber('');
    setGwApiKey('');
    setGwApiSecret('');
    setGwWebhookSecret('');
    setGwInstructions('');
    setGwMin(5);
    setGwMax(5000);
    setGwStatus('active');
    setGatewayModalOpen(true);
  };

  const handleOpenEditGateway = (gw: PaymentGatewayConfig) => {
    setEditingGateway(gw);
    setGwName(gw.name);
    setGwType(gw.type);
    setGwChannel(gw.channel);
    setGwMerchantNumber(gw.merchantOrAccountNumber || '');
    setGwApiKey(gw.apiKeyOrPublicKey || '');
    setGwApiSecret(gw.apiSecretKey || '');
    setGwWebhookSecret(gw.webhookSecret || '');
    setGwInstructions(gw.instructions || '');
    setGwMin(gw.minDeposit);
    setGwMax(gw.maxDeposit);
    setGwStatus(gw.status);
    setGatewayModalOpen(true);
  };

  const handleSaveGateway = (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser) return;

    if (editingGateway) {
      store.updatePaymentGateway(currentUser.id, editingGateway.id, {
        name: gwName,
        type: gwType,
        channel: gwChannel,
        merchantOrAccountNumber: gwMerchantNumber,
        apiKeyOrPublicKey: gwApiKey,
        apiSecretKey: gwApiSecret,
        webhookSecret: gwWebhookSecret,
        instructions: gwInstructions,
        minDeposit: gwMin,
        maxDeposit: gwMax,
        status: gwStatus,
      });
    } else {
      store.addPaymentGateway(currentUser.id, {
        name: gwName,
        type: gwType,
        channel: gwChannel,
        merchantOrAccountNumber: gwMerchantNumber,
        apiKeyOrPublicKey: gwApiKey,
        apiSecretKey: gwApiSecret,
        webhookSecret: gwWebhookSecret,
        instructions: gwInstructions,
        minDeposit: gwMin,
        maxDeposit: gwMax,
        status: gwStatus,
      });
    }
    setGatewayModalOpen(false);
  };

  const handleDeleteGateway = (gw: PaymentGatewayConfig) => {
    if (!currentUser) return;
    if (window.confirm(`Delete payment gateway "${gw.name}"? Users will no longer be able to deposit through this method.`)) {
      store.deletePaymentGateway(currentUser.id, gw.id);
    }
  };

  const handleToggleGatewayStatus = (gw: PaymentGatewayConfig) => {
    if (!currentUser) return;
    store.updatePaymentGateway(currentUser.id, gw.id, {
      status: gw.status === 'active' ? 'inactive' : 'active',
    });
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-black text-slate-900 dark:text-white">Wallet &amp; Payment Gateway Operations</h1>
            <span className="px-2.5 py-0.5 rounded-full bg-purple-100 text-purple-700 dark:bg-purple-950 dark:text-purple-300 font-bold text-[10px] uppercase">
              Financial Hub
            </span>
          </div>
          <p className="text-xs text-slate-500 mt-1">
            Review incoming customer deposits, connect your own payment gateways (Mobile Money, Stripe, Crypto, Bank), and audit the ledger.
          </p>
        </div>

        {/* Primary Action Button */}
        <div className="flex items-center flex-wrap gap-2.5">
          <button
            onClick={() => {
              handleOpenAddGateway();
              setActiveTab('gateways');
            }}
            className="px-4 py-2.5 rounded-xl bg-purple-600 hover:bg-purple-700 text-white font-bold text-xs flex items-center gap-1.5 shadow-md transition-colors"
          >
            <Plus className="w-4 h-4" />
            <span>+ Add Payment Method Gateway</span>
          </button>
        </div>
      </div>

      {/* Tab switcher */}
      <div className="inline-flex p-1 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xs">
        <button
          onClick={() => setActiveTab('deposits')}
          className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-all ${
            activeTab === 'deposits'
              ? 'bg-purple-600 text-white shadow-xs'
              : 'text-slate-600 dark:text-slate-400'
          }`}
        >
          Deposits Review ({deposits.length})
        </button>
        <button
          onClick={() => setActiveTab('gateways')}
          className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-all ${
            activeTab === 'gateways'
              ? 'bg-purple-600 text-white shadow-xs'
              : 'text-slate-600 dark:text-slate-400'
          }`}
        >
          Payment Gateways &amp; Methods ({paymentGateways.length})
        </button>
        <button
          onClick={() => setActiveTab('ledger')}
          className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-all ${
            activeTab === 'ledger'
              ? 'bg-purple-600 text-white shadow-xs'
              : 'text-slate-600 dark:text-slate-400'
          }`}
        >
          System Ledger ({transactions.length})
        </button>
      </div>

      {activeTab === 'deposits' && (
        <div className="space-y-4">
          {/* Status filters */}
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
            {['all', 'pending', 'completed', 'failed'].map(st => (
              <button
                key={st}
                onClick={() => setFilterDepositStatus(st)}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold capitalize transition-colors ${
                  filterDepositStatus === st
                    ? 'bg-purple-600 text-white shadow-xs'
                    : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400'
                }`}
              >
                {st === 'pending' ? `Pending Review (${pendingDeposits.length})` : st}
              </button>
            ))}
          </div>

          {/* Deposits Table */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl shadow-xs overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 dark:bg-slate-800/60 border-b border-slate-200 dark:border-slate-800 text-slate-500 font-bold uppercase tracking-wider">
                  <tr>
                    <th className="px-6 py-4">Reference</th>
                    <th className="px-6 py-4">User</th>
                    <th className="px-6 py-4">Amount</th>
                    <th className="px-6 py-4">Method &amp; Channel</th>
                    <th className="px-6 py-4">Account / Phone</th>
                    <th className="px-6 py-4">Status</th>
                    <th className="px-6 py-4">Created</th>
                    <th className="px-6 py-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {filteredDeposits.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="px-6 py-12 text-center text-slate-400">
                        No deposits match the selected filter.
                      </td>
                    </tr>
                  ) : (
                    filteredDeposits.map(d => (
                      <tr key={d.id} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/40 transition-colors">
                        <td className="px-6 py-4 font-mono font-bold text-slate-900 dark:text-white">
                          {d.referenceNumber}
                          <span className="block text-[10px] text-slate-400 font-normal">ID: {d.id}</span>
                        </td>
                        <td className="px-6 py-4">
                          <span className="font-bold text-slate-800 dark:text-slate-200">{d.userEmail}</span>
                          <span className="block text-[10px] text-slate-400 font-mono">UID: {d.userId}</span>
                        </td>
                        <td className="px-6 py-4 font-mono font-bold text-sm text-emerald-600 dark:text-emerald-400">
                          +${d.amount.toFixed(2)} {d.currency}
                        </td>
                        <td className="px-6 py-4 font-semibold text-slate-700 dark:text-slate-300">
                          {d.providerChannel}
                        </td>
                        <td className="px-6 py-4 font-mono text-slate-500">
                          {d.phoneNumberOrAccount || '—'}
                        </td>
                        <td className="px-6 py-4">
                          <span
                            className={`px-2.5 py-0.5 rounded-full font-bold text-[10px] capitalize ${
                              d.status === 'completed'
                                ? 'bg-emerald-50 dark:bg-emerald-950 text-emerald-600'
                                : d.status === 'pending'
                                ? 'bg-amber-50 dark:bg-amber-950 text-amber-600 animate-pulse'
                                : 'bg-rose-50 dark:bg-rose-950 text-rose-600'
                            }`}
                          >
                            {d.status}
                          </span>
                        </td>
                        <td className="px-6 py-4 text-slate-500 whitespace-nowrap text-[11px]">
                          {new Date(d.createdAt).toLocaleDateString()}
                          <span className="block text-[10px] text-slate-400">
                            {new Date(d.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                          </span>
                        </td>
                        <td className="px-6 py-4 text-right">
                          {d.status === 'pending' ? (
                            <div className="flex items-center justify-end gap-1.5">
                              <button
                                onClick={() => handleApprove(d)}
                                className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs flex items-center gap-1 shadow-xs"
                              >
                                <Check className="w-3.5 h-3.5" />
                                Approve
                              </button>
                              <button
                                onClick={() => handleReject(d)}
                                className="px-3 py-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-600 font-bold text-xs"
                              >
                                <X className="w-3.5 h-3.5" />
                                Reject
                              </button>
                            </div>
                          ) : (
                            <span className="text-[11px] text-slate-400">Processed</span>
                          )}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* Payment Gateways Management (Per User Request) */}
      {activeTab === 'gateways' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <p className="text-xs text-slate-500">
              Connected payment gateways automatically populate the user "Add Funds" deposit interface.
            </p>
            <button
              onClick={handleOpenAddGateway}
              className="px-4 py-2 rounded-xl bg-purple-600 hover:bg-purple-700 text-white font-bold text-xs flex items-center gap-1.5 shadow-xs transition-colors"
            >
              <Plus className="w-4 h-4" />
              <span>+ Add Payment Gateway / Method</span>
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {paymentGateways.map(gw => {
              const Icon =
                gw.type === 'mobile_money'
                  ? Smartphone
                  : gw.type === 'card'
                  ? CreditCard
                  : gw.type === 'crypto'
                  ? Coins
                  : Landmark;

              return (
                <div
                  key={gw.id}
                  className="bg-white dark:bg-slate-900 p-5 rounded-3xl border border-slate-200 dark:border-slate-800 shadow-xs flex flex-col justify-between space-y-3"
                >
                  <div>
                    <div className="flex items-start justify-between">
                      <div className="flex items-center gap-2.5">
                        <div className="w-10 h-10 rounded-xl bg-purple-50 dark:bg-purple-950 text-purple-600 flex items-center justify-center">
                          <Icon className="w-5 h-5" />
                        </div>
                        <div>
                          <h3 className="font-bold text-sm text-slate-900 dark:text-white">{gw.name}</h3>
                          <div className="text-[11px] text-slate-500 capitalize">{gw.channel}</div>
                        </div>
                      </div>

                      <span
                        className={`px-2 py-0.5 rounded-full font-bold text-[10px] uppercase ${
                          gw.status === 'active' ? 'bg-emerald-50 text-emerald-600' : 'bg-slate-100 text-slate-500'
                        }`}
                      >
                        {gw.status}
                      </span>
                    </div>

                    <div className="mt-3 p-3 bg-slate-50 dark:bg-slate-800/60 rounded-xl border border-slate-200 dark:border-slate-700/80 text-xs space-y-1">
                      {gw.merchantOrAccountNumber && (
                        <div className="flex justify-between">
                          <span className="text-slate-400">Merchant / Account / Till:</span>
                          <span className="font-mono font-bold text-slate-900 dark:text-white">
                            {gw.merchantOrAccountNumber}
                          </span>
                        </div>
                      )}
                      <div className="flex justify-between">
                        <span className="text-slate-400">Limits:</span>
                        <span className="font-mono text-slate-700 dark:text-slate-300">
                          ${gw.minDeposit} - ${gw.maxDeposit} {gw.currency}
                        </span>
                      </div>
                      {gw.instructions && (
                        <p className="text-[11px] text-slate-500 pt-1 border-t border-slate-200 dark:border-slate-700 mt-1">
                          {gw.instructions}
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center justify-between pt-2 border-t border-slate-100 dark:border-slate-800">
                    <button
                      onClick={() => handleToggleGatewayStatus(gw)}
                      className={`text-xs font-bold ${
                        gw.status === 'active' ? 'text-amber-600' : 'text-emerald-600'
                      }`}
                    >
                      {gw.status === 'active' ? 'Deactivate' : 'Activate'}
                    </button>

                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => handleOpenEditGateway(gw)}
                        className="px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 text-slate-700 dark:text-slate-200 font-bold text-xs flex items-center gap-1"
                      >
                        <Edit2 className="w-3.5 h-3.5" />
                        <span>Edit</span>
                      </button>

                      <button
                        onClick={() => handleDeleteGateway(gw)}
                        className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950 transition-colors"
                        title="Delete Gateway"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* System Financial Ledger */}
      {activeTab === 'ledger' && (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl shadow-xs overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 dark:bg-slate-800/60 border-b border-slate-200 dark:border-slate-800 text-slate-500 font-bold uppercase tracking-wider">
                <tr>
                  <th className="px-6 py-4">Tx ID</th>
                  <th className="px-6 py-4">User</th>
                  <th className="px-6 py-4">Type</th>
                  <th className="px-6 py-4">Description</th>
                  <th className="px-6 py-4">Amount</th>
                  <th className="px-6 py-4">Date</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {transactions.map(tx => (
                  <tr key={tx.id} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/40">
                    <td className="px-6 py-4 font-mono font-bold text-slate-900 dark:text-white">
                      {tx.id}
                    </td>
                    <td className="px-6 py-4">
                      <span className="font-bold text-slate-800 dark:text-slate-200">{tx.userEmail || tx.userId}</span>
                    </td>
                    <td className="px-6 py-4">
                      <span className="px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-bold uppercase text-[10px]">
                        {tx.type}
                      </span>
                    </td>
                    <td className="px-6 py-4 text-slate-600 dark:text-slate-300 max-w-sm">
                      {tx.description}
                    </td>
                    <td className="px-6 py-4 font-mono font-bold text-sm">
                      <span className={tx.amount >= 0 ? 'text-emerald-600' : 'text-slate-900 dark:text-white'}>
                        {tx.amount >= 0 ? `+${tx.amount.toFixed(2)}` : tx.amount.toFixed(2)} {tx.currency}
                      </span>
                    </td>
                    <td className="px-6 py-4 text-slate-500 whitespace-nowrap text-[11px]">
                      {new Date(tx.date).toLocaleDateString()}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Add / Edit Gateway Modal */}
      {gatewayModalOpen && (
        <Modal
          isOpen={gatewayModalOpen}
          onClose={() => setGatewayModalOpen(false)}
          title={editingGateway ? `Edit Gateway: ${editingGateway.name}` : 'Connect New Payment Gateway / Method'}
          subtitle="Configure provider accounts, merchant credentials, and user instructions"
          maxWidth="lg"
        >
          <form onSubmit={handleSaveGateway} className="space-y-4">
            {/* Quick Presets */}
            {!editingGateway && (
              <div className="p-3 bg-purple-50 dark:bg-purple-950/40 rounded-2xl border border-purple-200 dark:border-purple-800 space-y-1.5">
                <span className="text-[10px] font-bold text-purple-700 dark:text-purple-300 uppercase tracking-wide">
                  Quick Gateway Templates:
                </span>
                <div className="flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    onClick={() => applyGatewayPreset('mpesa')}
                    className="px-2.5 py-1 rounded-lg bg-white dark:bg-slate-900 border border-purple-300 dark:border-purple-700 text-purple-700 dark:text-purple-300 font-bold text-xs hover:border-purple-500"
                  >
                    M-Pesa STK
                  </button>
                  <button
                    type="button"
                    onClick={() => applyGatewayPreset('airtel')}
                    className="px-2.5 py-1 rounded-lg bg-white dark:bg-slate-900 border border-purple-300 dark:border-purple-700 text-purple-700 dark:text-purple-300 font-bold text-xs hover:border-purple-500"
                  >
                    Airtel Money
                  </button>
                  <button
                    type="button"
                    onClick={() => applyGatewayPreset('stripe')}
                    className="px-2.5 py-1 rounded-lg bg-white dark:bg-slate-900 border border-purple-300 dark:border-purple-700 text-purple-700 dark:text-purple-300 font-bold text-xs hover:border-purple-500"
                  >
                    Stripe Cards
                  </button>
                  <button
                    type="button"
                    onClick={() => applyGatewayPreset('crypto')}
                    className="px-2.5 py-1 rounded-lg bg-white dark:bg-slate-900 border border-purple-300 dark:border-purple-700 text-purple-700 dark:text-purple-300 font-bold text-xs hover:border-purple-500"
                  >
                    USDT TRC-20
                  </button>
                  <button
                    type="button"
                    onClick={() => applyGatewayPreset('flutterwave')}
                    className="px-2.5 py-1 rounded-lg bg-white dark:bg-slate-900 border border-purple-300 dark:border-purple-700 text-purple-700 dark:text-purple-300 font-bold text-xs hover:border-purple-500"
                  >
                    Flutterwave
                  </button>
                  <button
                    type="button"
                    onClick={() => applyGatewayPreset('bank')}
                    className="px-2.5 py-1 rounded-lg bg-white dark:bg-slate-900 border border-purple-300 dark:border-purple-700 text-purple-700 dark:text-purple-300 font-bold text-xs hover:border-purple-500"
                  >
                    Bank Wire
                  </button>
                </div>
              </div>
            )}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Gateway / Method Name
                </label>
                <input
                  type="text"
                  value={gwName}
                  onChange={e => setGwName(e.target.value)}
                  placeholder="e.g. Flutterwave, Paystack, M-Pesa Till, Binance Pay"
                  className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-medium focus:outline-hidden focus:border-purple-500"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Payment Classification
                </label>
                <select
                  value={gwType}
                  onChange={e => setGwType(e.target.value as any)}
                  className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-medium focus:outline-hidden focus:border-purple-500"
                >
                  <option value="mobile_money">Mobile Money (M-Pesa, Airtel, Tigo, MTN)</option>
                  <option value="card">Card Checkout (Visa, Mastercard, Amex, Apple Pay)</option>
                  <option value="crypto">Cryptocurrency (USDT, BTC, ETH, TRX)</option>
                  <option value="bank">Bank Transfer (SWIFT, Wire, SEPA, ACH)</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                Channel Sub-label
              </label>
              <input
                type="text"
                value={gwChannel}
                onChange={e => setGwChannel(e.target.value)}
                placeholder="e.g. Instant M-Pesa STK Push / Tron TRC-20 Automated / Stripe 3DS"
                className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-medium focus:outline-hidden focus:border-purple-500"
                required
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Merchant ID / Account / Till / Crypto Address
                </label>
                <input
                  type="text"
                  value={gwMerchantNumber}
                  onChange={e => setGwMerchantNumber(e.target.value)}
                  placeholder="e.g. 542910 or TXs5a9eX7vB3m..."
                  className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-mono"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  API Key / Public Key (Optional)
                </label>
                <input
                  type="text"
                  value={gwApiKey}
                  onChange={e => setGwApiKey(e.target.value)}
                  placeholder="pk_live_..."
                  className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-mono"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Minimum Deposit ($)
                </label>
                <input
                  type="number"
                  step="0.01"
                  value={gwMin}
                  onChange={e => setGwMin(parseFloat(e.target.value) || 0)}
                  className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-bold"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Maximum Deposit ($)
                </label>
                <input
                  type="number"
                  step="0.01"
                  value={gwMax}
                  onChange={e => setGwMax(parseFloat(e.target.value) || 0)}
                  className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-bold"
                  required
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                Deposit Instructions (Displayed to user upon checkout)
              </label>
              <textarea
                rows={2}
                value={gwInstructions}
                onChange={e => setGwInstructions(e.target.value)}
                placeholder="e.g. Enter Paybill 542910, Account: Your Reference. Confirm with your PIN."
                className="w-full px-3.5 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs"
              />
            </div>

            <button
              type="submit"
              className="w-full py-3 rounded-xl bg-purple-600 hover:bg-purple-700 text-white font-bold text-xs shadow-md transition-colors"
            >
              {editingGateway ? 'Update Gateway Channel' : 'Save & Publish Payment Gateway'}
            </button>
          </form>
        </Modal>
      )}
    </div>
  );
};
