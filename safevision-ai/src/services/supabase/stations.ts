import { supabase } from '@/lib/supabase';
import type { PoliceStation } from '@/types/database.types';

export const stationsService = {
  get: async () => {
    if (!supabase) throw new Error('Supabase not configured');
    return await supabase.from('police_stations').select('*');
  },
  getById: async (id: string) => {
    if (!supabase) throw new Error('Supabase not configured');
    return await supabase.from('police_stations').select('*').eq('id', id).single();
  },
  insert: async (data: Omit<PoliceStation, 'id' | 'created_at'>) => {
    if (!supabase) throw new Error('Supabase not configured');
    return await supabase.from('police_stations').insert(data).select().single();
  },
  update: async (id: string, data: Partial<PoliceStation>) => {
    if (!supabase) throw new Error('Supabase not configured');
    return await supabase.from('police_stations').update(data).eq('id', id).select().single();
  },
  delete: async (id: string) => {
    if (!supabase) throw new Error('Supabase not configured');
    return await supabase.from('police_stations').delete().eq('id', id);
  }
};
