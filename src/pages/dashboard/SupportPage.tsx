import React, { useState } from 'react';
import { useLaracell } from '../../hooks/useLaracell';
import { Modal } from '../../components/common/Modal';
import { SupportTicket, TicketPriority } from '../../types';
import {
  HelpCircle,
  Plus,
  MessageSquare,
  Clock,
  CheckCircle2,
  AlertCircle,
  Send,
  User as UserIcon,
  Shield,
} from 'lucide-react';

export const SupportPage: React.FC = () => {
  const { currentUser, supportTickets, store } = useLaracell();
  const [createModalOpen, setCreateModalOpen] = useState(false);
  const [selectedTicket, setSelectedTicket] = useState<SupportTicket | null>(null);

  // New ticket state
  const [subject, setSubject] = useState('');
  const [category, setCategory] = useState<SupportTicket['category']>('general');
  const [priority, setPriority] = useState<TicketPriority>('medium');
  const [message, setMessage] = useState('');

  // Reply message
  const [replyText, setReplyText] = useState('');

  if (!currentUser) return null;

  const userTickets = supportTickets.filter(t => t.userId === currentUser.id);

  const handleCreateTicket = (e: React.FormEvent) => {
    e.preventDefault();
    if (!subject.trim() || !message.trim()) return;

    store.createSupportTicket(subject.trim(), category, priority, message.trim());
    setSubject('');
    setMessage('');
    setCreateModalOpen(false);
  };

  const handleSendReply = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedTicket || !replyText.trim()) return;

    store.addTicketReply(selectedTicket.id, replyText.trim(), 'user');
    setReplyText('');
    // refresh selected ticket
    const updated = store.getState().supportTickets.find(t => t.id === selectedTicket.id);
    if (updated) setSelectedTicket(updated);
  };

  const getStatusBadge = (status: SupportTicket['status']) => {
    switch (status) {
      case 'open':
        return (
          <span className="px-2.5 py-0.5 rounded-full bg-sky-50 dark:bg-sky-950 text-sky-600 font-bold text-[10px]">
            Open
          </span>
        );
      case 'pending':
        return (
          <span className="px-2.5 py-0.5 rounded-full bg-amber-50 dark:bg-amber-950 text-amber-600 font-bold text-[10px]">
            Staff Replied
          </span>
        );
      case 'resolved':
        return (
          <span className="px-2.5 py-0.5 rounded-full bg-emerald-50 dark:bg-emerald-950 text-emerald-600 font-bold text-[10px]">
            Resolved
          </span>
        );
      case 'closed':
        return (
          <span className="px-2.5 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-500 font-bold text-[10px]">
            Closed
          </span>
        );
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <span className="text-xs font-bold uppercase tracking-wider text-sky-600 dark:text-sky-400">
            Customer Care
          </span>
          <h1 className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-white mt-1">
            Support Desk &amp; Inquiries
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-1">
            Open a direct line to our telecommunications support engineering squad.
          </p>
        </div>

        <button
          onClick={() => setCreateModalOpen(true)}
          className="px-4 py-2.5 rounded-xl bg-sky-600 hover:bg-sky-700 text-white font-bold text-xs flex items-center gap-1.5 shadow-xs transition-colors self-start sm:self-auto"
        >
          <Plus className="w-4 h-4" />
          <span>New Support Ticket</span>
        </button>
      </div>

      {/* Main Grid: Tickets list + Thread view */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Ticket List */}
        <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 p-4 shadow-xs space-y-2">
          <div className="px-3 py-2 font-bold text-xs text-slate-500 uppercase tracking-wider border-b border-slate-100 dark:border-slate-800">
            Your Tickets ({userTickets.length})
          </div>

          <div className="space-y-1.5 max-h-[600px] overflow-y-auto">
            {userTickets.length === 0 ? (
              <div className="py-12 text-center text-slate-400 text-xs">
                No tickets submitted. Need help? Create one above.
              </div>
            ) : (
              userTickets.map(t => (
                <div
                  key={t.id}
                  onClick={() => setSelectedTicket(t)}
                  className={`p-3.5 rounded-2xl cursor-pointer transition-all border text-xs ${
                    selectedTicket?.id === t.id
                      ? 'bg-sky-50 dark:bg-sky-950/50 border-sky-300 dark:border-sky-800 ring-2 ring-sky-500/20'
                      : 'bg-slate-50/50 dark:bg-slate-800/40 border-slate-200/70 dark:border-slate-700/60 hover:border-slate-300'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <span className="font-mono text-[10px] text-slate-400">{t.id}</span>
                    {getStatusBadge(t.status)}
                  </div>
                  <h4 className="font-bold text-slate-900 dark:text-white line-clamp-1">{t.subject}</h4>
                  <div className="flex items-center justify-between text-[11px] text-slate-400 mt-2">
                    <span className="capitalize">{t.category}</span>
                    <span>{new Date(t.updatedAt).toLocaleDateString()}</span>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Thread View */}
        <div className="lg:col-span-2 bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 p-6 shadow-xs flex flex-col justify-between min-h-[500px]">
          {selectedTicket ? (
            <div className="flex flex-col justify-between h-full space-y-6">
              <div>
                <div className="flex items-start justify-between pb-4 border-b border-slate-100 dark:border-slate-800">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-xs font-bold text-sky-600">{selectedTicket.id}</span>
                      {getStatusBadge(selectedTicket.status)}
                      <span className="px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-[10px] capitalize font-medium">
                        {selectedTicket.priority} Priority
                      </span>
                    </div>
                    <h2 className="text-lg font-bold text-slate-900 dark:text-white mt-1">
                      {selectedTicket.subject}
                    </h2>
                    <span className="text-[11px] text-slate-400">
                      Category: {selectedTicket.category} &bull; Created {new Date(selectedTicket.createdAt).toLocaleDateString()}
                    </span>
                  </div>
                </div>

                {/* Messages stream */}
                <div className="py-4 space-y-4 max-h-[350px] overflow-y-auto">
                  {selectedTicket.replies.map(reply => {
                    const isStaff = reply.sender === 'support' || reply.sender === 'admin';
                    return (
                      <div
                        key={reply.id}
                        className={`flex gap-3 text-xs ${isStaff ? 'justify-start' : 'justify-end'}`}
                      >
                        {isStaff && (
                          <div className="w-8 h-8 rounded-xl bg-purple-600 text-white flex items-center justify-center shrink-0">
                            <Shield className="w-4 h-4" />
                          </div>
                        )}
                        <div
                          className={`max-w-md p-4 rounded-2xl ${
                            isStaff
                              ? 'bg-purple-50 dark:bg-purple-950/40 text-slate-800 dark:text-purple-100 border border-purple-200 dark:border-purple-800'
                              : 'bg-sky-600 text-white shadow-xs'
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

              {/* Reply Box */}
              {selectedTicket.status !== 'closed' && (
                <form onSubmit={handleSendReply} className="pt-4 border-t border-slate-100 dark:border-slate-800 flex gap-2">
                  <input
                    type="text"
                    value={replyText}
                    onChange={e => setReplyText(e.target.value)}
                    placeholder="Type your response..."
                    className="flex-1 px-4 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-medium focus:outline-hidden focus:border-sky-500"
                    required
                  />
                  <button
                    type="submit"
                    className="px-4 py-2.5 bg-sky-600 hover:bg-sky-700 text-white rounded-xl font-bold text-xs flex items-center gap-1 shadow-xs transition-colors shrink-0"
                  >
                    <Send className="w-3.5 h-3.5" />
                    <span>Reply</span>
                  </button>
                </form>
              )}
            </div>
          ) : (
            <div className="h-full flex flex-col items-center justify-center text-center text-slate-400 py-20">
              <HelpCircle className="w-12 h-12 text-slate-300 dark:text-slate-700 mb-2" />
              <h3 className="font-bold text-slate-600 dark:text-slate-300 text-sm">Select a ticket to view thread</h3>
              <p className="text-xs text-slate-400 mt-1 max-w-xs">
                Pick a ticket from the left panel to review responses from the Laracell support engineers.
              </p>
            </div>
          )}
        </div>
      </div>

      {/* New Ticket Modal */}
      {createModalOpen && (
        <Modal
          isOpen={createModalOpen}
          onClose={() => setCreateModalOpen(false)}
          title="Create New Support Ticket"
          subtitle="Our engineering team usually responds within 2 hours"
          maxWidth="md"
        >
          <form onSubmit={handleCreateTicket} className="space-y-4">
            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                Subject
              </label>
              <input
                type="text"
                value={subject}
                onChange={e => setSubject(e.target.value)}
                placeholder="Brief summary of issue"
                className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-medium focus:outline-hidden focus:border-sky-500"
                required
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Category
                </label>
                <select
                  value={category}
                  onChange={e => setCategory(e.target.value as any)}
                  className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-medium focus:outline-hidden focus:border-sky-500"
                >
                  <option value="number_issue">Virtual Line / SMS Issue</option>
                  <option value="billing">Wallet &amp; Deposits</option>
                  <option value="api">API Developer Support</option>
                  <option value="general">General Inquiry</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Priority
                </label>
                <select
                  value={priority}
                  onChange={e => setPriority(e.target.value as any)}
                  className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-medium focus:outline-hidden focus:border-sky-500"
                >
                  <option value="low">Low</option>
                  <option value="medium">Medium</option>
                  <option value="high">High</option>
                  <option value="urgent">Urgent (Production API Down)</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                Detailed Message
              </label>
              <textarea
                rows={5}
                value={message}
                onChange={e => setMessage(e.target.value)}
                placeholder="Please describe what happened, order IDs or transaction refs if applicable..."
                className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-medium focus:outline-hidden focus:border-sky-500"
                required
              />
            </div>

            <button
              type="submit"
              className="w-full py-3 rounded-xl bg-sky-600 hover:bg-sky-700 text-white font-bold text-xs shadow-md transition-colors"
            >
              Submit Ticket
            </button>
          </form>
        </Modal>
      )}
    </div>
  );
};
