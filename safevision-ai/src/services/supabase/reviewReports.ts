import { supabase } from '@/lib/supabase';
import { auth, isFirebaseEnabled } from '@/lib/firebase';
import type { ReviewNeededReport } from '@/types/database.types';

async function getAuthHeaders() {
  let token = '';
  if (isFirebaseEnabled && auth?.currentUser) {
    token = await auth.currentUser.getIdToken();
  } else {
    const { data: session } = await supabase?.auth.getSession() || { data: { session: null } };
    token = session?.session?.access_token || '';
  }
  return {
    'Authorization': `Bearer ${token}`,
    'Content-Type': 'application/json'
  };
}

export const reviewReportsService = {
  get: async () => {
    try {
      const headers = await getAuthHeaders();
      const PIPELINE_BASE = process.env.NEXT_PUBLIC_PIPELINE_URL || 'http://127.0.0.1:8000';
      const response = await fetch(`${PIPELINE_BASE}/api/v1/review-needed-reports`, {
        method: 'GET',
        headers
      });
      
      if (!response.ok) {
        throw new Error('Failed to fetch review needed reports');
      }
      
      const result = await response.json();
      return { data: result.data || [], error: null };
    } catch (e: any) {
      console.error('[Supabase Error] Get review needed reports failed:', e);
      return { data: [], error: e };
    }
  },

  getById: async (id: string) => {
    try {
      const headers = await getAuthHeaders();
      const PIPELINE_BASE = process.env.NEXT_PUBLIC_PIPELINE_URL || 'http://127.0.0.1:8000';
      const response = await fetch(`${PIPELINE_BASE}/api/v1/review-needed-reports/${id}`, {
        method: 'GET',
        headers
      });
      
      if (!response.ok) {
        throw new Error('Failed to fetch review needed report by id');
      }
      
      const result = await response.json();
      return { data: result.data || null, error: null };
    } catch (e: any) {
      console.error('[Supabase Error] Get review needed report by id failed:', e);
      return { data: null, error: e };
    }
  },

  confirm: async (id: string, notes: string) => {
    try {
      const headers = await getAuthHeaders();
      const PIPELINE_BASE = process.env.NEXT_PUBLIC_PIPELINE_URL || 'http://127.0.0.1:8000';
      const response = await fetch(`${PIPELINE_BASE}/api/v1/review-needed-reports/${id}/confirm`, {
        method: 'POST',
        headers,
        body: JSON.stringify({ review_notes: notes })
      });
      
      if (!response.ok) {
        const err = await response.json().catch(() => ({}));
        throw new Error(err.detail || 'Failed to confirm report');
      }
      
      const result = await response.json();
      return { data: result.data || null, error: null };
    } catch (e: any) {
      console.error('[Supabase Error] Confirm review failed:', e);
      return { data: null, error: e };
    }
  },

  reject: async (id: string, notes: string) => {
    try {
      const headers = await getAuthHeaders();
      const PIPELINE_BASE = process.env.NEXT_PUBLIC_PIPELINE_URL || 'http://127.0.0.1:8000';
      const response = await fetch(`${PIPELINE_BASE}/api/v1/review-needed-reports/${id}/reject`, {
        method: 'POST',
        headers,
        body: JSON.stringify({ review_notes: notes })
      });
      
      if (!response.ok) {
        const err = await response.json().catch(() => ({}));
        throw new Error(err.detail || 'Failed to reject report');
      }
      
      const result = await response.json();
      return { data: result.data || null, error: null };
    } catch (e: any) {
      console.error('[Supabase Error] Reject review failed:', e);
      return { data: null, error: e };
    }
  },

  restore: async (id: string) => {
    try {
      const headers = await getAuthHeaders();
      const PIPELINE_BASE = process.env.NEXT_PUBLIC_PIPELINE_URL || 'http://127.0.0.1:8000';
      const response = await fetch(`${PIPELINE_BASE}/api/v1/review-needed-reports/${id}/restore`, {
        method: 'POST',
        headers
      });
      
      if (!response.ok) {
        const err = await response.json().catch(() => ({}));
        throw new Error(err.detail || 'Failed to restore report');
      }
      
      const result = await response.json();
      return { data: result.data || null, error: null };
    } catch (e: any) {
      console.error('[Supabase Error] Restore review failed:', e);
      return { data: null, error: e };
    }
  }
};
