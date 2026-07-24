import { apiClient } from '@/lib/apiClient';
import type { ActivityLog } from '@/types/database.types';

export const activityLogsService = {
  get: async () => {
    try {
      const res = await apiClient.get('/api/v1/activity_logs');
      return { data: res.data, error: null };
    } catch (error: any) {
      return { data: null, error };
    }
  },
  getById: async (id: string) => {
    throw new Error('Not implemented via FastAPI yet');
  },
  insert: async (data: Omit<ActivityLog, 'id' | 'created_at'>) => {
    try {
      const res = await apiClient.post('/api/v1/activity_logs', data);
      return { data: res.data, error: null };
    } catch (error: any) {
      return { data: null, error };
    }
  },
  update: async (id: string, data: Partial<ActivityLog>) => {
    throw new Error('Not implemented via FastAPI yet');
  },
  delete: async (id: string) => {
    throw new Error('Not implemented via FastAPI yet');
  }
};
