// ============================================================
// SafeVision AI — API Service for AI Pipeline
// ============================================================

// This service layer is prepared to connect with the Python AI pipeline.
// The backend is expected to send JSON responses as per the defined schema.

const API_BASE_URL = process.env.NEXT_PUBLIC_API_BASE_URL || 'http://localhost:8000';

interface ApiResponse<T> {
  data: T;
  status: number;
  message: string;
}

class ApiService {
  private baseUrl: string;

  constructor(baseUrl: string) {
    this.baseUrl = baseUrl;
  }

  private async request<T>(endpoint: string, options?: RequestInit): Promise<ApiResponse<T>> {
    try {
      const response = await fetch(`${this.baseUrl}${endpoint}`, {
        ...options,
        headers: {
          'Content-Type': 'application/json',
          ...options?.headers,
        },
      });

      const data = await response.json();
      return {
        data,
        status: response.status,
        message: response.ok ? 'Success' : 'Error',
      };
    } catch (error) {
      console.error(`API Error [${endpoint}]:`, error);
      throw error;
    }
  }

  // Detection endpoints
  async getLatestDetections() {
    return this.request('/api/detections/latest');
  }

  async getDetectionById(id: string) {
    return this.request(`/api/detections/${id}`);
  }

  // Camera endpoints
  async getCameraStatus() {
    return this.request('/api/cameras/status');
  }

  async getCameraFeed(cameraId: string) {
    return this.request(`/api/cameras/${cameraId}/feed`);
  }

  // Alert endpoints
  async getActiveAlerts() {
    return this.request('/api/alerts/active');
  }

  async acknowledgeAlert(alertId: string) {
    return this.request(`/api/alerts/${alertId}/acknowledge`, { method: 'POST' });
  }

  // Movement tracking
  async getPersonMovement(personId: string) {
    return this.request(`/api/tracking/${personId}/movement`);
  }

  // Missing person endpoints
  async reportMissingPerson(data: FormData) {
    return this.request('/api/missing-persons', {
      method: 'POST',
      body: data as unknown as string,
      headers: {},
    });
  }

  // Real-time connection (WebSocket/SSE ready)
  createEventSource(endpoint: string, onMessage: (data: unknown) => void) {
    const eventSource = new EventSource(`${this.baseUrl}${endpoint}`);
    eventSource.onmessage = (event) => {
      const data = JSON.parse(event.data);
      onMessage(data);
    };
    return eventSource;
  }
}

export const api = new ApiService(API_BASE_URL);
export default ApiService;
