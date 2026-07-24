import { auth } from '@/lib/firebase';

const API_BASE = process.env.NEXT_PUBLIC_API_BASE_URL || 'http://localhost:8000';

async function getAuthToken() {
  if (!auth?.currentUser) {
    throw new Error('User not authenticated');
  }
  return await auth.currentUser.getIdToken();
}

export interface CameraStationAccess {
  id: string;
  camera_id: string;
  station_id: string;
  camera_name: string;
  station_name: string;
  created_at: string;
}

export const cameraAccessService = {
  getByStation: async (stationId: string) => {
    try {
      const token = await getAuthToken();
      const res = await fetch(`${API_BASE}/api/v1/camera-access?station_id=${stationId}`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (!res.ok) throw new Error('Failed to fetch camera access');
      const data = await res.json();
      return { data: data.data, error: null };
    } catch (error: any) {
      return { data: [], error };
    }
  },

  getCamerasForStation: async (stationId: string) => {
    try {
      const token = await getAuthToken();
      const accessRes = await fetch(`${API_BASE}/api/v1/camera-access?station_id=${stationId}`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (!accessRes.ok) throw new Error('Failed to fetch camera access');
      const accessData = await accessRes.json();
      const cameraIds = accessData.data.map((r: any) => r.camera_id);
      
      if (cameraIds.length === 0) return { data: [], error: null };
      
      const camsRes = await fetch(`${API_BASE}/api/v1/cameras`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (!camsRes.ok) throw new Error('Failed to fetch cameras');
      const camsData = await camsRes.json();
      
      const filteredCameras = camsData.data.filter((c: any) => 
        c.station_id === stationId || cameraIds.includes(c.id)
      );
      
      return { data: filteredCameras, error: null };
    } catch (error: any) {
      return { data: [], error };
    }
  },

  getByCamera: async (cameraId: string) => {
    try {
      const token = await getAuthToken();
      const res = await fetch(`${API_BASE}/api/v1/camera-access?camera_id=${cameraId}`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (!res.ok) throw new Error('Failed to fetch camera access');
      const data = await res.json();
      return { data: data.data, error: null };
    } catch (error: any) {
      return { data: [], error };
    }
  },

  grant: async (cameraId: string, stationId: string, cameraName?: string, stationName?: string) => {
    try {
      const token = await getAuthToken();
      const res = await fetch(`${API_BASE}/api/v1/camera-access`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          camera_id: cameraId,
          station_id: stationId,
          camera_name: cameraName || '',
          station_name: stationName || ''
        })
      });
      if (!res.ok) throw new Error('Failed to grant camera access');
      const data = await res.json();
      return { data: data.data, error: null };
    } catch (error: any) {
      return { data: null, error };
    }
  },

  revoke: async (cameraId: string, stationId: string) => {
    try {
      const token = await getAuthToken();
      const res = await fetch(`${API_BASE}/api/v1/camera-access?camera_id=${cameraId}&station_id=${stationId}`, {
        method: 'DELETE',
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (!res.ok) throw new Error('Failed to revoke camera access');
      const data = await res.json();
      return { data: data.data, error: null };
    } catch (error: any) {
      return { data: null, error };
    }
  },

  bulkGrant: async (cameraIds: string[], stationId: string, nameMap?: Map<string, string>, stationName?: string) => {
    try {
      const promises = cameraIds.map(cameraId => 
        cameraAccessService.grant(cameraId, stationId, nameMap?.get(cameraId), stationName)
      );
      await Promise.all(promises);
      return { data: [], error: null };
    } catch (error: any) {
      return { data: [], error };
    }
  },

  bulkRevoke: async (cameraIds: string[], stationId: string) => {
    try {
      const promises = cameraIds.map(cameraId => 
        cameraAccessService.revoke(cameraId, stationId)
      );
      await Promise.all(promises);
      return { data: [], error: null };
    } catch (error: any) {
      return { data: [], error };
    }
  },
};
