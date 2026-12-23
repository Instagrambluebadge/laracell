import React, { useState } from 'react';
import { useLaracell } from '../../hooks/useLaracell';
import { SupportTicket } from '../../types';
import {
  HelpCircle,
  Send,
  CheckCircle2,
  XCircle,
  Shield,
  User as UserIcon,
} from 'lucide-react';

export const AdminSupportPage: React.FC = () => {
  const { supportTickets, store, currentUser } = useLaracell();
  const [selectedTicket, setSelectedTicket] = useState<SupportTicket | null>(supportTickets[0] || null);
  const [replyMessage, setReplyMessage] = useState('');

  const handleSendReply = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedTicket || !replyMessage.trim()) return;

    store.addTicketReply(selectedTicket.id, replyMessage.trim(), 'admin');
    setReplyMessage('');

    const updated = store.getState().supportTickets.find(t => t.id === selectedTicket.id);
    if (updated) setSelectedTicket(updated);
  };

  const handleSetStatus = (status: 'resolved' | 'closed') => {
    if (!selectedTicket) return;
    store.resolveTicket(selectedTicket.id, status);
    const updated = store.getState().supportTickets.find(t => t.id === selectedTicket.id);
    if (updated) setSelectedTicket(updated);
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-black text-slate-900 dark:text-white">Customer Support Desk</h1>
        <p className="text-xs text-slate-500 mt-1">
          Respond to user inquiries, investigate line delivery bottlenecks, and resolve support cases.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Ticket List */}
        <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 p-4 shadow-xs space-y-2">
          <div className="px-3 py-2 font-bold text-xs text-slate-500 uppercase tracking-wider border-b border-slate-100 dark:border-slate-800">
            Open Support Tickets ({supportTickets.length})
          </div>

          <div className="space-y-1.5 max-h-[600px] overflow-y-auto">
            {supportTickets.map(t => (
              <div
                key={t.id}
                onClick={() => setSelectedTicket(t)}
                className={`p-3.5 rounded-2xl cursor-pointer transition-all border text-xs ${
                  selectedTicket?.id === t.id
                    ? 'bg-purple-50 dark:bg-purple-950/40 border-purple-300 dark:border-purple-800 ring-2 ring-purple-500/20'
                    : 'bg-slate-50/50 dark:bg-slate-800/40 border-slate-200/70 dark:border-slate-700/60 hover:border-slate-300'
                }`}
              >
                <div className="flex items-center justify-between gap-2 mb-1">
                  <span className="font-mono text-[10px] text-slate-400">{t.id}</span>
                  <span
                    className={`px-2 py-0.5 rounded-full font-bold text-[10px] uppercase ${
                      t.status === 'open'
                        ? 'bg-amber-50 text-amber-600'
                        : t.status === 'resolved'
                        ? 'bg-emerald-50 text-emerald-600'
                        : 'bg-slate-100 text-slate-600'
                    }`}
                  >
                    {t.status}
                  </span>
                </div>
                <h4 className="font-bold text-slate-900 dark:text-white line-clamp-1">{t.subject}</h4>
                <div className="text-[11px] text-slate-400 mt-1">
                  From: {t.userName} ({t.userEmail})
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Selected Ticket Conversation Thread */}
        <div className="lg:col-span-2 bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 p-6 shadow-xs flex flex-col justify-between min-h-[500px]">
          {selectedTicket ? (
            <div className="flex flex-col justify-between h-full space-y-6">
              <div>
                <div className="flex items-start justify-between pb-4 border-b border-slate-100 dark:border-slate-800">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-xs font-bold text-purple-600">{selectedTicket.id}</span>
                      <span className="px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-[10px] font-bold uppercase text-slate-700 dark:text-slate-300">
                        {selectedTicket.category}
                      </span>
                      <span className="px-2 py-0.5 rounded-full bg-rose-50 text-rose-600 text-[10px] font-bold uppercase">
                        {selectedTicket.priority} Priority
                      </span>
                    </div>
                    <h2 className="text-lg font-bold text-slate-900 dark:text-white mt-1">
                      {selectedTicket.subject}
                    </h2>
                    <span className="text-[11px] text-slate-400">
                      User: {selectedTicket.userName} &bull; {selectedTicket.userEmail}
                    </span>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => handleSetStatus('resolved')}
                      className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs"
                    >
                      Mark Resolved
                    </button>
                    <button
                      onClick={() => handleSetStatus('closed')}
                      className="px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs"
                    >
                      Close Ticket
                    </button>
                  </div>
                </div>

                {/* Messages stream */}
                <div className="py-4 space-y-4 max-h-[350px] overflow-y-auto">
                  {selectedTicket.replies.map(reply => {
                    const isAdminMsg = reply.sender === 'admin' || reply.sender === 'support';
                    return (
                      <div
                        key={reply.id}
                        className={`flex gap-3 text-xs ${isAdminMsg ? 'justify-end' : 'justify-start'}`}
                      >
                        {!isAdminMsg && (
                          <div className="w-8 h-8 rounded-xl bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-200 flex items-center justify-center shrink-0 font-bold text-xs">
                            {reply.senderName.charAt(0)}
                          </div>
                        )}
                        <div
                          className={`max-w-md p-4 rounded-2xl ${
                            isAdminMsg
                              ? 'bg-purple-600 text-white shadow-xs'
                              : 'bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-100 border border-slate-200 dark:border-slate-700'
                          }`}
                        >
                          <div className="flex items-center justify-between text-[10px] mb-1 font-semibold opacity-80">
                            <span>{reply.senderName}</span>
                            <span>{new Date(reply.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                          </div>
                          <p className="leading-relaxed whitespace-pre-wrap">{reply.message}</p>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Admin Reply Form */}
              <form onSubmit={handleSendReply} className="pt-4 border-t border-slate-100 dark:border-slate-800 flex gap-2">
                <input
                  type="text"
                  value={replyMessage}
                  onChange={e => setReplyMessage(e.target.value)}
                  placeholder="Type official administrative reply to user..."
                  className="flex-1 px-4 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-medium focus:outline-hidden focus:border-purple-500"
                  required
                />
                <button
                  type="submit"
                  className="px-5 py-2.5 bg-purple-600 hover:bg-purple-700 text-white rounded-xl font-bold text-xs flex items-center gap-1.5 shadow-xs transition-colors shrink-0"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>Send Reply</span>
                </button>
              </form>
            </div>
          ) : (
            <div className="h-full flex items-center justify-center text-slate-400 text-xs">
              Select a support ticket to respond.
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
