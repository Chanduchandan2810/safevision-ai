'use client';

import { useEffect, useRef } from 'react';
import { auth } from '@/lib/firebase';
import type { RealtimeEvent, RealtimeCallback } from './useRealtimeSubscription';

const WS_URL = process.env.NEXT_PUBLIC_PIPELINE_URL 
  ? process.env.NEXT_PUBLIC_PIPELINE_URL.replace('http', 'ws') 
  : 'ws://127.0.0.1:8000';

class FastAPIWebSocketClient {
  private ws: WebSocket | null = null;
  private listeners: Set<(event: any) => void> = new Set();
  private isConnecting = false;
  private reconnectTimer: any = null;

  async connect() {
    if (this.ws?.readyState === WebSocket.OPEN || this.isConnecting) return;
    this.isConnecting = true;

    try {
      const token = auth && auth.currentUser ? await auth.currentUser.getIdToken() : null;
      if (!token) {
        console.warn('FastAPI WS: No auth token available');
        this.isConnecting = false;
        return;
      }

      this.ws = new WebSocket(`${WS_URL}/api/v1/realtime`);
      
      this.ws.onopen = () => {
        this.isConnecting = false;
        // Authenticate immediately
        this.ws?.send(JSON.stringify({ type: 'auth', token }));
      };

      this.ws.onmessage = (event) => {
        try {
          const data = JSON.parse(event.data);
          if (data.type === 'auth_success') {
            console.log('FastAPI WS Authenticated');
          } else if (data.type === 'postgres_changes') {
            this.listeners.forEach(l => l(data.payload));
          }
        } catch (e) {
          console.error('FastAPI WS error parsing message:', e);
        }
      };

      this.ws.onclose = () => {
        this.isConnecting = false;
        this.ws = null;
        this.scheduleReconnect();
      };

      this.ws.onerror = () => {
        this.ws?.close();
      };
    } catch (e) {
      this.isConnecting = false;
      this.scheduleReconnect();
    }
  }

  private scheduleReconnect() {
    if (this.reconnectTimer) return;
    this.reconnectTimer = setTimeout(() => {
      this.reconnectTimer = null;
      if (this.listeners.size > 0) this.connect();
    }, 5000);
  }

  subscribe(callback: (event: any) => void) {
    this.listeners.add(callback);
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) {
      this.connect();
    }
    return () => {
      this.listeners.delete(callback);
      if (this.listeners.size === 0 && this.ws) {
        this.ws.close();
      }
    };
  }
}

export const fastAPIRealtimeClient = new FastAPIWebSocketClient();

export function useFastAPIRealtime<T = any>(
  table: string,
  callback: RealtimeCallback<T>,
  options?: {
    event?: 'INSERT' | 'UPDATE' | 'DELETE' | '*';
    enabled?: boolean;
  }
) {
  const callbackRef = useRef(callback);
  callbackRef.current = callback;

  useEffect(() => {
    if (options?.enabled === false) return;

    const unsubscribe = fastAPIRealtimeClient.subscribe((payload: any) => {
      // Filter by table
      if (payload.table !== table) return;
      
      // Filter by event type
      const evtType = options?.event || '*';
      if (evtType !== '*' && payload.eventType !== evtType) return;

      callbackRef.current(payload as RealtimeEvent<T>);
    });

    return () => {
      unsubscribe();
    };
  }, [table, options?.event, options?.enabled]);
}
