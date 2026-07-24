// ============================================================
// SafeVision AI — Real-Time Camera Status Service
// ============================================================

import { supabase } from '@/lib/supabase';
import { fastAPIRealtimeClient } from '@/hooks/useFastAPIRealtime';
import { api } from '@/services/dbOperations';
import type { Camera, CameraStatus } from '@/types/database.types';

interface CameraStatusEvent {
  cameraId: string;
  previousStatus: CameraStatus;
  newStatus: CameraStatus;
  timestamp: string;
}

type CameraStatusCallback = (event: CameraStatusEvent) => void;

class CameraStatusService {
  private listeners: CameraStatusCallback[] = [];
  private channel: any = null;
  private pollInterval: ReturnType<typeof setInterval> | null = null;
  private cameraStatusMap: Map<string, CameraStatus> = new Map();

  subscribe(callback: CameraStatusCallback): () => void {
    this.listeners.push(callback);
    if (this.listeners.length === 1) this.start();
    return () => {
      this.listeners = this.listeners.filter(l => l !== callback);
      if (this.listeners.length === 0) this.stop();
    };
  }

  private start() {
    this.channel = fastAPIRealtimeClient.subscribe((payload: any) => {
      if (payload.table === 'cameras' && payload.eventType === 'UPDATE') {
        const cam = payload.new as Camera;
        const prev = this.cameraStatusMap.get(cam.id) || 'offline';
        if (prev !== cam.status) {
          this.emit({ cameraId: cam.id, previousStatus: prev, newStatus: cam.status, timestamp: new Date().toISOString() });
          this.cameraStatusMap.set(cam.id, cam.status);
        }
      }
    });
  }

  private stop() {
    if (this.channel) { this.channel.unsubscribe(); this.channel = null; }
    if (this.pollInterval) { clearInterval(this.pollInterval); this.pollInterval = null; }
  }

  private async initMockMap() {
    const { data } = await api.cameras.get();
    data?.forEach((c: Camera) => this.cameraStatusMap.set(c.id, c.status));
  }

  private async pollCameraStatus() {
    try {
      const { data } = await api.cameras.get();
      data?.forEach((c: Camera) => {
        const prev = this.cameraStatusMap.get(c.id);
        if (prev && prev !== c.status) {
          this.emit({ cameraId: c.id, previousStatus: prev, newStatus: c.status, timestamp: new Date().toISOString() });
        }
        this.cameraStatusMap.set(c.id, c.status);
      });
    } catch {
      // Silent
    }
  }

  private emit(event: CameraStatusEvent) {
    this.listeners.forEach(l => l(event));
  }
}

export const cameraStatusService = new CameraStatusService();
