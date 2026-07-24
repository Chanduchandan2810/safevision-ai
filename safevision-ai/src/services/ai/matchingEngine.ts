// ============================================================
// SafeVision AI — Mock AI Matching Engine
// ============================================================
//
// Simulates AI facial recognition matching against the missing
// persons database. In production, this will be replaced by
// calls to the Python detection pipeline.

import { api } from '@/services/dbOperations';
import type { PublicReport, MissingPerson, MatchStatus, Alert } from '@/types/database.types';

export interface AIMatchResult {
  match_status: MatchStatus;
  ai_confidence: number;
  detected_person_id: string | null;
  detected_person_name: string | null;
  nearest_station_id: string;
}

/**
 * Simulate AI matching against the missing persons database.
 *
 * FUTURE: Replace this with a real call to:
 *   POST /api/pipeline/match { images: File[], location: string }
 *
 * Current mock logic:
 * - Randomly picks a missing person to "match" against
 * - Generates a confidence score
 * - Applies threshold rules (80-100=matched, 50-79=review_needed, 0-49=needs_review)
 */
export async function simulateAIMatch(
  images: string[],
  location: string,
  specificPersonId?: string | null
): Promise<AIMatchResult> {
  // Simulate processing delay (AI pipeline latency)
  await new Promise(r => setTimeout(r, 1500));

  // Fetch all missing persons from the database
  const { data: persons } = await api.missingPersons.get();
  const { data: stations } = await api.stations.get();

  if (!persons || persons.length === 0) {
    return {
      match_status: 'review_needed',
      ai_confidence: Math.floor(Math.random() * 30),
      detected_person_id: null,
      detected_person_name: null,
      nearest_station_id: stations?.[0]?.id || 'ps_001',
    };
  }

  // If a specific person was targeted (from "Report Sighting" link on a person card),
  // boost the confidence significantly
  let targetPerson: MissingPerson | null = null;
  let confidence: number;

  if (specificPersonId) {
    targetPerson = persons.find(p => p.id === specificPersonId) || null;
    // Targeted reports get 75-98% confidence
    confidence = 75 + Math.floor(Math.random() * 24);
  } else {
    // Random matching simulation
    const roll = Math.random();

    if (roll > 0.6) {
      // 40% chance of a decent match
      targetPerson = persons[Math.floor(Math.random() * persons.length)];
      confidence = 50 + Math.floor(Math.random() * 50);
    } else if (roll > 0.3) {
      // 30% chance of a weak match
      targetPerson = persons[Math.floor(Math.random() * persons.length)];
      confidence = 20 + Math.floor(Math.random() * 40);
    } else {
      // 30% chance of no match at all
      confidence = Math.floor(Math.random() * 35);
    }
  }

  // Apply threshold logic
  let match_status: MatchStatus;
  let detected_person_id: string | null = null;
  let detected_person_name: string | null = null;

  if (confidence >= 80 && targetPerson) {
    match_status = 'matched';
    detected_person_id = targetPerson.id;
    detected_person_name = targetPerson.full_name;
  } else if (confidence >= 50 && targetPerson) {
    match_status = 'review_needed';
    detected_person_id = targetPerson.id;
    detected_person_name = targetPerson.full_name;
  } else {
    match_status = 'review_needed';
  }

  // Determine nearest station
  const nearestStationId = targetPerson?.police_station_id || stations?.[0]?.id || 'ps_001';

  return {
    match_status,
    ai_confidence: confidence,
    detected_person_id,
    detected_person_name,
    nearest_station_id: nearestStationId,
  };
}

/**
 * Execute post-match actions based on match result.
 * For "matched" reports: auto-create alert, notification, activity log.
 */
export async function executeMatchActions(
  report: PublicReport,
  matchResult: AIMatchResult
): Promise<void> {
  if (matchResult.match_status === 'matched' && matchResult.detected_person_id) {
    // 1. Auto-create a police alert
    await api.alerts.insert({
      person_id: matchResult.detected_person_id,
      person_name: matchResult.detected_person_name || 'Unknown',
      confidence: matchResult.ai_confidence,
      camera_id: 'public_report',
      station_id: matchResult.nearest_station_id,
      location: report.report_location,
      image_url: report.uploaded_images[0] || '',
      status: 'active',
    });

    // 2. Create notification for police station
    await api.notifications.insert({
      title: `🚨 High Confidence Match: ${matchResult.detected_person_name}`,
      message: `Public sighting report matched ${matchResult.detected_person_name} with ${matchResult.ai_confidence}% confidence at ${report.report_location}`,
      type: 'alert',
      target_role: 'police',
      is_read: false,
    });

    // 3. Also notify admin
    await api.notifications.insert({
      title: `AI Match Verified: ${matchResult.detected_person_name}`,
      message: `Auto-verified match (${matchResult.ai_confidence}%) from public report at ${report.report_location}`,
      type: 'alert',
      target_role: 'admin',
      is_read: false,
    });

    // 4. Activity log
    await api.activityLogs.insert({
      user_id: 'system',
      action: 'AI Auto-Match',
      target_type: 'public_report',
      target_id: report.id,
      details: `AI matched ${matchResult.detected_person_name} (${matchResult.ai_confidence}% confidence) from public sighting at ${report.report_location}`,
    });
  }

  if (matchResult.match_status === 'review_needed') {
    // Notify police of pending review
    await api.notifications.insert({
      title: `⚠️ Review Needed: Possible Match`,
      message: `A public sighting at ${report.report_location} needs manual review (${matchResult.ai_confidence}% confidence)`,
      type: 'message',
      target_role: 'police',
      is_read: false,
    });
  }

  if (matchResult.match_status === 'review_needed') {
    // Log needs_review for investigation
    await api.activityLogs.insert({
      user_id: 'system',
      action: 'Needs Review Person Logged',
      target_type: 'public_report',
      target_id: report.id,
      details: `Needs Review person reported at ${report.report_location}. No database match found.`,
    });
  }
}
