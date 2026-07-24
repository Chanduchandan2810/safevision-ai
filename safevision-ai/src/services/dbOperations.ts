// ============================================================
// SafeVision AI — Supabase Data Layer Operations
// ============================================================

import { usersService } from './supabase/users';
import { stationsService } from './supabase/stations';
import { missingPersonsService } from './supabase/missingPersons';
import { reportsService } from './supabase/reports';
import { alertsService } from './supabase/alerts';
import { camerasService } from './supabase/cameras';
import { notificationsService } from './supabase/notifications';
import { activityLogsService } from './supabase/activityLogs';
import { cameraAccessService } from './supabase/cameraAccess';
import { detectionRecordsSupabaseService } from './supabase/detectionRecords';
import { reviewReportsService } from './supabase/reviewReports';
import { resolvedCasesService } from './supabase/resolvedCases';
import { analyticsService } from './supabase/analytics';

// Group all real Supabase services into the API singleton
export const api = {
  users: usersService,
  stations: stationsService,
  missingPersons: missingPersonsService,
  reports: reportsService,
  alerts: alertsService,
  cameras: camerasService,
  notifications: notificationsService,
  activityLogs: activityLogsService,
  detectionRecords: detectionRecordsSupabaseService,
  cameraAccess: cameraAccessService,
  reviewReports: reviewReportsService,
  resolvedCases: resolvedCasesService,
  analytics: analyticsService,
};
