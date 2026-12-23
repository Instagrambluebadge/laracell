import React, { useState } from 'react';
import { useLaracell } from '../../hooks/useLaracell';
import {
  MessageSquare,
  Copy,
  Check,
  RefreshCw,
  Search,
  Filter,
  CheckCircle2,
  Clock,
  Send,
  Radio,
  ExternalLink,
} from 'lucide-react';

interface SmsInboxPageProps {
  onNavigate: (route: string) => void;
}

export const SmsInboxPage: React.FC<SmsInboxPageProps> = ({ onNavigate }) => {
  const { currentUser, smsMessages, orders, store } = useLaracell();
  const [search, setSearch] = useState('');
  const [copiedCodeId, setCopiedCodeId] = useState<string | null>(null);
  const [copiedMsgId, setCopiedMsgId] = useState<string | null>(null);
  const [isRefreshing, setIsRefreshing] = useState(false);

  if (!currentUser) return null;

  const userSms = smsMessages.filter(s => s.userId === currentUser.id);
  const waitingOrders = orders.filter(o => o.userId === currentUser.id && o.status === 'waiting_sms');

  const filtered = userSms.filter(s => {
    return (
      s.serviceName.toLowerCase().includes(search.toLowerCase()) ||
      s.phoneNumber.includes(search) ||
      s.code.includes(search) ||
      s.fullMessage.toLowerCase().includes(search.toLowerCase())
    );
  });

  const handleCopyCode = (code: string, id: string) => {
    navigator.clipboard.writeText(code);
    setCopiedCodeId(id);
    setTimeout(() => setCopiedCodeId(null), 2000);
  };

  const handleCopyMessage = (msg: string, id: string) => {
    navigator.clipboard.writeText(msg);
    setCopiedMsgId(id);
    setTimeout(() => setCopiedMsgId(null), 2000);
  };

  const handleManualRefresh = async () => {
    setIsRefreshing(true);
    await store.checkPendingOrders();
    setTimeout(() => setIsRefreshing(false), 600);
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <span className="text-xs font-bold uppercase tracking-wider text-sky-600 dark:text-sky-400">
            Real-time Feed
          </span>
          <h1 className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-white mt-1">
            Incoming SMS Inbox
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-1">
            Real-time verification codes and incoming carrier message packets.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={handleManualRefresh}
            disabled={isRefreshing}
            className="px-3.5 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-slate-300 text-slate-700 dark:text-slate-300 font-bold text-xs flex items-center gap-1.5 shadow-2xs transition-colors"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isRefreshing ? 'animate-spin text-sky-600' : ''}`} />
            <span>Refresh Inbox</span>
          </button>

          <button
            onClick={() => onNavigate('/numbers')}
            className="px-4 py-2 rounded-xl bg-sky-600 hover:bg-sky-700 text-white font-bold text-xs shadow-xs transition-colors"
          >
            + Get Another Number
          </button>
        </div>
      </div>

      {/* Active Listening / Pending Banner */}
      {waitingOrders.length > 0 && (
        <div className="p-4 rounded-2xl bg-sky-50 dark:bg-sky-950/40 border border-sky-200 dark:border-sky-800 text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <span className="w-3 h-3 rounded-full bg-sky-500 animate-ping" />
            <div>
              <span className="font-bold text-sky-950 dark:text-sky-200">
                Listening for incoming SMS ({waitingOrders.length} active numbers)
              </span>
              <p className="text-sky-700 dark:text-sky-300 text-[11px] mt-0.5">
                Lines: {waitingOrders.map(o => `${o.serviceName} (${o.number})`).join(', ')}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              onClick={() => {
                store.forceDeliverDemoSMS(waitingOrders[0].id);
              }}
              className="px-3 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-600 text-white font-bold text-[11px] flex items-center gap-1 shadow-xs"
              title="Fast simulation test"
            >
              <Send className="w-3 h-3" />
              <span>Trigger Test SMS Arrival</span>
            </button>
          </div>
        </div>
      )}

      {/* Search and Filters */}
      <div className="bg-white dark:bg-slate-900 p-4 rounded-3xl border border-slate-200 dark:border-slate-800 shadow-xs flex items-center justify-between gap-4">
        <div className="relative w-full max-w-sm">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={e => setSearch(e.target.value)}
            placeholder="Search by service, phone number, or OTP code..."
            className="w-full pl-9 pr-3.5 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-medium focus:outline-hidden focus:border-sky-500"
          />
        </div>

        <div className="text-xs text-slate-500 font-medium">
          Total Messages: <strong className="text-slate-900 dark:text-white">{userSms.length}</strong>
        </div>
      </div>

      {/* SMS Table (Per Requirement 8) */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 dark:bg-slate-800/60 border-b border-slate-200 dark:border-slate-800 text-slate-500 font-bold uppercase tracking-wider">
              <tr>
                <th className="px-6 py-4">ID</th>
                <th className="px-6 py-4">Service</th>
                <th className="px-6 py-4">Country</th>
                <th className="px-6 py-4">Phone Number</th>
                <th className="px-6 py-4">Received SMS &amp; Code</th>
                <th className="px-6 py-4">Time</th>
                <th className="px-6 py-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-6 py-12 text-center text-slate-400">
                    <MessageSquare className="w-8 h-8 mx-auto text-slate-300 dark:text-slate-700 mb-2" />
                    <p className="font-semibold text-slate-600 dark:text-slate-400">No messages in inbox</p>
                    <p className="text-[11px] text-slate-400 mt-1">
                      Buy a virtual number and send a code from your service to see it appear here.
                    </p>
                  </td>
                </tr>
              ) : (
                filtered.map(sms => (
                  <tr key={sms.id} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/40 transition-colors">
                    {/* ID */}
                    <td className="px-6 py-4 font-mono text-slate-400 text-[11px]">
                      {sms.id.slice(-8)}
                    </td>

                    {/* Service */}
                    <td className="px-6 py-4 font-bold text-slate-900 dark:text-white">
                      {sms.serviceName}
                    </td>

                    {/* Country */}
                    <td className="px-6 py-4 text-base">
                      {sms.countryFlag}
                    </td>

                    {/* Number */}
                    <td className="px-6 py-4 font-mono font-bold text-slate-800 dark:text-slate-200">
                      {sms.phoneNumber}
                    </td>

                    {/* SMS Message & Code */}
                    <td className="px-6 py-4 max-w-md">
                      <div className="space-y-1.5">
                        <div className="font-mono text-slate-700 dark:text-slate-300 text-xs">
                          {sms.fullMessage}
                        </div>
                        {sms.code && (
                          <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-sky-50 dark:bg-sky-950/70 border border-sky-200 dark:border-sky-800 text-sky-700 dark:text-sky-300 font-mono font-black text-sm">
                            <span>Code:</span>
                            <span className="tracking-wider">{sms.code}</span>
                          </div>
                        )}
                      </div>
                    </td>

                    {/* Time */}
                    <td className="px-6 py-4 text-slate-500 whitespace-nowrap text-[11px]">
                      {new Date(sms.receivedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
                      <span className="block text-[10px] text-slate-400">
                        {new Date(sms.receivedAt).toLocaleDateString()}
                      </span>
                    </td>

                    {/* Actions */}
                    <td className="px-6 py-4 text-right">
                      <div className="flex items-center justify-end gap-1.5">
                        {sms.code && (
                          <button
                            onClick={() => handleCopyCode(sms.code, sms.id)}
                            className="px-2.5 py-1 rounded-lg bg-sky-600 hover:bg-sky-700 text-white font-bold text-xs shadow-2xs flex items-center gap-1 transition-colors"
                            title="Copy Verification Code"
                          >
                            {copiedCodeId === sms.id ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                            <span>{copiedCodeId === sms.id ? 'Copied' : 'Copy Code'}</span>
                          </button>
                        )}

                        <button
                          onClick={() => handleCopyMessage(sms.fullMessage, sms.id)}
                          className="px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 text-slate-700 dark:text-slate-300 font-semibold text-xs transition-colors"
                          title="Copy Full Message Text"
                        >
                          {copiedMsgId === sms.id ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
                          <span>{copiedMsgId === sms.id ? 'Copied' : 'Copy Text'}</span>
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
    </div>
  );
};
