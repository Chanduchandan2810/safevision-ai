// ============================================================
// SafeVision AI — Supabase Client Configuration
// ============================================================
//
// This module creates a Supabase client singleton.
// If NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY
// are not set, `supabase` will be null and the app falls back
// to mock data via dbOperations.ts.
//
// Feature flag: NEXT_PUBLIC_ENABLE_SUPABASE must be "true"
// for the real client to be used by the routing layer.
// ============================================================

import { createClient, SupabaseClient } from '@supabase/supabase-js';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || '';
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || '';

/**
 * Whether Supabase credentials are present in the environment.
 * This does NOT mean the feature flag is enabled — only that
 * the client CAN be created.
 */
export const hasSupabaseConfig = Boolean(supabaseUrl && supabaseAnonKey);

/**
 * Whether the Supabase feature flag is explicitly enabled.
 * Used by dbOperations.ts to decide mock vs real routing.
 */
export const isSupabaseEnabled =
  hasSupabaseConfig &&
  process.env.NEXT_PUBLIC_ENABLE_SUPABASE === 'true';

/**
 * Whether Supabase Storage is enabled.
 * Used by storage upload services.
 */
export const isStorageEnabled =
  hasSupabaseConfig &&
  process.env.NEXT_PUBLIC_ENABLE_STORAGE === 'true';

/**
 * Whether Supabase Realtime is enabled.
 * Used by realtime subscription services.
 */
export const isRealtimeEnabled =
  hasSupabaseConfig &&
  process.env.NEXT_PUBLIC_ENABLE_REALTIME === 'true';

/**
 * Singleton Supabase client instance.
 * null if credentials are not configured.
 */
export const supabase: SupabaseClient | null = hasSupabaseConfig
  ? createClient(supabaseUrl, supabaseAnonKey)
  : null;
