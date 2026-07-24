'use client';

// ============================================================
// SafeVision AI — Activity History Page
// ============================================================

import React, { useState, useMemo } from 'react';
import AdminDashboardLayout from '@/components/layout/AdminDashboardLayout';
import { api } from '@/services/dbOperations';
import type { ActivityLog } from '@/types/database.types';
import {
  History, Search, Filter, LogIn, UserPlus, Camera as CameraIcon,
  Settings, Bell, Shield, Clock, Globe, User, Loader2
} from 'lucide-react';
import { cn, formatTimestamp } from '@/lib/utils';
import { useRealtimeSubscription } from '@/hooks/useRealtimeSubscription';

const categoryConfig = {
  auth: { bg: 'bg-blue-500/10', text: 'text-blue-400', icon: LogIn, label: 'Auth' },
  detection: { bg: 'bg-cyan-500/10', text: 'text-cyan-400', icon: Shield, label: 'Detection' },
  camera: { bg: 'bg-amber-500/10', text: 'text-amber-400', icon: CameraIcon, label: 'Camera' },
  system: { bg: 'bg-purple-500/10', text: 'text-purple-400', icon: Settings, label: 'System' },
  user: { bg: 'bg-emerald-500/10', text: 'text-emerald-400', icon: UserPlus, label: 'User' },
  alert: { bg: 'bg-red-500/10', text: 'text-red-400', icon: Bell, label: 'Alert' },
};

export default function ActivityPage() {
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('all');

  const [logs, setLogs] = useState<ActivityLog[]>([]);
  const [loading, setLoading] = useState(true);
  const loadedRef = React.useRef(false);

  const loadData = React.useCallback(async () => {
    if (!loadedRef.current) setLoading(true);
    const res = await api.activityLogs.get();
    setLogs((res.data || []).sort((a: any, b: any) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()));
    loadedRef.current = true;
    setLoading(false);
  }, []);

  React.useEffect(() => {
    loadData();
  }, [loadData]);

  useRealtimeSubscription('activity_logs', (event) => {
    if (event.eventType === 'INSERT') {
      setLogs(prev => [event.new as import('@/types/database.types').ActivityLog, ...prev]);
    } else if (event.eventType === 'UPDATE') {
      setLogs(prev => prev.map(n => n.id === event.new.id ? event.new as import('@/types/database.types').ActivityLog : n));
    } else if (event.eventType === 'DELETE') {
      setLogs(prev => prev.filter((n: any) => n.id !== event.old.id));
    }
  });

  const categories = ['all', ...Object.keys(categoryConfig)];

  const filtered = useMemo(() => {
    return logs.filter((log) => {
      const matchSearch = !search ||
        log.user_id.toLowerCase().includes(search.toLowerCase()) ||
        log.action.toLowerCase().includes(search.toLowerCase()) ||
        log.details.toLowerCase().includes(search.toLowerCase());
      const matchCategory = categoryFilter === 'all' || log.target_type === categoryFilter;
      return matchSearch && matchCategory;
    }).sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
  }, [logs, search, categoryFilter]);

  return (
    <AdminDashboardLayout>
      <div className="space-y-6">
        {/* Header */}
        <div>
          <h1 className="text-2xl font-bold text-white flex items-center gap-3">
            <History className="w-6 h-6 text-blue-400" /> Activity History
          </h1>
          <p className="text-sm text-slate-400 mt-1">User activity logs, logins, and system changes</p>
        </div>

        {/* Filters */}
        <div className="glass-card p-4">
          <div className="flex flex-col md:flex-row items-start md:items-center gap-4">
            <div className="relative flex-1 w-full">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
              <input type="text" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search by user, action, or details..." className="sv-input pl-10" />
            </div>
            <div className="flex items-center gap-3">
              <Filter className="w-4 h-4 text-slate-400 shrink-0" />
              <select value={categoryFilter} onChange={(e) => setCategoryFilter(e.target.value)} className="sv-select">
                {categories.map((c) => (
                  <option key={c} value={c}>{c === 'all' ? 'All Categories' : categoryConfig[c as keyof typeof categoryConfig]?.label}</option>
                ))}
              </select>
            </div>
          </div>
        </div>

        {/* Category badges */}
        <div className="flex items-center gap-2 flex-wrap">
          {Object.entries(categoryConfig).map(([key, cfg]) => {
            const count = logs.filter((l) => l.target_type === key).length;
            return (
              <button
                key={key}
                onClick={() => setCategoryFilter(categoryFilter === key ? 'all' : key)}
                className={cn(
                  'flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-medium transition-all',
                  categoryFilter === key ? `${cfg.bg} ${cfg.text} border-current/20` : 'bg-slate-800/30 text-slate-400 border-slate-700/20 hover:border-slate-600/30'
                )}
              >
                <cfg.icon className="w-3 h-3" /> {cfg.label} ({count})
              </button>
            );
          })}
        </div>

        {/* Activity Timeline */}
        {loading ? (
          <div className="flex flex-col items-center justify-center py-20 text-cyan-500">
            <Loader2 className="w-10 h-10 animate-spin mb-4" />
            <p className="text-slate-400 font-medium">Loading activity logs...</p>
          </div>
        ) : (
          <div className="space-y-3">
            {filtered.map((log, i) => {
              const fallbackCfg = { bg: 'bg-slate-500/10', text: 'text-slate-400', icon: History, label: 'Other' };
              const cfg = categoryConfig[log.target_type as keyof typeof categoryConfig] || fallbackCfg;
              const CategoryIcon = cfg.icon;

              return (
                <div
                  key={log.id}
                className="glass-card p-4 flex items-start gap-4 animate-fade-in"
                style={{ animationDelay: `${i * 0.04}s` }}
              >
                {/* Category icon */}
                <div className={cn('w-10 h-10 rounded-xl flex items-center justify-center shrink-0', cfg.bg)}>
                  <CategoryIcon className={cn('w-5 h-5', cfg.text)} />
                </div>

                {/* Content */}
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 mb-1 flex-wrap">
                    <span className="text-sm font-semibold text-white">{log.action}</span>
                    <span className={cn('sv-badge text-[10px]', cfg.bg, cfg.text)}>{log.target_type}</span>
                  </div>
                  <p className="text-sm text-slate-400 mb-2">{log.details}</p>
                  <div className="flex items-center gap-4 flex-wrap">
                    <span className="flex items-center gap-1.5 text-xs text-slate-500">
                      <User className="w-3 h-3" /> {log.user_id}
                    </span>
                    <span className="flex items-center gap-1.5 text-xs text-slate-500">
                      <Clock className="w-3 h-3" /> {formatTimestamp(log.created_at)}
                    </span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
        )}

        {!loading && filtered.length === 0 && (
          <div className="text-center py-16">
            <History className="w-12 h-12 text-slate-600 mx-auto mb-3" />
            <p className="text-slate-400">No activity logs match your filters.</p>
          </div>
        )}
      </div>
    </AdminDashboardLayout>
  );
}
