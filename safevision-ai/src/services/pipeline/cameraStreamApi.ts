// ============================================================
// SafeVision AI — Camera Stream API Client
// ============================================================

const PIPELINE_BASE = process.env.NEXT_PUBLIC_PIPELINE_URL || 'http://localhost:8000';

export interface CameraFeedInfo {
  camera_id: string;
  status: 'streaming' | 'buffering' | 'offline' | 'error';
  fps: number;
  resolution: string;
  latency_ms: number;
  last_frame_time: string;
}

export interface LiveAlert {
  alert_id: string;
  camera_id: string;
  person_id: string;
  person_name: string;
  confidence: number;
  timestamp: string;
  frame_url: string;
}

// Mock camera feeds
const mockFeeds: CameraFeedInfo[] = [
  { camera_id: 'CAM_01', status: 'streaming', fps: 30, resolution: '1920x1080', latency_ms: 45, last_frame_time: new Date().toISOString() },
  { camera_id: 'CAM_02', status: 'streaming', fps: 25, resolution: '1280x720', latency_ms: 62, last_frame_time: new Date().toISOString() },
  { camera_id: 'CAM_03', status: 'streaming', fps: 30, resolution: '1920x1080', latency_ms: 38, last_frame_time: new Date().toISOString() },
  { camera_id: 'CAM_06', status: 'offline', fps: 0, resolution: '0x0', latency_ms: 0, last_frame_time: new Date(Date.now() - 3600000).toISOString() },
];

export const cameraStreamApi = {
  /** GET /api/cameras/live — Get all active camera feed statuses */
  getLiveFeeds: async (): Promise<CameraFeedInfo[]> => {
    try {
      const res = await fetch(`${PIPELINE_BASE}/api/cameras/live`, { signal: AbortSignal.timeout(5000) });
      if (res.ok) return await res.json();
      return mockFeeds;
    } catch {
      return mockFeeds;
    }
  },

  /** GET /api/alerts/live — Get live alerts stream */
  getLiveAlerts: async (): Promise<LiveAlert[]> => {
    try {
      const res = await fetch(`${PIPELINE_BASE}/api/alerts/live`, { signal: AbortSignal.timeout(5000) });
      if (res.ok) return await res.json();
      return [];
    } catch {
      return [];
    }
  },
};
