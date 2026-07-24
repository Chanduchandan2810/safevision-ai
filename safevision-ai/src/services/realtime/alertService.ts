// ============================================================
// SafeVision AI — Real-Time Alert Service
// ============================================================

import { supabase } from '@/lib/supabase';
import { api } from '@/services/dbOperations';
import type { Alert } from '@/types/database.types';

type AlertCallback = (alert: Alert) => void;

class AlertRealtimeService {
  private listeners: AlertCallback[] = [];
  private channel: any = null;
  private pollInterval: ReturnType<typeof setInterval> | null = null;
  private lastAlertTime: string | null = null;

  subscribe(callback: AlertCallback): () => void {
    this.listeners.push(callback);
    if (this.listeners.length === 1) this.start();
    return () => {
      this.listeners = this.listeners.filter(l => l !== callback);
      if (this.listeners.length === 0) this.stop();
    };
  }

  private start() {
    if (supabase) {
      this.channel = supabase
        .channel('alerts-realtime')
        .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'alerts' }, (payload: any) => {
          this.emit(payload.new as Alert);
        })
        .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'alerts' }, (payload: any) => {
          this.emit(payload.new as Alert);
        })
        .subscribe();
    } else {
      // Mock fallback — check for new alerts every 8s
      this.pollInterval = setInterval(() => this.pollNewAlerts(), 8000);
    }
  }

  private stop() {
    if (this.channel) { this.channel.unsubscribe(); this.channel = null; }
    if (this.pollInterval) { clearInterval(this.pollInterval); this.pollInterval = null; }
  }

  private async pollNewAlerts() {
    try {
      const { data } = await api.alerts.get();
      if (data && data.length > 0) {
        const sorted = (data as Alert[]).sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
        const latest = sorted[0];
        if (this.lastAlertTime && latest.created_at > this.lastAlertTime) {
          this.emit(latest);
        }
        this.lastAlertTime = latest.created_at;
      }
    } catch {
      // Silent fail
    }
  }

  private emit(alert: Alert) {
    this.listeners.forEach(l => l(alert));
  }
}

export const alertRealtimeService = new AlertRealtimeService();
