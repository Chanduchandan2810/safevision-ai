import { isStorageEnabled } from '@/lib/supabase';
import { auth } from '@/lib/firebase';

const BUCKET = 'camera-snapshots';

export interface UploadResult {
  url: string;
  path: string;
  error: string | null;
}

export interface UploadProgress {
  percent: number;
  bytesUploaded: number;
  totalBytes: number;
}

/**
 * Upload a camera snapshot to Supabase Storage.
 * Falls back to a local object URL if Supabase is not configured.
 */
export async function uploadCameraSnapshot(
  file: File,
  cameraId: string,
  onProgress?: (progress: UploadProgress) => void
): Promise<UploadResult> {
  if (!isStorageEnabled) {
    await new Promise(r => setTimeout(r, 800));
    if (onProgress) onProgress({ percent: 100, bytesUploaded: file.size, totalBytes: file.size });
    return {
      url: URL.createObjectURL(file),
      path: `mock/${cameraId}/${file.name}`,
      error: null,
    };
  }

  try {
    if (!auth) throw new Error('Firebase Auth not initialized');
    const token = await auth.currentUser?.getIdToken();
    if (!token) throw new Error('Not authenticated');

    const formData = new FormData();
    formData.append('bucket_name', BUCKET);
    formData.append('file', file);

    const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000';
    const response = await fetch(`${API_URL}/api/v1/upload/secure`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${token}`
      },
      body: formData
    });

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}));
      throw new Error(errorData.detail || 'Upload failed');
    }

    const data = await response.json();
    if (onProgress) onProgress({ percent: 100, bytesUploaded: file.size, totalBytes: file.size });

    return { url: data.url, path: data.path, error: null };
  } catch (err: any) {
    return {
      url: '',
      path: '',
      error: err.message || 'Unknown error uploading snapshot',
    };
  }
}

/**
 * Delete a camera snapshot from Supabase Storage.
 */
export async function deleteCameraSnapshot(path: string): Promise<{ error: string | null }> {
  try {
    if (!auth) throw new Error('Firebase Auth not initialized');
    const token = await auth.currentUser?.getIdToken();
    if (!token) throw new Error('Not authenticated');

    const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000';
    const response = await fetch(`${API_URL}/api/v1/upload/secure?bucket_name=${BUCKET}&path=${encodeURIComponent(path)}`, {
      method: 'DELETE',
      headers: {
        'Authorization': `Bearer ${token}`
      }
    });

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}));
      throw new Error(errorData.detail || 'Delete failed');
    }

    return { error: null };
  } catch (err: any) {
    return { error: err.message || 'Delete failed' };
  }
}
