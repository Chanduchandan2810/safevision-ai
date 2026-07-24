import { auth } from '@/lib/firebase';
import type { Camera } from '@/types/database.types';

const API_BASE = process.env.NEXT_PUBLIC_API_BASE_URL || 'http://localhost:8000';

async function getAuthToken() {
  // Wait a short moment for Firebase auth to initialize if it hasn't yet (optional, but checking currentUser is usually enough if guarded by AuthContext)
  if (!auth?.currentUser) {
    throw new Error('User not authenticated');
  }
  return await auth.currentUser.getIdToken();
}

function generateCameraId(): string {
  const ts = Date.now().toString(36);
  const rand = Math.random().toString(36).slice(2, 6);
  return `cam_${ts}_${rand}`;
}

export const camerasService = {
  get: async (scope: string = 'all') => {
    try {
      const token = await getAuthToken();
      const res = await fetch(`${API_BASE}/api/v1/cameras?scope=${scope}`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (!res.ok) throw new Error('Failed to fetch cameras');
      const data = await res.json();
      return { data: data.data, error: null };
    } catch (error: any) {
      return { data: [], error };
    }
  },

  getById: async (id: string) => {
    try {
      const token = await getAuthToken();
      const res = await fetch(`${API_BASE}/api/v1/cameras/${id}`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (!res.ok) throw new Error('Failed to fetch camera');
      const data = await res.json();
      return { data: data.data, error: null };
    } catch (error: any) {
      return { data: null, error };
    }
  },

  insert: async (data: any) => {
    try {
      const token = await getAuthToken();
      const payload: Record<string, unknown> = {
        id: data.id || generateCameraId(), // TEXT id required since no DB default
        camera_name: data.camera_name,
        location: data.location,
        stream_url: data.stream_url || '',
        station_id: data.station_id,
        status: data.status || 'online',
      };
      
      // Include optional columns
      if (data.district !== undefined) payload.district = data.district;
      if (data.state !== undefined) payload.state = data.state;
      if (data.latitude !== undefined) payload.latitude = data.latitude;
      if (data.longitude !== undefined) payload.longitude = data.longitude;
      if (data.snapshot_url !== undefined) payload.snapshot_url = data.snapshot_url;
      if (data.is_online !== undefined) payload.is_online = data.is_online;

      const res = await fetch(`${API_BASE}/api/v1/cameras`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(payload)
      });
      if (!res.ok) throw new Error('Failed to create camera');
      const resData = await res.json();
      return { data: resData.data, error: null };
    } catch (error: any) {
      return { data: null, error };
    }
  },

  update: async (id: string, data: Partial<Camera>) => {
    try {
      const token = await getAuthToken();
      const res = await fetch(`${API_BASE}/api/v1/cameras/${id}`, {
        method: 'PUT',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(data)
      });
      if (!res.ok) throw new Error('Failed to update camera');
      const resData = await res.json();
      return { data: resData.data, error: null };
    } catch (error: any) {
      return { data: null, error };
    }
  },

  delete: async (id: string) => {
    try {
      const token = await getAuthToken();
      const res = await fetch(`${API_BASE}/api/v1/cameras/${id}`, {
        method: 'DELETE',
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (!res.ok) throw new Error('Failed to delete camera');
      const data = await res.json();
      return { data: data.data, error: null };
    } catch (error: any) {
      return { data: null, error };
    }
  },
};
