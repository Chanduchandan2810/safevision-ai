'use client';

// ============================================================
// SafeVision AI — Navbar Component
// ============================================================

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { useAuth } from '@/context/AuthContext';
import { Search, Bell, User, Wifi, Clock } from 'lucide-react';
import { useRealtimeSubscription } from '@/hooks/useRealtimeSubscription';
import { api } from '@/services/dbOperations';

export default function Navbar() {
  const { user } = useAuth();
  const [currentTime, setCurrentTime] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [notificationCount, setNotificationCount] = useState(0);

  useEffect(() => {
    if (!user) return;
    // Initial fetch of unread notifications
    api.notifications.get().then(({ data }) => {
      if (data) {
        const unread = data.filter((n: any) => !n.is_read && (n.target_role === 'all' || n.target_role === user.role)).length;
        setNotificationCount(unread);
      }
    });
  }, [user]);

  // Listen to realtime notifications
  useRealtimeSubscription('notifications', (event) => {
    const n = event.new as import('@/types/database.types').Notification;
    
    // If police, only process notifications for their station
    if (user?.role === 'police' && n.station_id !== user.policeStationId) {
      return;
    }

    if (event.eventType === 'INSERT') {
      if (!n.is_read && (n.target_role === 'all' || n.target_role === user?.role)) {
        setNotificationCount(prev => prev + 1);
      }
    } else if (event.eventType === 'UPDATE') {
      if (n.is_read && (n.target_role === 'all' || n.target_role === user?.role)) {
        setNotificationCount(prev => Math.max(0, prev - 1));
      }
    }
  }, { filter: user?.role === 'police' && user.policeStationId ? `station_id=eq.${user.policeStationId}` : undefined });

  useEffect(() => {
    const updateTime = () => {
      const now = new Date();
      setCurrentTime(now.toLocaleString('en-US', {
        weekday: 'short',
        month: 'short',
        day: 'numeric',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
        hour12: true,
      }));
    };
    updateTime();
    const interval = setInterval(updateTime, 1000);
    return () => clearInterval(interval);
  }, []);

  return (
    <header className="h-16 bg-[#0c1222]/80 backdrop-blur-xl border-b border-slate-700/30 flex items-center justify-between px-6 sticky top-0 z-30">
      {/* Search */}
      <div className="relative max-w-md w-full">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
        <input
          type="text"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder="Search persons, cameras, alerts..."
          className="w-full bg-slate-800/50 border border-slate-700/30 rounded-lg pl-10 pr-4 py-2 text-sm text-slate-300 placeholder:text-slate-600 focus:outline-none focus:border-cyan-500/30 focus:ring-1 focus:ring-cyan-500/10 transition-all"
          id="global-search"
        />
        <div className="absolute right-3 top-1/2 -translate-y-1/2 hidden sm:flex items-center gap-1 text-slate-600">
          <kbd className="text-[10px] bg-slate-800 border border-slate-700/50 rounded px-1.5 py-0.5 font-mono">⌘K</kbd>
        </div>
      </div>

      {/* Right section */}
      <div className="flex items-center gap-4 ml-4">
        {/* System Status */}
        <div className="hidden md:flex items-center gap-2 px-3 py-1.5 rounded-lg bg-emerald-500/5 border border-emerald-500/10">
          <Wifi className="w-3.5 h-3.5 text-emerald-400" />
          <span className="text-xs font-medium text-emerald-400">System Online</span>
        </div>

        {/* Time */}
        <div className="hidden lg:flex items-center gap-2 text-slate-400">
          <Clock className="w-3.5 h-3.5" />
          <span className="text-xs font-mono whitespace-nowrap">{currentTime}</span>
        </div>

        {/* Notifications */}
        <Link href={user?.role === 'admin' ? '/admin/notifications' : '/police/notifications'} className="relative p-2 rounded-lg hover:bg-slate-800/50 text-slate-400 hover:text-white transition-all" id="notification-bell">
          <Bell className="w-5 h-5" />
          {notificationCount > 0 && (
            <span className="absolute -top-0.5 -right-0.5 w-4.5 h-4.5 bg-red-500 text-white text-[10px] font-bold rounded-full flex items-center justify-center min-w-[18px] h-[18px] shadow-[0_0_8px_rgba(239,68,68,0.5)]">
              {notificationCount}
            </span>
          )}
        </Link>

        {/* User Profile */}
        <div className="flex items-center gap-3 pl-3 border-l border-slate-700/30">
          <div className="hidden sm:block text-right">
            <p className="text-sm font-medium text-slate-200 leading-tight">{user?.displayName || 'Operator'}</p>
            <p className="text-xs text-slate-500">{user?.email || 'admin@safevision.ai'}</p>
          </div>
          <div className="w-9 h-9 rounded-lg bg-gradient-to-br from-cyan-500/20 to-purple-500/20 border border-cyan-500/20 flex items-center justify-center">
            <User className="w-4 h-4 text-cyan-400" />
          </div>
        </div>
      </div>
    </header>
  );
}
