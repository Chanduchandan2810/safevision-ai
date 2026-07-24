import { apiClient } from '@/lib/apiClient';
import type { Alert } from '@/types/database.types';

export const alertsService = {
  get: async (options?: any) => {
    try {
      const res = await apiClient.get('/api/v1/alerts');
      let data = res.data || [];
      
      if (options?.eq) {
        Object.entries(options.eq).forEach(([k, v]) => {
          data = data.filter((item: any) => item[k] === v);
        });
      }
      if (options?.neq) {
        Object.entries(options.neq).forEach(([k, v]) => {
          data = data.filter((item: any) => item[k] !== v);
        });
      }
      return { data, error: null };
    } catch (error: any) {
      console.error('[FastAPI] alerts get failed:', error);
      return { data: null, error };
    }
  },
  
  getById: async (id: string) => {
    try {
      const res = await apiClient.get(`/api/v1/alerts/${id}`);
      return { data: res.data, error: null };
    } catch (error: any) {
      return { data: null, error };
    }
  },
  
  insert: async (data: Partial<Alert>): Promise<{ data: Alert | null; error: any }> => {
    try {
      // NOTE: For now we'll route insert through the update/analyze path, or add a direct POST if needed.
      // But typically alerts are inserted via the AI Pipeline on the backend.
      throw new Error("Alerts should be inserted by the backend AI Pipeline.");
    } catch (error: any) {
      return { data: null, error };
    }
  },
  
  update: async (id: string, data: Partial<Alert>) => {
    try {
      const res = await apiClient.put(`/api/v1/alerts/${id}`, data);
      return { data: res.data, error: null };
    } catch (error: any) {
      console.error('[FastAPI] alerts update failed:', error);
      return { data: null, error };
    }
  },
  
  delete: async (id: string) => {
    try {
      const res = await apiClient.delete(`/api/v1/alerts/${id}`);
      return { data: res.data, error: null };
    } catch (error: any) {
      return { data: null, error };
    }
  }
};
