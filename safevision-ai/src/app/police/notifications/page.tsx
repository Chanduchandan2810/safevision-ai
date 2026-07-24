'use client';

// ============================================================
// SafeVision AI — Notification Center Page
// ============================================================

import React, { useState, useMemo } from 'react';
import PoliceDashboardLayout from '@/components/layout/PoliceDashboardLayout';
import { api } from '@/services/dbOperations';
import type { Notification } from '@/types/database.types';
import {
  BellRing, Check, CheckCheck, Filter, AlertCircle,
  AlertTriangle, Info, CheckCircle, Inbox, Loader2
} from 'lucide-react';
import { cn, formatTimestamp } from '@/lib/utils';
import { useRealtimeSubscription } from '@/hooks/useRealtimeSubscription';
import { useAuth } from '@/context/AuthContext';

const typeConfig = {
  alert: { bg: 'bg-red-500/10', text: 'text-red-400', border: 'border-red-500/20', icon: AlertCircle, label: 'Alert' },
  system: { bg: 'bg-amber-500/10', text: 'text-amber-400', border: 'border-amber-500/20', icon: AlertTriangle, label: 'System' },
  message: { bg: 'bg-blue-500/10', text: 'text-blue-400', border: 'border-blue-500/20', icon: Info, label: 'Message' },
};

export default function NotificationsPage() {
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [loading, setLoading] = useState(true);
  const [typeFilter, setTypeFilter] = useState<string>('all');
  const loadedRef = React.useRef(false);

  const { user } = useAuth();
  
  const loadData = React.useCallback(async () => {
    if (!loadedRef.current) setLoading(true);
    const options = { eq: { station_id: user?.policeStationId } };
    const res = await api.notifications.get(options);
    let data = res.data || [];
    // Only show police/all notifications for police user
    data = data.filter((n: any) => n.target_role === 'police' || n.target_role === 'all');
    data.sort((a: any, b: any) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
    setNotifications(data);
    loadedRef.current = true;
    setLoading(false);
  }, [user?.policeStationId]);

  React.useEffect(() => {
    loadData();
  }, [loadData]);

  // Read realtime updates
  useRealtimeSubscription('notifications', (event) => {
    if (event.eventType === 'INSERT') {
      const n = event.new as import('@/types/database.types').Notification;
      if (n.target_role === 'police' || n.target_role === 'all') {
        setNotifications(prev => [n, ...prev]);
      }
    } else if (event.eventType === 'UPDATE') {
      setNotifications(prev => prev.map(n => n.id === event.new.id ? event.new : n));
    } else if (event.eventType === 'DELETE') {
      setNotifications(prev => prev.filter((n: any) => n.id !== event.old.id));
    }
  }, { filter: user?.policeStationId ? `station_id=eq.${user.policeStationId}` : undefined });

  const filtered = useMemo(() => {
    return notifications.filter((n) => {
      return typeFilter === 'all' || n.type === typeFilter;
    });
  }, [notifications, typeFilter]);

  const unreadCount = notifications.filter((n) => !n.is_read).length;

  const markAsRead = async (id: string) => {
    setNotifications((prev) => prev.map((n) => n.id === id ? { ...n, is_read: true } : n));
    await api.notifications.update(id, { is_read: true });
  };

  const markAllRead = async () => {
    const unread = notifications.filter((n: any) => !n.is_read);
    setNotifications((prev) => prev.map((n) => ({ ...n, is_read: true })));
    await Promise.all(unread.map(n => api.notifications.update(n.id, { is_read: true })));
  };

  return (
    <PoliceDashboardLayout>
      <div className="space-y-6 max-w-4xl">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-white flex items-center gap-3">
              <BellRing className="w-6 h-6 text-amber-400" /> Notification Center
            </h1>
            <p className="text-sm text-slate-400 mt-1">
              {unreadCount > 0 ? <span className="text-amber-400 font-semibold">{unreadCount} unread</span> : 'All caught up'} • {notifications.length} total
            </p>
          </div>
          {unreadCount > 0 && (
            <button onClick={markAllRead} className="sv-btn-secondary">
              <CheckCheck className="w-4 h-4" /> Mark All Read
            </button>
          )}
        </div>

        {/* Filters */}
        <div className="flex items-center gap-3 flex-wrap">
          <Filter className="w-4 h-4 text-slate-400" />
          <select value={typeFilter} onChange={(e) => setTypeFilter(e.target.value)} className="sv-select">
            <option value="all">All Types</option>
            <option value="alert">Alerts</option>
            <option value="system">System</option>
            <option value="message">Messages</option>
          </select>
        </div>

        {/* Categories summary */}
        <div className="flex items-center gap-4">
          {(['alert', 'system', 'message'] as const).map((t) => {
            const count = notifications.filter((n) => n.type === t).length;
            const style = typeConfig[t];
            return (
              <div key={t} className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-slate-800/30 border border-slate-700/20">
                <style.icon className={cn("w-3.5 h-3.5", style.text)} />
                <span className="text-sm text-slate-400"><span className="text-white font-semibold">{count}</span> {style.label}</span>
              </div>
            );
          })}
        </div>

        {/* Notifications List */}
        {loading ? (
          <div className="flex flex-col items-center justify-center py-20 text-cyan-500">
            <Loader2 className="w-10 h-10 animate-spin mb-4" />
            <p className="text-slate-400 font-medium">Loading notifications...</p>
          </div>
        ) : (
          <div className="space-y-2">
            {filtered.map((notif, i) => {
              const style = typeConfig[notif.type] || typeConfig.system;
              const SevIcon = style.icon;

              return (
                <div
                  key={notif.id}
                  className={cn(
                    'glass-card p-4 flex items-start gap-4 animate-fade-in',
                    !notif.is_read && 'border-l-2 border-l-cyan-500/50',
                    notif.is_read && 'opacity-70'
                  )}
                  style={{ animationDelay: `${i * 0.04}s` }}
                >
                  {/* Icon */}
                  <div className={cn('w-10 h-10 rounded-xl flex items-center justify-center shrink-0', style.bg)}>
                    <SevIcon className={cn('w-5 h-5', style.text)} />
                  </div>

                  {/* Content */}
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-1">
                      <h3 className={cn('text-sm font-semibold', notif.is_read ? 'text-slate-300' : 'text-white')}>{notif.title}</h3>
                      {!notif.is_read && <span className="w-2 h-2 rounded-full bg-cyan-400 shrink-0" />}
                    </div>
                    <p className="text-sm text-slate-400 mb-2">{notif.message}</p>
                    <div className="flex items-center gap-3">
                      <span className="text-xs text-slate-500">{formatTimestamp(notif.created_at)}</span>
                    </div>
                  </div>

                  {/* Action */}
                  {!notif.is_read && (
                    <button onClick={() => markAsRead(notif.id)} className="p-1.5 rounded-lg hover:bg-cyan-500/10 text-slate-500 hover:text-cyan-400 transition-all shrink-0" title="Mark as read">
                      <Check className="w-4 h-4" />
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        )}

        {!loading && filtered.length === 0 && (
          <div className="text-center py-16">
            <Inbox className="w-12 h-12 text-slate-600 mx-auto mb-3" />
            <p className="text-slate-400">No notifications match your filters.</p>
          </div>
        )}
      </div>
    </PoliceDashboardLayout>
  );
}
