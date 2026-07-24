// ============================================================
// SafeVision AI — Activity Logger Service
// ============================================================
// Centralized logging for all important actions.
// Writes to existing activity_logs table via api.activityLogs.insert.

import { api } from '@/services/dbOperations';
import type { ActivityLog } from '@/types/database.types';

export type LogAction =
  | 'missing_person_created'
  | 'missing_person_updated'
  | 'missing_person_deleted'
  | 'report_submitted'
  | 'report_reviewed'
  | 'report_rejected'
  | 'report_resolved'
  | 'report_false_report'
  | 'report_matched'
  | 'report_pending'
  | 'report_deleted'
  | 'report_notes_updated'
  | 'public_sighting_linked'
  | 'alert_created'
  | 'alert_resolved'
  | 'station_approved'
  | 'surveillance_auto_match'
  | 'station_rejected'
  | 'station_registered'
  | 'user_login'
  | 'user_logout';

const actionLabels: Record<LogAction, string> = {
  missing_person_created: 'Created missing person record',
  missing_person_updated: 'Updated missing person record',
  missing_person_deleted: 'Deleted missing person record',
  report_submitted: 'Public sighting report submitted',
  report_reviewed: 'Report reviewed and approved',
  report_rejected: 'Report rejected',
  report_resolved: 'Report resolved',
  report_false_report: 'Report marked as false',
  report_matched: 'Report matched to missing person',
  report_pending: 'Report set to pending',
  report_deleted: 'Report permanently deleted',
  report_notes_updated: 'Report review notes updated',
  public_sighting_linked: 'Linked needs_review sighting to missing person',
  alert_created: 'New alert generated',
  alert_resolved: 'Alert resolved',
  station_approved: 'Police station approved',
  surveillance_auto_match: 'Surveillance Auto-Match',
  station_rejected: 'Police station rejected',
  station_registered: 'Police station registered',
  user_login: 'User logged in',
  user_logout: 'User logged out',
};

/**
 * Log an important action to the activity_logs table.
 * Fire-and-forget — never blocks the caller.
 */
export async function logActivity(params: {
  action: LogAction;
  userId?: string;
  targetType: string;
  targetId: string;
  details?: string;
}): Promise<void> {
  try {
    // For real Supabase: user_id must be a valid UUID or null.
    // Non-UUID values (like 'system') are set to null to avoid FK violations.
    const isValidUuid = params.userId && /^[0-9a-f]{8}-[0-9a-f]{4}-/i.test(params.userId);
    
    const logEntry = {
      user_id: isValidUuid ? params.userId! : (params.userId || 'system'),
      action: actionLabels[params.action] || params.action,
      target_type: params.targetType,
      target_id: params.targetId,
      details: params.details || '',
    };
    
    // Log securely through FastAPI to bypass RLS restrictions on anonymous insertion
    const apiUrl = process.env.NEXT_PUBLIC_API_BASE_URL || 'http://localhost:8000';
    const res = await fetch(`${apiUrl}/api/v1/activity_logs`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(logEntry)
    });
    
    if (!res.ok) {
      const errText = await res.text();
      console.error('[ActivityLog] FastAPI rejected log:', errText);
    } else {
      console.log(`[ActivityLog] ${logEntry.action} → ${params.targetType}/${params.targetId}`);
    }
  } catch (err) {
    console.error('[ActivityLog] Failed to write log:', err);
    // Never throw — logging failures should not break the application
  }
}
