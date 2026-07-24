import { api } from '@/services/dbOperations';
import { uploadPublicReportImage } from '@/services/storage/uploadPublicReportImage';
import type { PublicReport } from '@/types/database.types';

export interface SubmitPublicReportPayload {
  reporter_name?: string;
  reporter_phone?: string;
  reporter_email?: string;
  notes: string;
  report_location: string;
  report_time: string;
  nearest_station_id: string;
  gps_lat?: number;
  gps_lng?: number;
  target_person_id?: string;
}

export async function submitPublicReport(
  payload: SubmitPublicReportPayload,
  files: File[]
): Promise<{ success: boolean; data?: PublicReport; error?: string }> {
  try {
    const tmpId = `tip_${Date.now()}`;
    
    // 1. Upload Images to Storage
    let imageUrls: string[] = [];
    if (files.length > 0) {
      console.log(`[ReportFlow] Uploading ${files.length} images...`);
      const uploadResults = await Promise.all(
        files.map(f => uploadPublicReportImage(f, tmpId))
      );
      const failed = uploadResults.find(r => r.error);
      if (failed) throw new Error(`Image upload failed: ${failed.error}`);
      imageUrls = uploadResults.map(r => r.url).filter(Boolean) as string[];
    }

    if (imageUrls.length === 0) {
      throw new Error("At least one image is required for AI analysis.");
    }

    // 2. Validate nearest_station_id
    let validStationId: string | undefined = payload.nearest_station_id;
    if (!validStationId || !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(validStationId)) {
      const { data: stations } = await api.stations.get();
      validStationId = stations && stations.length > 0 ? stations[0].id : undefined;
    }

    // 3. Delegate ALL processing to FastAPI
    const PIPELINE_BASE = process.env.NEXT_PUBLIC_PIPELINE_URL || 'http://127.0.0.1:8000';
    
    const formData = new FormData();
    imageUrls.forEach(url => formData.append('image_urls', url));
    formData.append('reporter_name', payload.reporter_name || '');
    formData.append('reporter_phone', payload.reporter_phone || '');
    formData.append('location_text', payload.report_location || '');
    if (payload.gps_lat) formData.append('latitude', payload.gps_lat.toString());
    if (payload.gps_lng) formData.append('longitude', payload.gps_lng.toString());
    formData.append('notes', payload.notes || '');
    if (validStationId) formData.append('nearest_station_id', validStationId);
    if (payload.target_person_id) formData.append('target_person_id', payload.target_person_id);

    console.log('[ReportFlow] Triggering FastAPI /analyze-report...');
    const apiRes = await fetch(`${PIPELINE_BASE}/analyze-report`, {
      method: 'POST',
      body: formData,
    });

    if (!apiRes.ok) {
      const errText = await apiRes.text();
      console.error("[ReportFlow] API Error Response:", errText);
      if (apiRes.status === 422) {
        throw new Error("Validation Error: Please check your inputs and ensure images are valid.");
      } else if (apiRes.status >= 500) {
        throw new Error("Internal Server Error: The SafeVision backend encountered an unexpected failure.");
      } else {
        throw new Error(`Connection Error: Server returned ${apiRes.status}`);
      }
    }

    const result = await apiRes.json();
    
    if (result.status === "error") {
      throw new Error(result.detail || "AI Pipeline returned an error.");
    }
    
    if (result.accepted === false) {
      if (result.reason === "No clear face detected") {
        return { success: false, error: "NO_FACE" };
      } else if (result.reason === "No relevant match found.") {
        return { success: false, error: "LOW_CONFIDENCE" };
      } else {
        throw new Error(`Unexpected backend response: ${result.reason}`);
      }
    }

    // Fetch the newly created report from Supabase to return it to the frontend.
    let newReport, fetchError;
    if (result.resource === "public_report") {
      const res = await api.reports.getById(result.report_id);
      newReport = res.data;
      fetchError = res.error;
    } else {
      const res = await api.reviewReports.getById(result.report_id);
      newReport = res.data;
      if (newReport) {
        newReport.ai_confidence = newReport.confidence;
        newReport.match_status = result.match_status;
      }
      fetchError = res.error;
    }
    
    if (fetchError || !newReport) {
      console.warn("[ReportFlow] Report was created but failed to fetch back:", fetchError);
      // Return a partial stub so the UI doesn't crash
      return { 
        success: true, 
        data: {
          id: result.report_id,
          match_status: result.match_status,
          ai_confidence: result.ai_confidence,
          detected_person_id: result.detected_person_id,
        } as PublicReport 
      };
    }

    return { success: true, data: newReport };
  } catch (err: any) {
    console.error('[ReportFlow] Submission failed:', err);
    return { success: false, error: err.message || 'An unexpected error occurred' };
  }
}
