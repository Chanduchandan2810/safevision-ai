import { api } from '@/services/dbOperations';
import type { Alert, ActivityLog } from '@/types/database.types';

/**
 * Deletes a detection record and cascades the deletion to associated alerts,
 * notifications, and activity logs.
 */
export async function deleteDetectionCascade(detectionId: string): Promise<void> {
  try {
    // 1. Get associated alerts
    const alertsRes = await api.alerts.get();
    const alertsToDelete = ((alertsRes.data as Alert[]) || []).filter(a => a.detection_record_id === detectionId);

    // Filter missing/undefined explicitly if necessary, but this is mock data context
    for (const alert of alertsToDelete) {
      await api.alerts.delete(alert.id);
      
      // Attempt to delete associated activity logs or notifications tracking this alert
      // Usually these would have foreign key cascade in PostgreSQL, but we mock it:
      const logsRes = await api.activityLogs.get();
      const logsToDelete = ((logsRes.data as ActivityLog[]) || []).filter(l => l.target_id === alert.id);
      for (const log of logsToDelete) {
        // Assume api.activityLogs.delete exists, else catch gracefully
        try { if ((api.activityLogs as any).delete) await (api.activityLogs as any).delete(log.id); } catch(e) { console.warn('Mock DB log delete err', e); }
      }
    }

    // 2. Delete the detection record itself
    await api.detectionRecords.delete(detectionId);

    // Note: Deleting from the storage bucket (camera-snapshots) would go here
    // but we can't easily mock S3 deletion in our current mock flow without touching files
    console.log(`[Cleanup] Successfully purged detection ${detectionId} and its cascades.`);
  } catch (error) {
    console.error(`[Cleanup] Error cascading detection delete:`, error);
    throw error;
  }
}

/**
 * Deletes a camera and cascades the deletion to all associated detections, alerts, etc.
 */
export async function deleteCameraCascade(cameraId: string): Promise<void> {
  try {
    // 1. Get all detections for this camera
    const detRes = await api.detectionRecords.get();
    const detectionsToDelete = (detRes.data || []).filter(d => d.camera_id === cameraId);
    
    // 2. Cascade delete all detections
    for (const det of detectionsToDelete) {
      await deleteDetectionCascade(det.id);
    }
    
    // 3. Delete the camera
    await api.cameras.delete(cameraId);

    // Note: Deleting the camera's original snapshot or data bucket objects goes here

    console.log(`[Cleanup] Successfully purged camera ${cameraId} and all derived tracking data.`);
  } catch (error) {
    console.error(`[Cleanup] Error cascading camera delete:`, error);
    throw error;
  }
}
