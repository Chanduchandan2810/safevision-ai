import { supabase } from '@/lib/supabase';
import { auth } from '@/lib/firebase';
import type { MissingPerson } from '@/types/database.types';

const API_BASE = process.env.NEXT_PUBLIC_API_BASE_URL || 'http://localhost:8000';

async function getAuthToken() {
  if (!auth?.currentUser) {
    throw new Error('User not authenticated');
  }
  return await auth.currentUser.getIdToken();
}

export const missingPersonsService = {
  get: async () => {
    if (!supabase) throw new Error('Supabase not configured');
    return await supabase.from('missing_persons').select('*');
  },
  getById: async (id: string) => {
    if (!supabase) throw new Error('Supabase not configured');
    return await supabase.from('missing_persons').select('*').eq('id', id).single();
  },
  insert: async (data: Omit<MissingPerson, 'id' | 'created_at'>) => {
    try {
      const token = await getAuthToken();
      const res = await fetch(`${API_BASE}/api/v1/missing-persons`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(data)
      });
      if (!res.ok) {
        const errorData = await res.json().catch(() => ({}));
        throw new Error(errorData.detail || 'Failed to create missing person');
      }
      const resData = await res.json();
      console.log('[FastAPI] Missing person created:', resData.data);
      return { data: resData.data, error: null };
    } catch (error: any) {
      console.error('[FastAPI Error] Insert failed:', error);
      return { data: null, error };
    }
  },
  update: async (id: string, data: Partial<MissingPerson>) => {
    console.warn(`[DEPRECATED] missingPersonsService.update called directly. This bypasses AI synchronization. Use FastAPI PUT /update-person instead.`);
    if (!supabase) throw new Error('Supabase not configured');
    const result = await supabase.from('missing_persons').update(data).eq('id', id).select().single();
    if (result.error) console.error('[Supabase Error] Update failed:', result.error);
    return result;
  },
  delete: async (id: string) => {
    console.warn(`[DEPRECATED] missingPersonsService.delete called directly. This bypasses AI synchronization. Use FastAPI DELETE /remove-person instead.`);
    throw new Error("Direct deletion from Supabase is disabled to preserve AI Pipeline synchronization. Please delete via FastAPI.");
  }
};
