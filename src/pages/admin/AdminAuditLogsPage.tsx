import React, { useState } from 'react';
import { useLaracell } from '../../hooks/useLaracell';
import { ShieldCheck, Search, FileText, Lock } from 'lucide-react';

export const AdminAuditLogsPage: React.FC = () => {
  const { auditLogs } = useLaracell();
  const [search, setSearch] = useState('');

  const filtered = auditLogs.filter(log =>
    log.action.toLowerCase().includes(search.toLowerCase()) ||
    log.adminEmail.toLowerCase().includes(search.toLowerCase()) ||
    (log.targetUserEmail && log.targetUserEmail.toLowerCase().includes(search.toLowerCase())) ||
    log.reason.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black text-slate-900 dark:text-white">Security &amp; Administrative Audit Logs</h1>
          <p className="text-xs text-slate-500 mt-1">
            Tamper-evident chronological log of all balance adjustments, status changes, and platform parameter mutations.
          </p>
        </div>

        <div className="relative w-full sm:w-64">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={e => setSearch(e.target.value)}
            placeholder="Search audit records..."
            className="w-full pl-9 pr-3.5 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl text-xs font-medium focus:outline-hidden"
          />
        </div>
      </div>

      {/* Audit Logs Table (Per Requirement 23) */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 dark:bg-slate-800/60 border-b border-slate-200 dark:border-slate-800 text-slate-500 font-bold uppercase tracking-wider">
              <tr>
                <th className="px-6 py-4">Timestamp</th>
                <th className="px-6 py-4">Admin Actor</th>
                <th className="px-6 py-4">Action</th>
                <th className="px-6 py-4">Target User / Entity</th>
                <th className="px-6 py-4">Delta (Old &rarr; New)</th>
                <th className="px-6 py-4">Mandatory Audit Reason</th>
                <th className="px-6 py-4 text-right">IP Address</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {filtered.map(log => (
                <tr key={log.id} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/40">
                  <td className="px-6 py-4 text-slate-500 whitespace-nowrap text-[11px]">
                    {new Date(log.timestamp).toLocaleDateString()}{' '}
                    <span className="text-[10px] text-slate-400">
                      {new Date(log.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                    </span>
                  </td>
                  <td className="px-6 py-4 font-bold text-purple-600 dark:text-purple-400">
                    {log.adminEmail}
                  </td>
                  <td className="px-6 py-4 font-bold text-slate-900 dark:text-white">
                    {log.action}
                  </td>
                  <td className="px-6 py-4 text-slate-700 dark:text-slate-300">
                    {log.targetUserEmail || log.targetUserId || 'Global System'}
                  </td>
                  <td className="px-6 py-4 font-mono text-[11px]">
                    {log.oldValue && log.newValue ? (
                      <span>
                        <span className="text-slate-400">{log.oldValue}</span>
                        <span className="text-purple-500 font-bold mx-1">&rarr;</span>
                        <span className="text-slate-900 dark:text-white font-bold">{log.newValue}</span>
                      </span>
                    ) : (
                      <span className="text-slate-400">—</span>
                    )}
                  </td>
                  <td className="px-6 py-4 text-slate-600 dark:text-slate-300 max-w-xs italic">
                    &ldquo;{log.reason}&rdquo;
                  </td>
                  <td className="px-6 py-4 text-right font-mono text-slate-400 text-[11px]">
                    {log.ipAddress}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
