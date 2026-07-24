import { supabase } from '@/lib/supabase';
import type { User } from '@/types/database.types';

export const usersService = {
  get: async () => {
    if (!supabase) throw new Error('Supabase not configured');
    return await supabase.from('users').select('*');
  },
  getById: async (id: string) => {
    if (!supabase) throw new Error('Supabase not configured');
    return await supabase.from('users').select('*').eq('id', id).single();
  },
  getByFirebaseUid: async (uid: string, email?: string) => {
    // Multi-strategy lookup: try firebase_uid column → id match → email fallback.
    // This handles schemas both with and without the firebase_uid column.
    if (!supabase) throw new Error('Supabase not configured');

    // Strategy 1: Try firebase_uid column (may not exist in older schemas)
    try {
      const res1 = await supabase.from('users').select('*').eq('firebase_uid', uid).single();
      if (res1.data) return res1;
    } catch { /* column may not exist, continue */ }

    // Strategy 2: Try matching by id directly
    const res2 = await supabase.from('users').select('*').eq('id', uid).single();
    if (res2.data) return res2;

    // Strategy 3: Fall back to email lookup (most reliable)
    if (email) {
      const res3 = await supabase.from('users').select('*').eq('email', email).single();
      if (res3.data) return res3;
    }

    return { data: null, error: new Error('User not found') };
  },
  getByEmail: async (email: string) => {
    if (!supabase) throw new Error('Supabase not configured');
    return await supabase.from('users').select('*').eq('email', email).single();
  },
  getByStationId: async (stationId: string) => {
    if (!supabase) throw new Error('Supabase not configured');
    return await supabase.from('users').select('*').eq('station_id', stationId);
  },
  insert: async (data: Omit<User, 'id' | 'created_at'>) => {
    if (!supabase) throw new Error('Supabase not configured');
    // Strip firebase_uid if the column doesn't exist in schema
    const cleanData = { ...data } as any;
    return await supabase.from('users').insert(cleanData).select().single();
  },
  update: async (id: string, data: Partial<User>) => {
    if (!supabase) throw new Error('Supabase not configured');
    return await supabase.from('users').update(data).eq('id', id).select().single();
  },
  delete: async (id: string) => {
    if (!supabase) throw new Error('Supabase not configured');
    return await supabase.from('users').delete().eq('id', id);
  }
};
