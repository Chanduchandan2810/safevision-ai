// ============================================================
// SafeVision AI — Real-Time Notification Service
// ============================================================
//
// Provides real-time notification subscriptions using Supabase
// with a mock polling fallback for development.

import { supabase } from '@/lib/supabase';
import { api } from '@/services/dbOperations';
import type { Notification } from '@/types/database.types';

export type NotificationEvent =
  | 'alert_detected'
  | 'person_matched'
  | 'station_approved'
  | 'report_verified'
  | 'emergency_activated'
  | 'camera_offline'
  | 'camera_online'
  | 'person_created'
  | 'alert_resolved';

export interface RealtimeNotification {
  id: string;
  event: NotificationEvent;
  title: string;
  message: string;
  isRead: boolean;
  createdAt: string;
  metadata?: Record<string, any>;
}

type NotificationCallback = (notification: RealtimeNotification) => void;
type UnreadCountCallback = (count: number) => void;

class NotificationService {
  private listeners: NotificationCallback[] = [];
  private unreadListeners: UnreadCountCallback[] = [];
  private unreadCount = 0;
  private pollInterval: ReturnType<typeof setInterval> | null = null;
  private realtimeChannel: any = null;

  /**
   * Subscribe to live notification events.
   * Falls back to polling mock API every 10s when Supabase is unavailable.
   */
  subscribe(callback: NotificationCallback): () => void {
    this.listeners.push(callback);

    // Start subscription if first listener
    if (this.listeners.length === 1) {
      this.startSubscription();
    }

    return () => {
      this.listeners = this.listeners.filter(l => l !== callback);
      if (this.listeners.length === 0) this.stopSubscription();
    };
  }

  onUnreadCountChange(callback: UnreadCountCallback): () => void {
    this.unreadListeners.push(callback);
    callback(this.unreadCount); // Emit current count immediately
    return () => {
      this.unreadListeners = this.unreadListeners.filter(l => l !== callback);
    };
  }

  async markAsRead(id: string): Promise<void> {
    await api.notifications.update(id, { is_read: true });
    this.unreadCount = Math.max(0, this.unreadCount - 1);
    this.emitUnreadCount();
  }

  async markAllAsRead(): Promise<void> {
    const { data } = await api.notifications.get();
    if (data) {
      for (const n of data.filter((n: any) => !n.is_read)) {
        await api.notifications.update(n.id, { is_read: true });
      }
    }
    this.unreadCount = 0;
    this.emitUnreadCount();
  }

  async getUnreadCount(): Promise<number> {
    const { data } = await api.notifications.get();
    this.unreadCount = data?.filter((n: any) => !n.is_read).length || 0;
    this.emitUnreadCount();
    return this.unreadCount;
  }

  private startSubscription() {
    if (supabase) {
      // Real Supabase realtime subscription
      this.realtimeChannel = supabase
        .channel('notifications')
        .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'notifications' }, (payload: any) => {
          const n = payload.new as Notification;
          this.emit({
            id: n.id,
            event: (n.type as NotificationEvent) || 'alert_detected',
            title: n.title,
            message: n.message,
            isRead: n.is_read,
            createdAt: n.created_at,
          });
          this.unreadCount++;
          this.emitUnreadCount();
        })
        .subscribe();
    } else {
      // Mock fallback — poll every 10s
      this.pollInterval = setInterval(() => this.pollMockNotifications(), 10000);
      this.pollMockNotifications();
    }
  }

  private stopSubscription() {
    if (this.realtimeChannel) {
      this.realtimeChannel.unsubscribe();
      this.realtimeChannel = null;
    }
    if (this.pollInterval) {
      clearInterval(this.pollInterval);
      this.pollInterval = null;
    }
  }

  private async pollMockNotifications() {
    try {
      const { data } = await api.notifications.get();
      this.unreadCount = data?.filter((n: any) => !n.is_read).length || 0;
      this.emitUnreadCount();
    } catch {
      // Silent fail on poll
    }
  }

  private emit(notification: RealtimeNotification) {
    this.listeners.forEach(l => l(notification));
  }

  private emitUnreadCount() {
    this.unreadListeners.forEach(l => l(this.unreadCount));
  }
}

export const notificationService = new NotificationService();
