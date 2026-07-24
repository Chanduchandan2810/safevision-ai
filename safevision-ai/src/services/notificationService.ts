// ============================================================
// SafeVision AI — Notification Creator Service
// ============================================================
// Creates notification records in the existing notifications table.

import { api } from '@/services/dbOperations';
import type { Notification, NotificationType, UserRole } from '@/types/database.types';

export interface CreateNotificationParams {
  title: string;
  message: string;
  type: NotificationType;
  targetRole?: UserRole | 'all';
}

/**
 * Create a notification record in the notifications table.
 * Fire-and-forget — never blocks the caller.
 */
export async function createNotification(params: CreateNotificationParams): Promise<Notification | null> {
  try {
    const notification: Omit<Notification, 'id' | 'created_at'> = {
      title: params.title,
      message: params.message,
      type: params.type,
      target_role: params.targetRole || 'all',
      is_read: false,
    };

    const { data, error } = await api.notifications.insert(notification as any);
    if (error) throw error;
    console.log(`[Notification] Created: ${params.title}`);
    return data;
  } catch (err) {
    console.error('[Notification] Failed to create:', err);
    return null;
  }
}

// ============================================================
// Convenience functions for common notification scenarios
// ============================================================

export function notifyNewReport(location: string) {
  return createNotification({
    title: 'New Public Sighting Report',
    message: `A citizen submitted a sighting report near ${location}.`,
    type: 'alert',
    targetRole: 'police',
  });
}

export function notifyAIMatch(personName: string, confidence: number, location: string) {
  return createNotification({
    title: '🎯 AI Match Found',
    message: `SafeVision AI matched a sighting to ${personName} with ${confidence}% confidence at ${location}.`,
    type: 'alert',
    targetRole: 'police',
  });
}

export function notifyAlertCreated(personName: string, location: string) {
  return createNotification({
    title: '🚨 New Alert Generated',
    message: `A new alert for ${personName} has been created from a sighting at ${location}.`,
    type: 'alert',
    targetRole: 'police',
  });
}

export function notifyStationApproved(stationName: string) {
  return createNotification({
    title: 'Station Approved',
    message: `Police station "${stationName}" has been approved and is now active.`,
    type: 'system',
    targetRole: 'admin',
  });
}

export function notifyStationRejected(stationName: string) {
  return createNotification({
    title: 'Station Rejected',
    message: `Police station "${stationName}" registration has been rejected.`,
    type: 'system',
    targetRole: 'admin',
  });
}

export function notifyMissingPersonAdded(personName: string) {
  return createNotification({
    title: 'Missing Person Registered',
    message: `A new missing person case for "${personName}" has been filed.`,
    type: 'alert',
    targetRole: 'all',
  });
}

export function notifyReportReviewed(reportId: string) {
  return createNotification({
    title: 'Report Reviewed',
    message: `Public sighting report ${reportId} has been reviewed by an officer.`,
    type: 'system',
    targetRole: 'police',
  });
}
