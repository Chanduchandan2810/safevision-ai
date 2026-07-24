import { apiClient } from '@/lib/apiClient';
import type { Notification } from '@/types/database.types';

export const notificationsService = {
  get: async (options?: any) => {
    try {
      const params: any = {};
      if (options?.eq?.station_id) {
        params.station_id = options.eq.station_id;
      }
      const res = await apiClient.get('/api/v1/notifications', params);
      return { data: res.data, error: null };
    } catch (error: any) {
      console.error('[FastAPI] notifications get failed:', error);
      return { data: null, error };
    }
  },
  
  getById: async (id: string) => {
    try {
      const res = await apiClient.get(`/api/v1/notifications/${id}`);
      return { data: res.data, error: null };
    } catch (error: any) {
      return { data: null, error };
    }
  },
  
  insert: async (data: Omit<Notification, 'id' | 'created_at'>) => {
    try {
      const res = await apiClient.post(`/api/v1/notifications`, data);
      return { data: res.data, error: null };
    } catch (error: any) {
      return { data: null, error };
    }
  },
  
  update: async (id: string, data: Partial<Notification>) => {
    try {
      // If it's just a mark read
      if (data.is_read === true && Object.keys(data).length === 1) {
          const res = await apiClient.put(`/api/v1/notifications/${id}/read`, {});
          return { data: res.data, error: null };
      }
      const res = await apiClient.put(`/api/v1/notifications/${id}`, data);
      return { data: res.data, error: null };
    } catch (error: any) {
      console.error('[FastAPI] notifications update failed:', error);
      return { data: null, error };
    }
  },
  
  delete: async (id: string) => {
    try {
      const res = await apiClient.delete(`/api/v1/notifications/${id}`);
      return { data: res.data, error: null };
    } catch (error: any) {
      return { data: null, error };
    }
  }
};
