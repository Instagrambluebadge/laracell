import React, { useState } from 'react';
import { useLaracell } from '../../hooks/useLaracell';
import { Modal } from '../../components/common/Modal';
import { User, UserStatus } from '../../types';
import {
  Users,
  Search,
  Filter,
  Shield,
  ShieldAlert,
  Ban,
  CheckCircle2,
  DollarSign,
  Edit3,
  Smartphone,
  Wallet,
  Clock,
  AlertCircle,
  Key,
  Lock,
  Plus,
  UserPlus,
} from 'lucide-react';

export const AdminUsersPage: React.FC = () => {
  const { users, currentUser, orders, deposits, transactions, store } = useLaracell();
  const [search, setSearch] = useState('');
  const [selectedUser, setSelectedUser] = useState<User | null>(null);

  // Balance adjustment modal
  const [adjustModalOpen, setAdjustModalOpen] = useState(false);
  const [adjustTargetUser, setAdjustTargetUser] = useState<User | null>(null);
  const [adjustAmount, setAdjustAmount] = useState<number>(10);
  const [adjustReason, setAdjustReason] = useState<string>('');
  const [adjustError, setAdjustError] = useState<string | null>(null);

  // Admin Password Change/Reset Modal
  const [passwordModalOpen, setPasswordModalOpen] = useState(false);
  const [passwordTargetUser, setPasswordTargetUser] = useState<User | null>(null);
  const [newPassword, setNewPassword] = useState('');
  const [passwordReason, setPasswordReason] = useState('');
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [passwordSuccess, setPasswordSuccess] = useState<string | null>(null);

  // Add New User Modal
  const [createUserModalOpen, setCreateUserModalOpen] = useState(false);
  const [newUserName, setNewUserName] = useState('');
  const [newUserEmail, setNewUserEmail] = useState('');
  const [newUserPassword, setNewUserPassword] = useState('demo123456');
  const [newUserRole, setNewUserRole] = useState<'user' | 'admin'>('user');
  const [newUserBalance, setNewUserBalance] = useState<number>(10);
  const [createUserError, setCreateUserError] = useState<string | null>(null);

  const filteredUsers = users.filter(u => {
    return (
      u.fullName.toLowerCase().includes(search.toLowerCase()) ||
      u.email.toLowerCase().includes(search.toLowerCase()) ||
      u.id.toLowerCase().includes(search.toLowerCase())
    );
  });

  const handleOpenAdjust = (user: User) => {
    setAdjustTargetUser(user);
    setAdjustAmount(10);
    setAdjustReason('');
    setAdjustError(null);
    setAdjustModalOpen(true);
  };

  const handleConfirmAdjust = (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser || !adjustTargetUser) return;

    if (!adjustReason || adjustReason.trim().length < 5) {
      setAdjustError('Please provide an explicit audit reason (minimum 5 characters).');
      return;
    }

    const res = store.adminAdjustBalance(currentUser.id, adjustTargetUser.id, adjustAmount, adjustReason.trim());
    if (res.success) {
      setAdjustModalOpen(false);
      setAdjustTargetUser(null);
      if (selectedUser?.id === adjustTargetUser.id) {
        const fresh = store.getState().users.find(u => u.id === adjustTargetUser.id);
        if (fresh) setSelectedUser(fresh);
      }
    } else {
      setAdjustError(res.error || 'Failed to adjust balance');
    }
  };

  const handleOpenPasswordReset = (user: User) => {
    setPasswordTargetUser(user);
    setNewPassword('');
    setPasswordReason('Admin requested security reset');
    setPasswordError(null);
    setPasswordSuccess(null);
    setPasswordModalOpen(true);
  };

  const generateRandomUserPassword = () => {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789!@#$';
    let res = '';
    for (let i = 0; i < 10; i++) {
      res += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    setNewPassword(res);
  };

  const handleConfirmPasswordReset = (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser || !passwordTargetUser) return;

    if (newPassword.length < 6) {
      setPasswordError('New password must be at least 6 characters.');
      return;
    }

    const res = store.adminResetUserPassword(currentUser.id, passwordTargetUser.id, newPassword, passwordReason);
    if (res.success) {
      setPasswordSuccess(`Password for ${passwordTargetUser.email} has been updated.`);
      setTimeout(() => {
        setPasswordModalOpen(false);
        setPasswordTargetUser(null);
      }, 1500);
    } else {
      setPasswordError(res.error || 'Failed to update password');
    }
  };

  const handleCreateUser = (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser) return;
    setCreateUserError(null);

    const res = store.adminCreateUser(currentUser.id, {
      fullName: newUserName.trim(),
      email: newUserEmail.trim(),
      password: newUserPassword,
      role: newUserRole,
      balance: newUserBalance,
    });

    if (res.success) {
      setCreateUserModalOpen(false);
      setNewUserName('');
      setNewUserEmail('');
      setNewUserPassword('demo123456');
    } else {
      setCreateUserError(res.error || 'Failed to create user');
    }
  };

  const handleStatusChange = (user: User, status: UserStatus) => {
    if (!currentUser) return;
    const reason = window.prompt(`Enter mandatory reason for changing ${user.fullName}'s status to "${status}":`);
    if (reason && reason.trim()) {
      store.adminSetUserStatus(currentUser.id, user.id, status, reason.trim());
    }
  };

  const handleRoleToggle = (user: User) => {
    if (!currentUser) return;
    const newRole = user.role === 'admin' ? 'user' : 'admin';
    const reason = window.prompt(`Confirm changing ${user.fullName} role to "${newRole}". Enter audit reason:`);
    if (reason && reason.trim()) {
      store.adminSetUserRole(currentUser.id, user.id, newRole, reason.trim());
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black text-slate-900 dark:text-white">User Accounts Directorate</h1>
          <p className="text-xs text-slate-500 mt-1">
            Browse accounts, audit balances, reset user passwords, toggle RBAC roles, and manage fraud sanctions.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <div className="relative w-full sm:w-64">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={e => setSearch(e.target.value)}
              placeholder="Search by name, email, ID..."
              className="w-full pl-9 pr-3.5 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl text-xs font-medium focus:outline-hidden focus:border-purple-500"
            />
          </div>

          <button
            onClick={() => setCreateUserModalOpen(true)}
            className="px-3.5 py-2 bg-purple-600 hover:bg-purple-700 text-white rounded-xl text-xs font-bold flex items-center gap-1.5 shadow-xs transition-colors shrink-0"
          >
            <UserPlus className="w-4 h-4" />
            <span>+ Add User</span>
          </button>
        </div>
      </div>

      {/* Users Table */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 dark:bg-slate-800/60 border-b border-slate-200 dark:border-slate-800 text-slate-500 font-bold uppercase tracking-wider">
              <tr>
                <th className="px-6 py-4">User</th>
                <th className="px-6 py-4">Role</th>
                <th className="px-6 py-4">Balance</th>
                <th className="px-6 py-4">Password</th>
                <th className="px-6 py-4">Status</th>
                <th className="px-6 py-4">Created</th>
                <th className="px-6 py-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {filteredUsers.map(user => {
                return (
                  <tr key={user.id} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/40 transition-colors">
                    {/* User */}
                    <td className="px-6 py-4">
                      <div className="font-bold text-slate-900 dark:text-white">{user.fullName}</div>
                      <div className="text-[11px] text-slate-500">{user.email}</div>
                      <div className="font-mono text-[10px] text-slate-400 mt-0.5">ID: {user.id}</div>
                    </td>

                    {/* Role */}
                    <td className="px-6 py-4">
                      <span
                        className={`px-2 py-0.5 rounded-full font-bold text-[10px] uppercase ${
                          user.role === 'admin'
                            ? 'bg-purple-100 text-purple-700 dark:bg-purple-950 dark:text-purple-300'
                            : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
                        }`}
                      >
                        {user.role}
                      </span>
                    </td>

                    {/* Balance */}
                    <td className="px-6 py-4 font-mono font-bold text-sm text-slate-900 dark:text-white">
                      ${user.balance.toFixed(2)}
                    </td>

                    {/* Password status */}
                    <td className="px-6 py-4">
                      <div className="flex items-center gap-1.5 font-mono text-[11px] text-slate-400">
                        <span>&bull;&bull;&bull;&bull;&bull;&bull;&bull;&bull;</span>
                        <button
                          onClick={() => handleOpenPasswordReset(user)}
                          className="px-2 py-0.5 rounded-md bg-indigo-50 dark:bg-indigo-950 text-indigo-600 dark:text-indigo-400 font-bold hover:bg-indigo-100 transition-colors flex items-center gap-1"
                          title="Change / Reset User Password"
                        >
                          <Lock className="w-2.5 h-2.5" />
                          <span>Change</span>
                        </button>
                      </div>
                    </td>

                    {/* Status */}
                    <td className="px-6 py-4">
                      <span
                        className={`px-2 py-0.5 rounded-full font-bold text-[10px] capitalize ${
                          user.status === 'active'
                            ? 'bg-emerald-50 dark:bg-emerald-950 text-emerald-600'
                            : user.status === 'suspended'
                            ? 'bg-amber-50 dark:bg-amber-950 text-amber-600'
                            : 'bg-rose-50 dark:bg-rose-950 text-rose-600'
                        }`}
                      >
                        {user.status}
                      </span>
                    </td>

                    {/* Created */}
                    <td className="px-6 py-4 text-slate-500 whitespace-nowrap text-[11px]">
                      {new Date(user.createdAt).toLocaleDateString()}
                    </td>

                    {/* Actions */}
                    <td className="px-6 py-4 text-right">
                      <div className="flex items-center justify-end gap-1.5">
                        <button
                          onClick={() => setSelectedUser(user)}
                          className="px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 text-slate-700 dark:text-slate-300 font-bold text-xs"
                        >
                          Details
                        </button>

                        <button
                          onClick={() => handleOpenPasswordReset(user)}
                          className="px-2.5 py-1 rounded-lg bg-indigo-50 dark:bg-indigo-950 text-indigo-700 dark:text-indigo-300 font-bold text-xs hover:bg-indigo-100 flex items-center gap-1 transition-colors"
                          title="Change / Set User Password"
                        >
                          <Lock className="w-3 h-3" />
                          <span>Change Password</span>
                        </button>

                        <button
                          onClick={() => handleOpenAdjust(user)}
                          className="px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-700 font-bold text-xs hover:bg-emerald-100"
                          title="Adjust Balance"
                        >
                          &plusmn; Balance
                        </button>

                        {user.status === 'active' ? (
                          <button
                            onClick={() => handleStatusChange(user, 'suspended')}
                            className="px-2 py-1 rounded-lg text-amber-600 hover:bg-amber-50 text-xs font-semibold"
                            title="Suspend User"
                          >
                            Suspend
                          </button>
                        ) : (
                          <button
                            onClick={() => handleStatusChange(user, 'active')}
                            className="px-2 py-1 rounded-lg text-emerald-600 hover:bg-emerald-50 text-xs font-semibold"
                            title="Unban / Activate"
                          >
                            Activate
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* User Details Modal */}
      {selectedUser && (
        <Modal
          isOpen={Boolean(selectedUser)}
          onClose={() => setSelectedUser(null)}
          title={`User Details: ${selectedUser.fullName}`}
          subtitle={`Account ID: ${selectedUser.id}`}
          maxWidth="lg"
        >
          <div className="space-y-4 text-xs">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 p-3 bg-slate-50 dark:bg-slate-800/60 rounded-2xl border border-slate-200 dark:border-slate-700">
              <div>
                <span className="text-slate-400 block">Balance:</span>
                <span className="font-bold text-base font-mono text-emerald-600">
                  ${selectedUser.balance.toFixed(2)}
                </span>
              </div>
              <div>
                <span className="text-slate-400 block">Status:</span>
                <span className="font-bold capitalize">{selectedUser.status}</span>
              </div>
              <div>
                <span className="text-slate-400 block">Role:</span>
                <span className="font-bold uppercase text-purple-600">{selectedUser.role}</span>
              </div>
              <div>
                <span className="text-slate-400 block">Referral Code:</span>
                <span className="font-mono font-bold">{selectedUser.referralCode}</span>
              </div>
            </div>

            <div className="space-y-2">
              <div className="font-bold text-slate-800 dark:text-slate-200">Management Actions</div>
              <div className="flex flex-wrap gap-2">
                <button
                  onClick={() => {
                    handleOpenPasswordReset(selectedUser);
                  }}
                  className="px-3 py-1.5 rounded-lg bg-sky-600 text-white font-bold text-xs flex items-center gap-1"
                >
                  <Lock className="w-3.5 h-3.5" />
                  <span>Change Password</span>
                </button>

                <button
                  onClick={() => handleOpenAdjust(selectedUser)}
                  className="px-3 py-1.5 rounded-lg bg-emerald-600 text-white font-bold text-xs"
                >
                  Adjust Balance
                </button>

                <button
                  onClick={() => handleRoleToggle(selectedUser)}
                  className="px-3 py-1.5 rounded-lg bg-purple-600 text-white font-bold text-xs"
                >
                  Toggle Role ({selectedUser.role === 'admin' ? 'Demote to User' : 'Promote to Admin'})
                </button>

                {selectedUser.status === 'active' ? (
                  <>
                    <button
                      onClick={() => handleStatusChange(selectedUser, 'suspended')}
                      className="px-3 py-1.5 rounded-lg bg-amber-500 text-white font-bold text-xs"
                    >
                      Suspend Account
                    </button>
                    <button
                      onClick={() => handleStatusChange(selectedUser, 'banned')}
                      className="px-3 py-1.5 rounded-lg bg-rose-600 text-white font-bold text-xs"
                    >
                      Permanently Ban
                    </button>
                  </>
                ) : (
                  <button
                    onClick={() => handleStatusChange(selectedUser, 'active')}
                    className="px-3 py-1.5 rounded-lg bg-emerald-600 text-white font-bold text-xs"
                  >
                    Restore &amp; Activate
                  </button>
                )}
              </div>
            </div>

            <div className="pt-2 border-t border-slate-100 dark:border-slate-800 text-[11px] text-slate-400">
              Registration Date: {new Date(selectedUser.createdAt).toLocaleString()} &bull; Last Login: {new Date(selectedUser.lastLogin).toLocaleString()}
            </div>
          </div>
        </Modal>
      )}

      {/* Admin Reset User Password Modal (Per User Request) */}
      {passwordModalOpen && passwordTargetUser && (
        <Modal
          isOpen={passwordModalOpen}
          onClose={() => setPasswordModalOpen(false)}
          title={`Change Password: ${passwordTargetUser.fullName}`}
          subtitle={`Set a new secure password for account ${passwordTargetUser.email}`}
          maxWidth="md"
        >
          <form onSubmit={handleConfirmPasswordReset} className="space-y-4">
            {passwordError && (
              <div className="p-3 rounded-xl bg-rose-50 text-rose-700 text-xs flex items-center gap-1.5">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{passwordError}</span>
              </div>
            )}
            {passwordSuccess && (
              <div className="p-3 rounded-xl bg-emerald-50 text-emerald-700 text-xs flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>{passwordSuccess}</span>
              </div>
            )}

            <div>
              <div className="flex justify-between items-center mb-1">
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300">
                  New Account Password
                </label>
                <button
                  type="button"
                  onClick={generateRandomUserPassword}
                  className="text-[11px] text-indigo-600 dark:text-indigo-400 font-bold hover:underline"
                >
                  Generate Strong Password
                </button>
              </div>
              <input
                type="text"
                value={newPassword}
                onChange={e => setNewPassword(e.target.value)}
                placeholder="Enter new password (min 6 characters)"
                className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-mono font-bold focus:outline-hidden focus:border-sky-500"
                required
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                Mandatory Audit Reason
              </label>
              <input
                type="text"
                value={passwordReason}
                onChange={e => setPasswordReason(e.target.value)}
                placeholder="e.g. User requested password assistance via verified ticket #201"
                className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs focus:outline-hidden focus:border-sky-500"
                required
              />
              <div className="flex items-center gap-1.5 mt-1.5 text-[10px]">
                <span className="text-slate-400">Quick reasons:</span>
                <button
                  type="button"
                  onClick={() => setPasswordReason('User requested password reset via support ticket')}
                  className="px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200"
                >
                  Support Request
                </button>
                <button
                  type="button"
                  onClick={() => setPasswordReason('Administrative security compliance refresh')}
                  className="px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200"
                >
                  Security Update
                </button>
              </div>
            </div>

            <button
              type="submit"
              className="w-full py-2.5 rounded-xl bg-sky-600 hover:bg-sky-700 text-white font-bold text-xs shadow-md transition-colors"
            >
              Update Password &amp; Commit to Audit Log
            </button>
          </form>
        </Modal>
      )}

      {/* Adjust Balance Modal */}
      {adjustModalOpen && adjustTargetUser && (
        <Modal
          isOpen={adjustModalOpen}
          onClose={() => setAdjustModalOpen(false)}
          title={`Adjust Wallet Balance: ${adjustTargetUser.fullName}`}
          subtitle="All manual ledger adjustments require an immutable audit trail reason"
          maxWidth="md"
        >
          <form onSubmit={handleConfirmAdjust} className="space-y-4">
            {adjustError && (
              <div className="p-3 rounded-xl bg-rose-50 text-rose-700 text-xs flex items-center gap-1.5">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{adjustError}</span>
              </div>
            )}

            <div className="p-3 bg-slate-50 dark:bg-slate-800 rounded-xl text-xs flex justify-between">
              <span className="text-slate-500">Current Balance:</span>
              <span className="font-bold font-mono text-slate-900 dark:text-white">
                ${adjustTargetUser.balance.toFixed(2)} USD
              </span>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                Adjustment Amount ($ USD &bull; Positive to credit, negative to debit)
              </label>
              <input
                type="number"
                step="0.01"
                value={adjustAmount}
                onChange={e => setAdjustAmount(parseFloat(e.target.value) || 0)}
                className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-bold font-mono"
                required
              />
              <span className="text-[10px] text-slate-400 mt-0.5 block">
                Resulting Balance: ${(adjustTargetUser.balance + adjustAmount).toFixed(2)} USD
              </span>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                Audit Reason (Mandatory &bull; Recorded to Security Log)
              </label>
              <textarea
                rows={3}
                value={adjustReason}
                onChange={e => setAdjustReason(e.target.value)}
                placeholder="e.g. Promotional credit grant / Manual wire confirmation ref #9421"
                className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs"
                required
              />
            </div>

            <button
              type="submit"
              className="w-full py-2.5 rounded-xl bg-purple-600 hover:bg-purple-700 text-white font-bold text-xs shadow-md transition-colors"
            >
              Commit Financial Adjustment &amp; Sign Audit Log
            </button>
          </form>
        </Modal>
      )}

      {/* Add New User Modal */}
      {createUserModalOpen && (
        <Modal
          isOpen={createUserModalOpen}
          onClose={() => setCreateUserModalOpen(false)}
          title="Provision New Account"
          subtitle="Manually register and provision a customer or admin account"
          maxWidth="md"
        >
          <form onSubmit={handleCreateUser} className="space-y-4">
            {createUserError && (
              <div className="p-3 rounded-xl bg-rose-50 text-rose-700 text-xs flex items-center gap-1.5">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{createUserError}</span>
              </div>
            )}

            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                Full Name
              </label>
              <input
                type="text"
                value={newUserName}
                onChange={e => setNewUserName(e.target.value)}
                placeholder="e.g. John Doe"
                className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-medium"
                required
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                Email Address
              </label>
              <input
                type="email"
                value={newUserEmail}
                onChange={e => setNewUserEmail(e.target.value)}
                placeholder="john@example.com"
                className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-medium"
                required
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Initial Password
                </label>
                <input
                  type="text"
                  value={newUserPassword}
                  onChange={e => setNewUserPassword(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-mono"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Role
                </label>
                <select
                  value={newUserRole}
                  onChange={e => setNewUserRole(e.target.value as any)}
                  className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-medium"
                >
                  <option value="user">Regular User</option>
                  <option value="admin">Administrator</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                Initial Account Balance ($ USD)
              </label>
              <input
                type="number"
                step="0.01"
                value={newUserBalance}
                onChange={e => setNewUserBalance(parseFloat(e.target.value) || 0)}
                className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-mono font-bold"
                required
              />
            </div>

            <button
              type="submit"
              className="w-full py-2.5 rounded-xl bg-purple-600 hover:bg-purple-700 text-white font-bold text-xs shadow-md transition-colors"
            >
              Provision Account
            </button>
          </form>
        </Modal>
      )}
    </div>
  );
};
