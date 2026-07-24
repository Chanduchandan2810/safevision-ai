// ============================================================
// SafeVision AI — Python Detection Pipeline API Client
// ============================================================

const PIPELINE_BASE = process.env.NEXT_PUBLIC_PIPELINE_URL || 'http://localhost:8000';
const MAX_RETRIES = 3;
const RETRY_DELAY = 2000;

export type PipelineStatus = 'online' | 'offline' | 'starting' | 'stopping' | 'error';

export interface PipelineHealth {
  status: PipelineStatus;
  uptime: number;
  gpu_available: boolean;
  model_loaded: boolean;
  cameras_connected: number;
  last_detection_time: string | null;
  version: string;
}

export interface PipelineStartResponse {
  success: boolean;
  message: string;
  pipeline_id: string;
}

async function fetchWithRetry(url: string, options?: RequestInit, retries = MAX_RETRIES): Promise<Response> {
  for (let i = 0; i < retries; i++) {
    try {
      const res = await fetch(url, { ...options, signal: AbortSignal.timeout(5000) });
      if (res.ok) return res;
      if (i < retries - 1) await new Promise(r => setTimeout(r, RETRY_DELAY));
    } catch {
      if (i < retries - 1) await new Promise(r => setTimeout(r, RETRY_DELAY));
    }
  }
  throw new Error(`Pipeline unreachable after ${retries} attempts`);
}

// ==========================================
// Mock Fallback Data
// ==========================================
const mockHealth: PipelineHealth = {
  status: 'online',
  uptime: 86400,
  gpu_available: true,
  model_loaded: true,
  cameras_connected: 8,
  last_detection_time: new Date(Date.now() - 300000).toISOString(),
  version: '2.1.0-mock',
};

export const pipelineApi = {
  /** GET /api/v1/system/health */
  getHealth: async (): Promise<PipelineHealth> => {
    try {
      const res = await fetchWithRetry(`${PIPELINE_BASE}/api/v1/system/health`);
      const data = await res.json();
      return {
        status: data.ai_online ? 'online' : 'offline',
        uptime: data.uptime || 0,
        gpu_available: data.device === 'GPU',
        model_loaded: data.pipeline_online,
        cameras_connected: data.active_cameras || 0,
        last_detection_time: data.last_seen || null,
        version: '2.1.0'
      };
    } catch {
      return { ...mockHealth, status: 'offline', gpu_available: false, cameras_connected: 0 };
    }
  },

  /** GET /api/v1/system/health for status */
  getStatus: async (): Promise<PipelineStatus> => {
    try {
      const res = await fetchWithRetry(`${PIPELINE_BASE}/api/v1/system/health`);
      const data = await res.json();
      return data.ai_online ? 'online' : 'offline';
    } catch {
      return 'offline';
    }
  },

  /** POST /api/pipeline/start */
  start: async (): Promise<PipelineStartResponse> => {
    try {
      const res = await fetchWithRetry(`${PIPELINE_BASE}/api/pipeline/start`, { method: 'POST' });
      return await res.json();
    } catch {
      return { success: false, message: 'Pipeline backend not connected (mock mode)', pipeline_id: 'mock' };
    }
  },

  /** POST /api/pipeline/stop */
  stop: async (): Promise<{ success: boolean; message: string }> => {
    try {
      const res = await fetchWithRetry(`${PIPELINE_BASE}/api/pipeline/stop`, { method: 'POST' });
      return await res.json();
    } catch {
      return { success: false, message: 'Pipeline backend not connected (mock mode)' };
    }
  },

  /** POST /api/report-sighting — Upload a public sighting to the AI pipeline */
  reportSighting: async (formData: FormData): Promise<{ success: boolean; match_id?: string; confidence?: number }> => {
    try {
      const res = await fetchWithRetry(`${PIPELINE_BASE}/api/report-sighting`, { method: 'POST', body: formData });
      return await res.json();
    } catch {
      return { success: false };
    }
  },

  /** POST /api/missing-persons/upload — Upload missing person data to AI model */
  uploadPersonToModel: async (formData: FormData): Promise<{ success: boolean; embedding_id?: string }> => {
    try {
      const res = await fetchWithRetry(`${PIPELINE_BASE}/api/missing-persons/upload`, { method: 'POST', body: formData });
      return await res.json();
    } catch {
      return { success: false };
    }
  },
};
