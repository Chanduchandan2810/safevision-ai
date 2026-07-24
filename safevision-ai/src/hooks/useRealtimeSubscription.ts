// ============================================================
// SafeVision AI — Supabase Realtime Subscription Hook
// ============================================================
// Reusable hook for subscribing to Supabase Realtime changes.
// Falls back gracefully when realtime is disabled.

'use client';

import { useEffect, useRef } from 'react';
import { supabase, isRealtimeEnabled } from '@/lib/supabase';

export type RealtimeEventType = 'INSERT' | 'UPDATE' | 'DELETE';

export interface RealtimeEvent<T = any> {
  eventType: RealtimeEventType;
  new: T;
  old: T;
  table: string;
}

export type RealtimeCallback<T = any> = (event: RealtimeEvent<T>) => void;

/**
 * Subscribe to Supabase Realtime changes on a specific table.
 * Automatically cleans up on unmount.
 * No-ops gracefully if realtime is disabled or supabase is null.
 * Debounces rapid events to prevent excessive re-renders (per hook instance).
 */
export function useRealtimeSubscription<T = any>(
  table: string,
  callback: RealtimeCallback<T>,
  options?: {
    event?: RealtimeEventType | '*';
    filter?: string;
    enabled?: boolean;
    debounceMs?: number;
  }
) {
  const channelRef = useRef<any>(null);
  const callbackRef = useRef(callback);
  callbackRef.current = callback;
  const timerRef = useRef<NodeJS.Timeout | null>(null);

  const debounceMs = options?.debounceMs ?? 300;

  useEffect(() => {
    const shouldSubscribe = (options?.enabled !== false) && isRealtimeEnabled && supabase;
    if (!shouldSubscribe) return;

    const channelName = `rt_${table}_${Math.random().toString(36).slice(2, 6)}`;
    const event = options?.event || '*';

    const channelConfig: any = { event, schema: 'public', table };
    if (options?.filter) channelConfig.filter = options.filter;

    const channel = supabase!
      .channel(channelName)
      .on('postgres_changes', channelConfig, (payload: any) => {
        const evt: RealtimeEvent<T> = {
          eventType: payload.eventType as RealtimeEventType,
          new: payload.new as T,
          old: payload.old as T,
          table,
        };
        
        if (debounceMs > 0) {
          if (timerRef.current) clearTimeout(timerRef.current);
          timerRef.current = setTimeout(() => {
            timerRef.current = null;
            callbackRef.current(evt);
          }, debounceMs);
        } else {
          callbackRef.current(evt);
        }
      })
      .subscribe();

    channelRef.current = channel;

    return () => {
      if (timerRef.current) {
        clearTimeout(timerRef.current);
        timerRef.current = null;
      }
      if (channelRef.current) {
        supabase!.removeChannel(channelRef.current);
        channelRef.current = null;
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [table, options?.event, options?.filter, options?.enabled]);
}

/**
 * Subscribe to multiple tables with a SINGLE channel (optimized).
 * Debounces rapid events to prevent excessive re-renders (per hook instance).
 * Callback is stored in a ref for stable reference.
 */
export function useMultiTableRealtime(
  tables: string[],
  callback: RealtimeCallback,
  enabled?: boolean,
  debounceMs = 500
) {
  const callbackRef = useRef(callback);
  callbackRef.current = callback;
  const timerRef = useRef<NodeJS.Timeout | null>(null);

  const tablesKey = tables.join(',');

  useEffect(() => {
    const shouldSubscribe = (enabled !== false) && isRealtimeEnabled && supabase;
    if (!shouldSubscribe) return;

    // Use a SINGLE channel with multiple table listeners (more efficient)
    const channelName = `multi_${tablesKey.replace(/,/g, '_')}_${Math.random().toString(36).slice(2, 6)}`;
    
    let channel = supabase!.channel(channelName);

    tables.forEach(table => {
      channel = channel.on('postgres_changes', {
        event: '*',
        schema: 'public',
        table,
      }, (payload: any) => {
        const evt: RealtimeEvent = {
          eventType: payload.eventType as RealtimeEventType,
          new: payload.new,
          old: payload.old,
          table,
        };
        
        if (debounceMs > 0) {
          if (timerRef.current) clearTimeout(timerRef.current);
          timerRef.current = setTimeout(() => {
            timerRef.current = null;
            callbackRef.current(evt);
          }, debounceMs);
        } else {
          callbackRef.current(evt);
        }
      });
    });

    channel.subscribe();

    return () => {
      if (timerRef.current) {
        clearTimeout(timerRef.current);
        timerRef.current = null;
      }
      supabase!.removeChannel(channel);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tablesKey, enabled]);
}
