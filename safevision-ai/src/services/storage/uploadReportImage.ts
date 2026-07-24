// ============================================================
// SafeVision AI — Public Report Image Upload Service
// ============================================================

import { isStorageEnabled } from '@/lib/supabase';

const BUCKET = 'public-report-uploads';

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

export async function uploadReportImage(
  file: File,
  reportId: string,
  onProgress?: (progress: UploadProgress) => void
): Promise<UploadResult> {
  if (!isStorageEnabled) {
    await new Promise(r => setTimeout(r, 600));
    if (onProgress) {
      onProgress({ percent: 50, bytesUploaded: file.size / 2, totalBytes: file.size });
      await new Promise(r => setTimeout(r, 300));
      onProgress({ percent: 100, bytesUploaded: file.size, totalBytes: file.size });
    }
    return { url: URL.createObjectURL(file), path: `mock/${reportId}/${file.name}`, error: null };
  }

  try {
    const formData = new FormData();
    formData.append('bucket_name', BUCKET);
    formData.append('file', file);

    const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000';
    const response = await fetch(`${API_URL}/api/v1/upload/public`, {
      method: 'POST',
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
    return { url: '', path: '', error: err.message || 'Upload failed' };
  }
}

export async function deleteReportImage(path: string): Promise<{ error: string | null }> {
  // Anonymous deletion is not permitted for security reasons.
  return { error: 'Anonymous deletion not permitted' };
}
