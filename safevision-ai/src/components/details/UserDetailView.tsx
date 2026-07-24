'use client';

// ============================================================
// SafeVision AI — User Detail View Component
// ============================================================

import React, { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { api } from '@/services/dbOperations';
import { User as UserType, PoliceStation, ActivityLog } from '@/types/database.types';
import StatusBadge from '@/components/shared/StatusBadge';
import UserForm from '@/components/forms/UserForm';
import { useToast } from '@/components/shared/Toast';
import { 
  ArrowLeft, Mail, Shield, User, Calendar, Edit, Trash2, 
  Loader2, Activity, Clock, Ban, CheckCircle, Building
} from 'lucide-react';
import { formatDate, formatTime, cn } from '@/lib/utils';

interface UserDetailViewProps {
  id: string;
  viewContext: 'admin';
}

export default function UserDetailView({ id, viewContext }: UserDetailViewProps) {
  const [user, setUser] = useState<UserType | null>(null);
  const [station, setStation] = useState<PoliceStation | null>(null);
  const [activityLogs, setActivityLogs] = useState<ActivityLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<'overview' | 'activity'>('overview');
  const [showEditModal, setShowEditModal] = useState(false);
  const { addToast } = useToast();
  const router = useRouter();

  const fetchData = useCallback(async () => {
    setLoading(true);
    const res = await api.users.getById(id);
    if (res.error || !res.data) {
      setUser(null);
      setLoading(false);
      return;
    }
    setUser(res.data);

    const promises: Promise<void>[] = [];
    if (res.data.station_id) {
      promises.push(
        api.stations.getById(res.data.station_id).then(r => {
          if (r.data) setStation(r.data);
        })
      );
    }
    promises.push(
      api.activityLogs.get().then(r => {
        if (r.data) setActivityLogs(r.data.sort((a: ActivityLog, b: ActivityLog) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()).slice(0, 20));
      })
    );
    await Promise.all(promises);
    setLoading(false);
  }, [id]);

  useEffect(() => { fetchData(); }, [fetchData]);

  async function handleDelete() {
    if (!user) return;
    if (!confirm('Are you sure you want to permanently delete this user account?')) return;
    await api.users.delete(user.id);
    addToast('User account deleted successfully', 'success');
    router.push('/admin/users');
  }

  async function toggleStatus() {
    if (!user) return;
    const newStatus = user.status === 'active' ? 'suspended' : 'active';
    await api.users.update(user.id, { status: newStatus });
    addToast(`User account ${newStatus}`, 'success');
    fetchData();
  }

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center py-32 text-cyan-500">
        <Loader2 className="w-12 h-12 animate-spin mb-4" />
        <p className="text-slate-400 font-medium">Loading user profile...</p>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="text-center py-32">
        <h2 className="text-2xl font-bold text-white mb-2">User Not Found</h2>
        <p className="text-slate-400">The user account could not be located.</p>
      </div>
    );
  }

  const roleColors: Record<string, string> = {
    admin: 'from-purple-500/20 to-purple-900/30 border-purple-500/30',
    police: 'from-blue-500/20 to-blue-900/30 border-blue-500/30',
    public: 'from-slate-500/20 to-slate-900/30 border-slate-500/30',
  };

  const roleIcons: Record<string, string> = {
    admin: 'text-purple-400',
    police: 'text-blue-400',
    public: 'text-slate-400',
  };

  return (
    <div className="animate-fade-in space-y-8">
      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <Link 
          href="/admin/users" 
          className="inline-flex items-center gap-2 text-sm text-slate-400 hover:text-cyan-400 transition-colors group"
        >
          <ArrowLeft className="w-4 h-4 transform group-hover:-translate-x-1 transition-transform" />
          Back to User Management
        </Link>
        <div className="flex items-center gap-3 w-full sm:w-auto">
          <button onClick={() => setShowEditModal(true)} className="flex-1 sm:flex-none px-4 py-2 rounded-xl bg-[#1a2340] border border-blue-500/30 text-blue-400 hover:bg-blue-500/10 font-medium flex justify-center items-center gap-2 transition-colors text-sm">
            <Edit className="w-4 h-4" /> Edit User
          </button>
          {user.status === 'active' ? (
            <button onClick={toggleStatus} className="px-4 py-2 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-400 hover:bg-amber-500/20 font-medium flex justify-center items-center gap-2 transition-colors text-sm">
              <Ban className="w-4 h-4" /> Suspend
            </button>
          ) : (
            <button onClick={toggleStatus} className="px-4 py-2 rounded-xl bg-green-500/10 border border-green-500/30 text-green-400 hover:bg-green-500/20 font-medium flex justify-center items-center gap-2 transition-colors text-sm">
              <CheckCircle className="w-4 h-4" /> Activate
            </button>
          )}
          <button onClick={handleDelete} className="px-4 py-2 rounded-xl bg-red-500/10 border border-red-500/30 text-red-400 hover:bg-red-500/20 font-medium flex justify-center items-center gap-2 transition-colors text-sm">
            <Trash2 className="w-4 h-4" /> Delete
          </button>
        </div>
      </div>

      {/* Profile Header */}
      <div className={cn("bg-gradient-to-br border rounded-3xl p-6 lg:p-8 shadow-2xl backdrop-blur-md", roleColors[user.role] || roleColors.public)}>
        <div className="flex flex-col md:flex-row gap-6 items-start md:items-center">
          <div className="w-20 h-20 bg-black/30 rounded-2xl border border-white/10 flex items-center justify-center shrink-0">
            <User className={cn("w-10 h-10", roleIcons[user.role] || 'text-slate-400')} />
          </div>
          <div className="flex-1">
            <h1 className="text-3xl font-extrabold text-white tracking-tight mb-1">{user.name}</h1>
            <div className="flex flex-wrap items-center gap-3 text-sm text-slate-300">
              <span className="flex items-center gap-1.5"><Mail className="w-4 h-4 text-cyan-400" /> {user.email}</span>
              <span className="text-slate-600">•</span>
              <StatusBadge status={user.status} />
            </div>
          </div>
          <div className="px-4 py-2 bg-black/30 rounded-xl border border-white/10">
            <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-500 mb-0.5">Role</div>
            <div className={cn("text-lg font-bold capitalize", roleIcons[user.role] || 'text-slate-400')}>{user.role}</div>
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex gap-1 bg-[#111827]/80 p-1 rounded-xl border border-white/5 w-fit">
        {(['overview', 'activity'] as const).map(tab => (
          <button
            key={tab}
            onClick={() => setActiveTab(tab)}
            className={cn(
              "px-5 py-2 rounded-lg text-sm font-medium transition-all capitalize",
              activeTab === tab 
                ? "bg-cyan-500/10 text-cyan-400 border border-cyan-500/30 shadow-[0_0_10px_rgba(34,211,238,0.1)]" 
                : "text-slate-400 hover:text-white hover:bg-white/5 border border-transparent"
            )}
          >
            {tab}
          </button>
        ))}
      </div>

      {/* Tab Content */}
      {activeTab === 'overview' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          <div className="lg:col-span-2 space-y-6">
            <div className="bg-[#1a2340]/40 border border-white/5 rounded-2xl p-6 backdrop-blur-md">
              <h3 className="text-lg font-semibold text-white mb-6 flex items-center gap-2 pb-4 border-b border-white/10">
                <Shield className="w-5 h-5 text-emerald-400" /> Account Details
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                <div className="bg-black/20 p-4 rounded-xl border border-white/5">
                  <div className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-1">Account ID</div>
                  <div className="text-white font-mono text-sm">{user.id}</div>
                </div>
                <div className="bg-black/20 p-4 rounded-xl border border-white/5">
                  <div className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-1">Created</div>
                  <div className="text-white font-medium text-sm flex items-center gap-1.5">
                    <Calendar className="w-4 h-4 text-blue-400" /> {formatDate(user.created_at)}
                  </div>
                </div>
                <div className="bg-black/20 p-4 rounded-xl border border-white/5">
                  <div className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-1">Access Level</div>
                  <div className="text-white font-medium text-sm capitalize">{user.role} Permissions</div>
                </div>
                <div className="bg-black/20 p-4 rounded-xl border border-white/5">
                  <div className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-1">Station Assignment</div>
                  <div className="text-white font-medium text-sm">{user.station_id || 'Unassigned'}</div>
                </div>
              </div>
            </div>
          </div>

          <div className="space-y-6">
            {station && (
              <div className="bg-[#111827]/80 border border-white/10 rounded-2xl p-6">
                <h3 className="text-sm font-semibold uppercase tracking-wider text-slate-500 flex items-center gap-2 mb-4 pb-3 border-b border-white/5">
                  <Building className="w-4 h-4 text-blue-400" /> Assigned Station
                </h3>
                <div className="text-white font-bold mb-1">{station.station_name}</div>
                <div className="text-xs text-slate-400 mb-3">{station.district}, {station.state}</div>
                <Link href={`/admin/stations/${station.id}`} className="text-cyan-400 hover:text-cyan-300 text-xs font-semibold">
                  View Station &rarr;
                </Link>
              </div>
            )}
            <div className="bg-[#111827]/80 border border-white/10 rounded-2xl p-6">
              <h3 className="text-sm font-semibold uppercase tracking-wider text-slate-500 flex items-center gap-2 mb-4 pb-3 border-b border-white/5">
                <Activity className="w-4 h-4 text-amber-400" /> Quick Activity
              </h3>
              <div className="text-3xl font-bold text-white mb-1">{activityLogs.length}</div>
              <div className="text-xs text-slate-500 uppercase tracking-wider">Recent Actions Logged</div>
            </div>
          </div>
        </div>
      )}

      {activeTab === 'activity' && (
        <div className="bg-[#1a2340]/40 border border-white/5 rounded-2xl p-6 backdrop-blur-md">
          <h3 className="text-lg font-semibold text-white mb-6 flex items-center gap-2 pb-4 border-b border-white/10">
            <Activity className="w-5 h-5 text-amber-400" /> Activity Log
          </h3>
          {activityLogs.length > 0 ? (
            <div className="space-y-4">
              {activityLogs.map(log => (
                <div key={log.id} className="flex items-start gap-4 bg-black/20 p-4 rounded-xl border border-white/5">
                  <div className="w-8 h-8 bg-cyan-500/10 rounded-lg flex items-center justify-center shrink-0 mt-0.5">
                    <Clock className="w-4 h-4 text-cyan-400" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-4 mb-1">
                      <span className="text-sm font-medium text-white">{log.action}</span>
                      <span className="text-xs text-slate-500 whitespace-nowrap">{formatDate(log.created_at)} {formatTime(log.created_at)}</span>
                    </div>
                    <p className="text-xs text-slate-400">{log.details}</p>
                    <div className="flex gap-2 mt-2">
                      <span className="text-[10px] px-2 py-0.5 rounded bg-slate-800 text-slate-400 font-mono">{log.target_type}:{log.target_id}</span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="text-center py-10">
              <Activity className="w-10 h-10 text-slate-600 mx-auto mb-3" />
              <h4 className="text-white font-bold mb-1">No Activity Recorded</h4>
              <p className="text-slate-400 text-sm">This user has no logged actions yet.</p>
            </div>
          )}
        </div>
      )}

      {/* Edit Modal */}
      <UserForm
        isOpen={showEditModal}
        onClose={() => setShowEditModal(false)}
        onSuccess={fetchData}
        editData={user}
      />
    </div>
  );
}
