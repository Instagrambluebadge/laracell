import React, { useState } from 'react';
import { useLaracell } from '../../hooks/useLaracell';
import { OrderStatus } from '../../types';
import {
  Smartphone,
  Clock,
  CheckCircle2,
  XCircle,
  AlertCircle,
  Send,
  Trash2,
  RefreshCw,
  Copy,
  Check,
  Search,
} from 'lucide-react';

interface OrdersPageProps {
  onNavigate: (route: string) => void;
}

export const OrdersPage: React.FC<OrdersPageProps> = ({ onNavigate }) => {
  const { currentUser, orders, store } = useLaracell();
  const [filterStatus, setFilterStatus] = useState<string>('all');
  const [copiedOrderId, setCopiedOrderId] = useState<string | null>(null);

  if (!currentUser) return null;

  const userOrders = orders.filter(o => o.userId === currentUser.id);

  const filteredOrders = userOrders.filter(o => {
    if (filterStatus === 'all') return true;
    return o.status === filterStatus;
  });

  const getStatusBadge = (status: OrderStatus) => {
    switch (status) {
      case 'waiting_sms':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-amber-50 dark:bg-amber-950 text-amber-600 dark:text-amber-400 font-bold text-[11px] border border-amber-200 dark:border-amber-800">
            <span className="w-1.5 h-1.5 rounded-full bg-amber-500 animate-pulse" />
            Waiting for SMS
          </span>
        );
      case 'sms_received':
      case 'completed':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-50 dark:bg-emerald-950 text-emerald-600 dark:text-emerald-400 font-bold text-[11px] border border-emerald-200 dark:border-emerald-800">
            <CheckCircle2 className="w-3 h-3" />
            SMS Received
          </span>
        );
      case 'cancelled':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 font-bold text-[11px]">
            Cancelled &bull; Refunded
          </span>
        );
      case 'expired':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-rose-50 dark:bg-rose-950 text-rose-600 dark:text-rose-400 font-bold text-[11px]">
            Expired &bull; Refunded
          </span>
        );
      case 'failed':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-rose-100 text-rose-700 font-bold text-[11px]">
            Failed
          </span>
        );
      default:
        return (
          <span className="px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-700 font-bold text-[11px]">
            {status}
          </span>
        );
    }
  };

  const handleCopy = (text: string, id: string) => {
    navigator.clipboard.writeText(text);
    setCopiedOrderId(id);
    setTimeout(() => setCopiedOrderId(null), 2000);
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <span className="text-xs font-bold uppercase tracking-wider text-sky-600 dark:text-sky-400">
            Order Ledger
          </span>
          <h1 className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-white mt-1">
            Active &amp; Historical Orders
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-1">
            Monitor real-time line leases, countdown expirations, and cancellation refunds.
          </p>
        </div>

        <button
          onClick={() => onNavigate('/numbers')}
          className="px-4 py-2 rounded-xl bg-sky-600 hover:bg-sky-700 text-white font-bold text-xs shadow-xs transition-colors self-start sm:self-auto"
        >
          + Purchase New Number
        </button>
      </div>

      {/* Filter Tabs */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
        {['all', 'waiting_sms', 'sms_received', 'cancelled', 'expired'].map(status => (
          <button
            key={status}
            onClick={() => setFilterStatus(status)}
            className={`px-3.5 py-1.5 rounded-xl text-xs font-bold capitalize whitespace-nowrap transition-colors ${
              filterStatus === status
                ? 'bg-sky-600 text-white shadow-xs'
                : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 hover:border-slate-300'
            }`}
          >
            {status === 'all'
              ? `All Orders (${userOrders.length})`
              : status === 'waiting_sms'
              ? 'Waiting for SMS'
              : status === 'sms_received'
              ? 'Delivered'
              : status}
          </button>
        ))}
      </div>

      {/* Orders Table (Per Requirement 9) */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 dark:bg-slate-800/60 border-b border-slate-200 dark:border-slate-800 text-slate-500 font-bold uppercase tracking-wider">
              <tr>
                <th className="px-6 py-4">Order ID</th>
                <th className="px-6 py-4">Service</th>
                <th className="px-6 py-4">Country</th>
                <th className="px-6 py-4">Virtual Number</th>
                <th className="px-6 py-4">Price</th>
                <th className="px-6 py-4">Status</th>
                <th className="px-6 py-4">Created At</th>
                <th className="px-6 py-4">Received SMS</th>
                <th className="px-6 py-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {filteredOrders.length === 0 ? (
                <tr>
                  <td colSpan={9} className="px-6 py-12 text-center text-slate-400">
                    No orders matching selected status filter.
                  </td>
                </tr>
              ) : (
                filteredOrders.map(order => (
                  <tr key={order.id} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/40 transition-colors">
                    {/* Order ID */}
                    <td className="px-6 py-4 font-mono font-bold text-slate-900 dark:text-white">
                      {order.id}
                    </td>

                    {/* Service */}
                    <td className="px-6 py-4 font-bold text-slate-900 dark:text-white">
                      {order.serviceName}
                    </td>

                    {/* Country */}
                    <td className="px-6 py-4">
                      <span className="text-base mr-1">{order.countryFlag}</span>
                      <span className="font-semibold text-slate-700 dark:text-slate-300">{order.countryName}</span>
                    </td>

                    {/* Virtual Number */}
                    <td className="px-6 py-4 font-mono font-bold text-sky-600 dark:text-sky-400">
                      <div className="flex items-center gap-1.5">
                        <span>{order.number}</span>
                        <button
                          onClick={() => handleCopy(order.number, order.id)}
                          className="p-1 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
                          title="Copy Number"
                        >
                          {copiedOrderId === order.id ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
                        </button>
                      </div>
                    </td>

                    {/* Price */}
                    <td className="px-6 py-4 font-bold font-mono text-slate-900 dark:text-white">
                      ${order.price.toFixed(2)}
                    </td>

                    {/* Status */}
                    <td className="px-6 py-4">
                      {getStatusBadge(order.status)}
                    </td>

                    {/* Created At */}
                    <td className="px-6 py-4 text-slate-500 whitespace-nowrap">
                      {new Date(order.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                      <span className="block text-[10px] text-slate-400">
                        {new Date(order.createdAt).toLocaleDateString()}
                      </span>
                    </td>

                    {/* Received SMS / Code */}
                    <td className="px-6 py-4 max-w-xs">
                      {order.smsCode ? (
                        <div className="flex items-center gap-2">
                          <span className="px-2 py-0.5 bg-sky-50 dark:bg-sky-950 text-sky-700 dark:text-sky-300 font-mono font-black rounded-md border border-sky-200 dark:border-sky-800">
                            {order.smsCode}
                          </span>
                          <span className="text-[11px] text-slate-400 truncate max-w-[120px]">
                            {order.fullSmsMessage}
                          </span>
                        </div>
                      ) : order.status === 'waiting_sms' ? (
                        <span className="text-[11px] text-amber-600 dark:text-amber-400 italic flex items-center gap-1">
                          <Clock className="w-3 h-3 animate-spin" /> Awaiting transmission
                        </span>
                      ) : (
                        <span className="text-slate-400 text-[11px]">None</span>
                      )}
                    </td>

                    {/* Actions */}
                    <td className="px-6 py-4 text-right">
                      <div className="flex items-center justify-end gap-1.5">
                        {order.status === 'waiting_sms' && (
                          <>
                            <button
                              onClick={() => {
                                store.forceDeliverDemoSMS(order.id);
                              }}
                              className="px-2 py-1 rounded-lg bg-amber-500 hover:bg-amber-600 text-white font-bold text-[11px] shadow-2xs flex items-center gap-1"
                              title="Demo mode: force SMS arrival"
                            >
                              <Send className="w-3 h-3" />
                              <span>Test SMS</span>
                            </button>

                            <button
                              onClick={async () => {
                                if (window.confirm('Cancel number and refund balance?')) {
                                  await store.cancelOrder(order.id);
                                }
                              }}
                              className="px-2 py-1 rounded-lg text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950 font-semibold text-[11px]"
                              title="Cancel & Refund"
                            >
                              Cancel Line
                            </button>
                          </>
                        )}

                        {order.smsCode && (
                          <button
                            onClick={() => onNavigate('/sms')}
                            className="px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 text-slate-800 dark:text-slate-200 font-bold text-xs"
                          >
                            View in SMS Inbox
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
