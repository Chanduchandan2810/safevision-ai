// ============================================================
// SafeVision AI — Movement Timeline Aggregation Service
// ============================================================

import { apiClient } from '@/lib/apiClient';
import type { Alert, PublicReport, MissingPerson, ActivityLog } from '@/types/database.types';

export type TimelineEventType = 'alert' | 'report' | 'last_seen' | 'note' | 'needs_review_link' | 'review_needed';

export interface TimelineEvent {
  id: string;
  type: TimelineEventType;
  timestamp: string;
  location: string;
  title: string;
  description: string;
  latitude?: number;
  longitude?: number;
  confidence?: number;
  source_id?: string;
  image_url?: string;
  metadata?: any;
}

/**
 * Fetches and merges all relevant movement events for a specific missing person
 * into a single chronologically sorted timeline from the backend API.
 */
export async function getPersonTimeline(personId: string, persons: MissingPerson[]): Promise<TimelineEvent[]> {
  try {
    const res = await apiClient.get(`/api/v1/timeline/${personId}`);
    return res.data || [];
  } catch (error) {
    console.error('[FastAPI] timeline get failed:', error);
    return [];
  }
}
