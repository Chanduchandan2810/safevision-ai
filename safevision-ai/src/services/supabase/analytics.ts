import { apiClient } from '@/lib/apiClient';

export const analyticsService = {
  getReportsAnalytics: async (period: 'daily' | 'weekly' | 'monthly' = 'daily') => {
    try {
      const res = await apiClient.get('/api/v1/reports/analytics', { period });
      return res;
    } catch (error: any) {
      console.error('[FastAPI] analytics get failed:', error);
      return {
          summary: { totalDetections: 0, totalAlerts: 0, resolvedCases: 0, averageConfidence: 0 },
          timeline: []
      };
    }
  }
};
