import { api } from '@/services/dbOperations';
import { uploadCameraSnapshot } from '@/services/storage/uploadCameraSnapshot';
import { matchPublicReportImage } from '@/services/ai/faceMatching';
import { logActivity } from '@/services/activityLogger';
import { createNotification } from '@/services/notificationService';
import type { DetectionRecord, Alert, DetectionStatus } from '@/types/database.types';

export interface SurveillanceDetectionPayload {
  camera_id: string;
  camera_name?: string;
  files: File[];
  station_id: string;
  district?: string;
  state?: string;
  location: string;
}

export async function submitSurveillanceDetection(payload: SurveillanceDetectionPayload) {
  try {
    const { camera_id, camera_name, files, station_id, location, district, state } = payload;
    let imageUrls: string[] = [];

    // 1. Upload Snapshot Image
    if (files.length > 0) {
      console.log(`[SurveillanceFlow] Uploading snapshot...`);
      const res = await uploadCameraSnapshot(files[0], camera_id);
      if (res.error) throw new Error(`Snapshot upload failed: ${res.error}`);
      if (res.url) imageUrls.push(res.url);

      // Update camera snapshot implicitly
      await api.cameras.update(camera_id, { snapshot_url: res.url });
    }

    // 2. AI Facial Match processing
    let detected_person_id: string | null = null;
    let ai_confidence = 0;
    let detection_status: DetectionStatus = 'unmatched';
    let detected_person_name: string | null = null;

    if (imageUrls.length > 0) {
      const matchResult = await matchPublicReportImage(imageUrls[0]);
      ai_confidence = matchResult.confidence;
      
      let matchedPerson = null;
      if (matchResult.matchedPersonId) {
        const { data } = await api.missingPersons.getById(matchResult.matchedPersonId);
        matchedPerson = data;
      }

      const matchedPersonId = matchedPerson?.id ?? null;
      const validUuid = matchedPersonId && /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(matchedPersonId)
          ? matchedPersonId : null;

      if (ai_confidence >= 80 && validUuid) {
        detected_person_id = validUuid;
        detected_person_name = matchedPerson?.full_name || 'Unknown';
        detection_status = 'matched';
      }
    }

    // 3. Save purely to Detection Records
    const detectionRecordData: Omit<DetectionRecord, 'id' | 'detected_at'> = {
      camera_id,
      camera_name,
      person_id: detected_person_id,
      person_name: detected_person_name,
      confidence: ai_confidence,
      image_url: imageUrls[0] || '',
      status: detection_status,
      station_id: station_id,
      district,
      state
    };

    const { data: newDetection, error: detError } = await api.detectionRecords.insert(detectionRecordData);
    if (detError || !newDetection) throw detError || new Error('Failed to save detection record');

    // 4. Cascade Matches >80% into Alert generation
    if (detection_status === 'matched' && detected_person_id) {
       console.log(`[SurveillanceFlow] Match threshold crossed. Spawning alert.`);
       const alertData: Omit<Alert, 'created_at'> = {
        id: `alt_${Date.now()}`,
        person_id: detected_person_id,
        person_name: detected_person_name || 'Unknown',
        confidence: ai_confidence,
        camera_id: camera_id,
        station_id: station_id, // Routes to police station monitoring the camera
        location: location,
        image_url: imageUrls[0] || '',
        status: 'new' as any, // fallback status
        detection_record_id: newDetection.id,
      };

      const { data: newAlert } = await api.alerts.insert(alertData);

      // Create Notification
      await createNotification({
        title: `🚨 Match Detected: ${detected_person_name || 'Target'}`,
        message: `Surveillance Camera ${camera_id} generated a match (${ai_confidence}%) at ${location}`,
        type: 'alert',
        targetRole: 'police'
      });

      // Log Activity explicitly
      await logActivity({
        action: 'surveillance_auto_match',
        userId: 'system',
        targetType: 'alert',
        targetId: newAlert ? newAlert.id : 'unknown',
        details: `Automated detection ${newDetection.id} generated alert for ${detected_person_name} (${ai_confidence}%) at ${location}`,
      });
    }

    return { success: true };
  } catch (err: any) {
    console.error('[SurveillanceFlow] Pipeline execution failed:', err);
    throw err;
  }
}
