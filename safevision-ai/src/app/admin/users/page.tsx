'use client';

// ============================================================
// SafeVision AI — User Management Page
// ============================================================

import React, { useState, useEffect, useCallback } from 'react';
import AdminDashboardLayout from '@/components/layout/AdminDashboardLayout';
import { api } from '@/services/dbOperations';
import { User as UserType } from '@/types/database.types';
import UserForm from '@/components/forms/UserForm';
import { useToast } from '@/components/shared/Toast';
import {
  Users, Plus, X, User, Shield, Eye, Mail,
  Clock, Edit2, Trash2, Ban, CheckCircle, Search, Loader2
} from 'lucide-react';
import { cn, formatTimestamp, formatDate } from '@/lib/utils';
import { useRealtimeSubscription } from '@/hooks/useRealtimeSubscription';

const roleConfig: Record<string, any> = {
  admin: { bg: 'bg-purple-500/10', text: 'text-purple-400', border: 'border-purple-500/20', icon: Shield, label: 'Admin' },
  police: { bg: 'bg-cyan-500/10', text: 'text-cyan-400', border: 'border-cyan-500/20', icon: Shield, label: 'Police' },
  public: { bg: 'bg-slate-500/10', text: 'text-slate-400', border: 'border-slate-500/20', icon: Eye, label: 'Public' },
};

const statusConfig: Record<string, any> = {
  active: { bg: 'bg-emerald-500/10', text: 'text-emerald-400', dot: 'bg-emerald-500' },
  inactive: { bg: 'bg-slate-500/10', text: 'text-slate-400', dot: 'bg-slate-500' },
  suspended: { bg: 'bg-red-500/10', text: 'text-red-400', dot: 'bg-red-500' },
};

export default function UsersPage() {
  const [users, setUsers] = useState<UserType[]>([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [search, setSearch] = useState('');
  const [editUser, setEditUser] = useState<UserType | null>(null);
  const { addToast } = useToast();

  const fetchUsers = useCallback(async () => {
    setLoading(true);
    const res = await api.users.get();
    if (res.data) setUsers(res.data);
    setLoading(false);
  }, []);

  useEffect(() => { fetchUsers(); }, [fetchUsers]);
  useRealtimeSubscription('users', () => { fetchUsers(); });

  const filtered = users.filter((u) =>
    u.name.toLowerCase().includes(search.toLowerCase()) || u.email.toLowerCase().includes(search.toLowerCase())
  );

  const handleDelete = async (id: string) => {
    if (!confirm('Are you sure you want to permanently delete this user account?')) return;
    await api.users.delete(id);
    addToast('User deleted successfully', 'success');
    fetchUsers();
  };

  const handleToggleStatus = async (user: UserType) => {
    const newStatus = user.status === 'active' ? 'suspended' : 'active';
    await api.users.update(user.id, { status: newStatus });
    addToast(`User ${newStatus === 'active' ? 'activated' : 'suspended'} successfully`, 'success');
    fetchUsers();
  };

  return (
    <AdminDashboardLayout>
      <div className="space-y-6">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-white flex items-center gap-3">
              <Users className="w-6 h-6 text-purple-400" /> User Management
            </h1>
            <p className="text-sm text-slate-400 mt-1">{users.length} users • {users.filter((u) => u.status === 'active').length} active</p>
          </div>
          <button onClick={() => { setEditUser(null); setShowModal(true); }} className="sv-btn-primary">
            <Plus className="w-4 h-4" /> Add User
          </button>
        </div>

        {/* Search */}
        <div className="relative max-w-md">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
          <input type="text" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search users..." className="sv-input pl-10" />
        </div>

        {/* Role summary */}
        <div className="flex items-center gap-4">
          {(['admin', 'police', 'public'] as const).map((role) => {
            const cfg = roleConfig[role];
            const count = users.filter((u) => u.role === role).length;
            return (
              <div key={role} className={cn('flex items-center gap-2 px-3 py-1.5 rounded-lg border', cfg.bg, cfg.border)}>
                <cfg.icon className={cn('w-3.5 h-3.5', cfg.text)} />
                <span className={cn('text-sm font-medium', cfg.text)}>{count} {cfg.label}{count !== 1 ? 's' : ''}</span>
              </div>
            );
          })}
        </div>

        {/* Users Table */}
        <div className="glass-card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="sv-table">
              <thead><tr><th>User</th><th>Role</th><th>Status</th><th>Last Login</th><th>Created</th><th>Actions</th></tr></thead>
              <tbody>
                {filtered.map((user, i) => {
                  const rc = roleConfig[user.role];
                  const sc = statusConfig[user.status];
                  return (
                    <tr key={user.id} className="animate-fade-in" style={{ animationDelay: `${i * 0.03}s` }}>
                      <td>
                        <div className="flex items-center gap-3">
                          <div className="w-9 h-9 rounded-lg bg-gradient-to-br from-cyan-500/20 to-purple-500/20 border border-cyan-500/10 flex items-center justify-center">
                            <User className="w-4 h-4 text-cyan-400" />
                          </div>
                          <div>
                            <p className="text-sm font-medium text-white">{user.name}</p>
                            <p className="text-xs text-slate-500 flex items-center gap-1"><Mail className="w-3 h-3" />{user.email}</p>
                          </div>
                        </div>
                      </td>
                      <td>
                        <span className={cn('sv-badge border', rc.bg, rc.text, rc.border)}>
                          <rc.icon className="w-3 h-3" /> {user.role}
                        </span>
                      </td>
                      <td>
                        <span className={cn('sv-badge', sc.bg, sc.text)}>
                          <span className={cn('w-1.5 h-1.5 rounded-full', sc.dot)} /> {user.status}
                        </span>
                      </td>
                      <td className="text-xs whitespace-nowrap">
                        <span className="text-slate-600">Never</span>
                      </td>
                      <td className="text-xs whitespace-nowrap">{formatDate(user.created_at)}</td>
                      <td>
                        <div className="flex items-center gap-1">
                          <button onClick={() => { setEditUser(user); setShowModal(true); }} className="p-1.5 rounded-lg hover:bg-cyan-500/10 text-slate-500 hover:text-cyan-400 transition-all" title="Edit"><Edit2 className="w-4 h-4" /></button>
                          <button onClick={() => handleToggleStatus(user)} className="p-1.5 rounded-lg hover:bg-amber-500/10 text-slate-500 hover:text-amber-400 transition-all" title={user.status === 'active' ? 'Suspend' : 'Activate'}>
                            {user.status === 'active' ? <Ban className="w-4 h-4" /> : <CheckCircle className="w-4 h-4" />}
                          </button>
                          <button onClick={() => handleDelete(user.id)} className="p-1.5 rounded-lg hover:bg-red-500/10 text-slate-500 hover:text-red-400 transition-all" title="Delete"><Trash2 className="w-4 h-4" /></button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Add/Edit Modal */}
      <UserForm
        isOpen={showModal}
        onClose={() => { setShowModal(false); setEditUser(null); }}
        onSuccess={fetchUsers}
        editData={editUser || undefined}
      />
    </AdminDashboardLayout>
  );
}
