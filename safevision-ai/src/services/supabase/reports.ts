import { supabase } from '@/lib/supabase';
import { auth, isFirebaseEnabled } from '@/lib/firebase';
import type { PublicReport } from '@/types/database.types';

export const reportsService = {
  get: async (query?: { eq?: Record<string, any>; neq?: Record<string, any> }): Promise<{ data: PublicReport[]; error: any }> => {
    try {
      let token = '';
      if (isFirebaseEnabled && auth?.currentUser) {
        token = await auth.currentUser.getIdToken();
      } else {
        const { data: session } = await supabase?.auth.getSession() || { data: { session: null } };
        token = session?.session?.access_token || '';
      }
      
      const PIPELINE_BASE = process.env.NEXT_PUBLIC_PIPELINE_URL || 'http://127.0.0.1:8000';
      const response = await fetch(`${PIPELINE_BASE}/api/v1/public-reports`, {
        method: 'GET',
        headers: {
          'Authorization': `Bearer ${token}`
        }
      });
      
      if (!response.ok) {
        throw new Error('Failed to fetch reports from FastAPI');
      }
      
      const result = await response.json();
      return { data: result.data || [], error: null };
    } catch (e: any) {
      console.error('[Supabase Error] Get public reports via FastAPI failed:', e);
      return { data: [], error: e };
    }
  },
  getById: async (id: string) => {
    try {
      let token = '';
      if (isFirebaseEnabled && auth?.currentUser) {
        token = await auth.currentUser.getIdToken();
      } else {
        const { data: session } = await supabase?.auth.getSession() || { data: { session: null } };
        token = session?.session?.access_token || '';
      }
      
      const PIPELINE_BASE = process.env.NEXT_PUBLIC_PIPELINE_URL || 'http://127.0.0.1:8000';
      const response = await fetch(`${PIPELINE_BASE}/api/v1/public-reports/${id}`, {
        method: 'GET',
        headers: {
          'Authorization': `Bearer ${token}`
        }
      });
      
      if (!response.ok) {
        throw new Error('Failed to fetch report by id from FastAPI');
      }
      
      const result = await response.json();
      return { data: result.data || null, error: null };
    } catch (e: any) {
      console.error('[Supabase Error] Get public report by id via FastAPI failed:', e);
      return { data: null, error: e };
    }
  },
  create: async (data: any) => {
    if (!supabase) throw new Error('Supabase not configured');
    return await supabase.from('public_reports').insert(data).select().single();
  },
  update: async (id: string, data: Partial<PublicReport>) => {
    try {
      let token = '';
      if (isFirebaseEnabled && auth?.currentUser) {
        token = await auth.currentUser.getIdToken();
      } else {
        const { data: session } = await supabase?.auth.getSession() || { data: { session: null } };
        token = session?.session?.access_token || '';
      }
      
      const PIPELINE_BASE = process.env.NEXT_PUBLIC_PIPELINE_URL || 'http://127.0.0.1:8000';
      const response = await fetch(`${PIPELINE_BASE}/api/v1/public-reports/${id}`, {
        method: 'PUT',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(data)
      });
      
      if (!response.ok) {
        throw new Error('Failed to update report via FastAPI');
      }
      
      const result = await response.json();
      return { data: result.data || null, error: null };
    } catch (e: any) {
      console.error('[Supabase Error] Update public report via FastAPI failed:', e);
      return { data: null, error: e };
    }
  },
  delete: async (id: string) => {
    if (!supabase) throw new Error('Supabase not configured');
    try {
      let token = '';
      if (isFirebaseEnabled && auth?.currentUser) {
        token = await auth.currentUser.getIdToken();
      } else {
        const { data: session } = await supabase?.auth.getSession() || { data: { session: null } };
        token = session?.session?.access_token || '';
      }
      
      const PIPELINE_BASE = process.env.NEXT_PUBLIC_PIPELINE_URL || 'http://127.0.0.1:8000';
      const response = await fetch(`${PIPELINE_BASE}/api/v1/public-reports/${id}`, {
        method: 'DELETE',
        headers: {
          'Authorization': `Bearer ${token}`
        }
      });
      
      if (!response.ok) {
        const errData = await response.json().catch(() => ({}));
        throw new Error(errData.detail || 'Failed to delete report via FastAPI');
      }
      
      return { error: null };
    } catch (e: any) {
      console.error('[Supabase Error] Delete report via FastAPI failed:', e);
      return { error: e };
    }
  }
};
