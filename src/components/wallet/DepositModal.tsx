import React, { useState } from 'react';
import { Modal } from '../common/Modal';
import { useLaracell } from '../../hooks/useLaracell';
import { PaymentMethodType } from '../../types';
import { Smartphone, CreditCard, Landmark, Coins, CheckCircle, Clock, AlertCircle, Copy, Check } from 'lucide-react';

interface DepositModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccessNavigate?: (route: string) => void;
}

export const DepositModal: React.FC<DepositModalProps> = ({
  isOpen,
  onClose,
  onSuccessNavigate,
}) => {
  const { store, currentUser, settings, paymentGateways } = useLaracell();
  const [amount, setAmount] = useState<number>(25);
  const [selectedMethod, setSelectedMethod] = useState<PaymentMethodType>('mobile_money');
  const [selectedGatewayId, setSelectedGatewayId] = useState<string>('');
  const [mobileProvider, setMobileProvider] = useState<string>('Vodacom M-Pesa');
  const [phoneNumber, setPhoneNumber] = useState<string>('+255 765 000 000');
  const [cardHolder, setCardHolder] = useState<string>('');
  const [cardNumber, setCardNumber] = useState<string>('');
  const [cryptoNetwork, setCryptoNetwork] = useState<string>('USDT (TRC-20)');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [createdDeposit, setCreatedDeposit] = useState<any | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [copiedRef, setCopiedRef] = useState(false);

  // Active gateways for current selected method
  const activeGatewaysForMethod = paymentGateways.filter(
    g => g.status === 'active' && g.type === selectedMethod
  );

  const predefinedAmounts = [10, 25, 50, 100, 250];

  const handleCopy = (text: string) => {
    navigator.clipboard.writeText(text);
    setCopiedRef(true);
    setTimeout(() => setCopiedRef(false), 2000);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);

    if (!currentUser) {
      setErrorMessage('You must be logged in to deposit.');
      return;
    }

    if (amount < settings.minDeposit) {
      setErrorMessage(`Minimum deposit is $${settings.minDeposit.toFixed(2)}`);
      return;
    }

    setIsSubmitting(true);

    try {
      const channelLabel =
        selectedMethod === 'mobile_money'
          ? mobileProvider
          : selectedMethod === 'card'
          ? 'Card Checkout'
          : selectedMethod === 'crypto'
          ? cryptoNetwork
          : 'Wire Transfer';

      const phoneOrAcc = selectedMethod === 'mobile_money' ? phoneNumber : undefined;

      const res = store.initiateDeposit(amount, selectedMethod, channelLabel, phoneOrAcc);
      if (res.success) {
        setCreatedDeposit(res.deposit);
      } else {
        setErrorMessage(res.error || 'Failed to initiate deposit');
      }
    } catch (err: any) {
      setErrorMessage(err.message || 'Error initiating payment');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleClose = () => {
    setCreatedDeposit(null);
    setErrorMessage(null);
    onClose();
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={handleClose}
      title={createdDeposit ? 'Payment Order Generated' : 'Add Funds to Laracell Wallet'}
      subtitle={createdDeposit ? 'Complete your transaction using the details below' : 'Select your preferred secure payment channel'}
      maxWidth="lg"
    >
      {createdDeposit ? (
        <div className="space-y-5">
          <div className="p-4 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-amber-900 dark:text-amber-200 flex items-start gap-3 text-xs">
            <Clock className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
            <div>
              <p className="font-bold text-sm">Status: Pending Verification</p>
              <p className="mt-0.5">
                Per financial security standards, funds will be automatically credited to your balance upon payment gateway webhook confirmation or admin reconciliation.
              </p>
            </div>
          </div>

          <div className="bg-slate-50 dark:bg-slate-800/60 rounded-xl p-4 border border-slate-200 dark:border-slate-700/80 space-y-3 text-xs">
            <div className="flex justify-between items-center py-1 border-b border-slate-200 dark:border-slate-700">
              <span className="text-slate-500">Deposit Amount</span>
              <span className="font-extrabold text-slate-900 dark:text-white text-base">
                ${createdDeposit.amount.toFixed(2)} {createdDeposit.currency}
              </span>
            </div>

            <div className="flex justify-between items-center py-1 border-b border-slate-200 dark:border-slate-700">
              <span className="text-slate-500">Payment Reference</span>
              <div className="flex items-center gap-1.5 font-mono font-bold text-slate-900 dark:text-white">
                <span>{createdDeposit.referenceNumber}</span>
                <button
                  onClick={() => handleCopy(createdDeposit.referenceNumber)}
                  className="p-1 rounded-md hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors"
                  title="Copy Reference"
                >
                  {copiedRef ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5 text-slate-400" />}
                </button>
              </div>
            </div>

            <div className="flex justify-between items-center py-1 border-b border-slate-200 dark:border-slate-700">
              <span className="text-slate-500">Method &amp; Channel</span>
              <span className="font-semibold text-slate-800 dark:text-slate-200">
                {createdDeposit.providerChannel}
              </span>
            </div>

            {createdDeposit.paymentMethod === 'mobile_money' && (
              <div className="p-3 bg-white dark:bg-slate-900 rounded-lg border border-slate-200 dark:border-slate-800 space-y-1.5">
                <div className="font-bold text-slate-900 dark:text-white">Mobile Money Instructions:</div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Paybill / Merchant Till:</span>
                  <span className="font-mono font-bold text-sky-600">542910</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Account / Reference No:</span>
                  <span className="font-mono font-bold text-sky-600">{createdDeposit.referenceNumber}</span>
                </div>
                <p className="text-[11px] text-slate-400 pt-1">
                  Enter your mobile money PIN on your handset when prompted.
                </p>
              </div>
            )}

            {createdDeposit.paymentMethod === 'crypto' && (
              <div className="p-3 bg-white dark:bg-slate-900 rounded-lg border border-slate-200 dark:border-slate-800 space-y-2">
                <div className="font-bold text-slate-900 dark:text-white">USDT TRC-20 Deposit Address:</div>
                <div className="p-2 bg-slate-100 dark:bg-slate-800 rounded-md font-mono text-[11px] break-all text-slate-800 dark:text-slate-200 flex items-center justify-between">
                  <span>TXs5a9eX7vB3mYqLw1kZ4pE6rT8nF2cD1a</span>
                  <button
                    onClick={() => handleCopy('TXs5a9eX7vB3mYqLw1kZ4pE6rT8nF2cD1a')}
                    className="p-1 hover:text-sky-600"
                  >
                    <Copy className="w-3.5 h-3.5" />
                  </button>
                </div>
                <p className="text-[10px] text-slate-400">
                  Send exact amount in USDT via TRON TRC-20 network only. Requires 12 network confirmations.
                </p>
              </div>
            )}

            {createdDeposit.paymentMethod === 'bank' && (
              <div className="p-3 bg-white dark:bg-slate-900 rounded-lg border border-slate-200 dark:border-slate-800 space-y-1.5">
                <div className="font-bold text-slate-900 dark:text-white">Bank Wire Details:</div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Bank:</span>
                  <span className="font-medium text-slate-800 dark:text-slate-200">Standard Chartered Bank</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Account:</span>
                  <span className="font-mono font-bold text-slate-900 dark:text-white">9840 2311 0048 2911</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Beneficiary:</span>
                  <span className="font-medium text-slate-800 dark:text-slate-200">LARACELL GLOBAL SERVICES INC</span>
                </div>
              </div>
            )}
          </div>

          <div className="flex items-center gap-3">
            <button
              onClick={() => {
                handleClose();
                if (onSuccessNavigate) onSuccessNavigate('/wallet');
              }}
              className="flex-1 py-2.5 px-4 rounded-xl bg-sky-600 hover:bg-sky-700 text-white font-bold text-xs shadow-md transition-colors"
            >
              View in Wallet Transactions
            </button>
            {currentUser?.role === 'admin' && (
              <button
                onClick={() => {
                  store.approveDeposit(createdDeposit.id, currentUser.id, 'Instant Admin Sandbox Confirmation');
                  handleClose();
                  if (onSuccessNavigate) onSuccessNavigate('/wallet');
                }}
                className="py-2.5 px-3 rounded-xl bg-purple-600 hover:bg-purple-700 text-white font-bold text-xs transition-colors"
                title="Admin Quick Approve (Demo)"
              >
                Admin Approve Now
              </button>
            )}
          </div>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-5">
          {errorMessage && (
            <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-xs flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{errorMessage}</span>
            </div>
          )}

          {/* Amount Selection */}
          <div>
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-2">
              Select or Enter Deposit Amount ({settings.currency})
            </label>
            <div className="grid grid-cols-5 gap-2 mb-3">
              {predefinedAmounts.map(val => (
                <button
                  type="button"
                  key={val}
                  onClick={() => setAmount(val)}
                  className={`py-2 text-xs font-bold rounded-xl border transition-all ${
                    amount === val
                      ? 'bg-sky-50 dark:bg-sky-950/60 border-sky-500 text-sky-600 dark:text-sky-400 ring-2 ring-sky-500/20'
                      : 'bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:border-slate-300'
                  }`}
                >
                  ${val}
                </button>
              ))}
            </div>

            <div className="relative">
              <span className="absolute inset-y-0 left-0 pl-3.5 flex items-center text-slate-400 font-bold text-sm">
                $
              </span>
              <input
                type="number"
                min={settings.minDeposit}
                max={settings.maxDeposit}
                step="0.01"
                value={amount || ''}
                onChange={e => setAmount(parseFloat(e.target.value) || 0)}
                className="w-full pl-8 pr-4 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white font-bold text-sm focus:outline-hidden focus:ring-2 focus:ring-sky-500/30 focus:border-sky-500"
                placeholder="Custom amount"
                required
              />
            </div>
            <p className="text-[11px] text-slate-400 mt-1">
              Limits: Min ${settings.minDeposit.toFixed(2)} &bull; Max ${settings.maxDeposit.toFixed(2)}
            </p>
          </div>

          {/* Payment Method Selector */}
          <div>
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-2">
              Payment Gateway Channel
            </label>
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => setSelectedMethod('mobile_money')}
                className={`flex items-center gap-3 p-3 rounded-xl border text-left transition-all ${
                  selectedMethod === 'mobile_money'
                    ? 'border-sky-500 bg-sky-50/70 dark:bg-sky-950/40 ring-2 ring-sky-500/20'
                    : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:border-slate-300'
                }`}
              >
                <div className="p-2 rounded-lg bg-emerald-100 dark:bg-emerald-950 text-emerald-600 dark:text-emerald-400">
                  <Smartphone className="w-5 h-5" />
                </div>
                <div>
                  <div className="font-bold text-xs text-slate-900 dark:text-white">Mobile Money</div>
                  <div className="text-[10px] text-slate-500">M-Pesa, Airtel, Tigo, MTN</div>
                </div>
              </button>

              <button
                type="button"
                onClick={() => setSelectedMethod('card')}
                className={`flex items-center gap-3 p-3 rounded-xl border text-left transition-all ${
                  selectedMethod === 'card'
                    ? 'border-sky-500 bg-sky-50/70 dark:bg-sky-950/40 ring-2 ring-sky-500/20'
                    : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:border-slate-300'
                }`}
              >
                <div className="p-2 rounded-lg bg-sky-100 dark:bg-sky-950 text-sky-600 dark:text-sky-400">
                  <CreditCard className="w-5 h-5" />
                </div>
                <div>
                  <div className="font-bold text-xs text-slate-900 dark:text-white">Credit / Debit Card</div>
                  <div className="text-[10px] text-slate-500">Visa, Mastercard, Amex</div>
                </div>
              </button>

              <button
                type="button"
                onClick={() => setSelectedMethod('crypto')}
                className={`flex items-center gap-3 p-3 rounded-xl border text-left transition-all ${
                  selectedMethod === 'crypto'
                    ? 'border-sky-500 bg-sky-50/70 dark:bg-sky-950/40 ring-2 ring-sky-500/20'
                    : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:border-slate-300'
                }`}
              >
                <div className="p-2 rounded-lg bg-amber-100 dark:bg-amber-950 text-amber-600 dark:text-amber-400">
                  <Coins className="w-5 h-5" />
                </div>
                <div>
                  <div className="font-bold text-xs text-slate-900 dark:text-white">Cryptocurrency</div>
                  <div className="text-[10px] text-slate-500">USDT, BTC, ETH, TRX</div>
                </div>
              </button>

              <button
                type="button"
                onClick={() => setSelectedMethod('bank')}
                className={`flex items-center gap-3 p-3 rounded-xl border text-left transition-all ${
                  selectedMethod === 'bank'
                    ? 'border-sky-500 bg-sky-50/70 dark:bg-sky-950/40 ring-2 ring-sky-500/20'
                    : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:border-slate-300'
                }`}
              >
                <div className="p-2 rounded-lg bg-violet-100 dark:bg-violet-950 text-violet-600 dark:text-violet-400">
                  <Landmark className="w-5 h-5" />
                </div>
                <div>
                  <div className="font-bold text-xs text-slate-900 dark:text-white">Bank Wire</div>
                  <div className="text-[10px] text-slate-500">SWIFT, ACH, SEPA</div>
                </div>
              </button>
            </div>
          </div>

          {/* Conditional Subfields */}
          {selectedMethod === 'mobile_money' && (
            <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 space-y-3">
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
                  Mobile Network Carrier
                </label>
                <select
                  value={mobileProvider}
                  onChange={e => setMobileProvider(e.target.value)}
                  className="w-full px-3 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-xs font-medium"
                >
                  <option value="Vodacom M-Pesa">Vodacom M-Pesa (TZ / KE / SA)</option>
                  <option value="Airtel Money">Airtel Money (Global)</option>
                  <option value="Tigo Pesa">Tigo Pesa / Mixx</option>
                  <option value="MTN Mobile Money">MTN MoMo (West / Central Africa)</option>
                  <option value="Halopesa">Halopesa</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
                  Mobile Number for Payment Prompt
                </label>
                <input
                  type="text"
                  value={phoneNumber}
                  onChange={e => setPhoneNumber(e.target.value)}
                  placeholder="+255 7XX XXX XXX"
                  className="w-full px-3 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-xs font-medium"
                  required
                />
              </div>
            </div>
          )}

          {selectedMethod === 'card' && (
            <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 space-y-3">
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
                  Name on Card
                </label>
                <input
                  type="text"
                  value={cardHolder}
                  onChange={e => setCardHolder(e.target.value)}
                  placeholder="Cardholder Name"
                  className="w-full px-3 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-xs"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
                  Card Number (3D Secure via Stripe router)
                </label>
                <input
                  type="text"
                  value={cardNumber}
                  onChange={e => setCardNumber(e.target.value)}
                  placeholder="4000 1234 5678 9010"
                  className="w-full px-3 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-xs"
                />
              </div>
            </div>
          )}

          {selectedMethod === 'crypto' && (
            <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 space-y-2">
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400">
                Cryptocurrency Asset &amp; Chain
              </label>
              <select
                value={cryptoNetwork}
                onChange={e => setCryptoNetwork(e.target.value)}
                className="w-full px-3 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-xs font-medium"
              >
                <option value="USDT (TRC-20)">USDT (Tron TRC-20) — Recommended (Low fee)</option>
                <option value="USDC (ERC-20)">USDC (Ethereum ERC-20)</option>
                <option value="Bitcoin (BTC)">Bitcoin (BTC Mainnet)</option>
                <option value="Litecoin (LTC)">Litecoin (LTC)</option>
              </select>
            </div>
          )}

          <div className="pt-2">
            <button
              type="submit"
              disabled={isSubmitting || amount <= 0}
              className="w-full py-3 px-4 rounded-xl bg-sky-600 hover:bg-sky-700 disabled:bg-slate-300 dark:disabled:bg-slate-800 text-white font-bold text-sm shadow-md transition-colors flex items-center justify-center gap-2"
            >
              {isSubmitting ? (
                'Initiating Gateway Session...'
              ) : (
                <>
                  <CheckCircle className="w-4 h-4" />
                  Proceed to Deposit ${amount.toFixed(2)}
                </>
              )}
            </button>
            <p className="text-[11px] text-center text-slate-400 mt-2">
              Zero platform deposit fees. Instant or fast confirmation depending on carrier.
            </p>
          </div>
        </form>
      )}
    </Modal>
  );
};

const LandlandMark: React.FC<{ className?: string }> = ({ className }) => <Landmark className={className} />;
