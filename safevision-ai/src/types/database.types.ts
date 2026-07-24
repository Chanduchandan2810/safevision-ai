// ============================================================
// SafeVision AI — Supabase Database Types
// ============================================================

export type UserRole = 'admin' | 'police' | 'public';
export type UserStatus = 'active' | 'inactive' | 'suspended';

export interface User {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  station_id: string | null;
  status: UserStatus;
  firebase_uid?: string | null;
  created_at: string;
}

export type ApprovalStatus = 'pending' | 'approved' | 'rejected';

export interface PoliceStation {
  id: string;
  station_name: string;
  officer_name: string;
  email: string;
  phone: string;
  address: string;
  district: string;
  state: string;
  city?: string;
  latitude?: number;
  longitude?: number;
  approval_status: ApprovalStatus;
  performance_score: number;
  created_at: string;
}

export type PersonStatus = 'missing' | 'found' | 'deceased';

export interface MissingPerson {
  id: string;
  full_name: string;
  age: number;
  gender: string;
  description: string;
  last_seen_location: string;
  last_seen_date: string;
  last_seen_lat?: number;
  last_seen_lng?: number;
  police_station_id: string;
  status: PersonStatus;
  images: string[];
  embedding_status?: 'pending' | 'processing' | 'Fully Ready' | 'Partially Ready' | 'Attention Required';
  image_embedding_results?: Record<string, { status: string; embedding_id?: string; processed_at?: string; error?: string }>;
  embedding_error?: string | null;
  embedding_attempts?: number;
  embedding_updated_at?: string | null;
  created_at: string;
}

export type FoundMethod = 'AI_DETECTION' | 'MANUAL';

export interface ResolvedCase {
  id: string;
  original_missing_person_id: string;
  person_name: string;
  age: number;
  gender: string;
  last_seen_location: string;
  found_location: string;
  reported_station_id?: string;
  found_by_station_id?: string;
  resolved_by_user_id?: string;
  reported_at: string;
  found_at: string;
  resolution_time_hours: number;
  final_confidence?: number;
  final_detection_camera_id?: string;
  final_snapshot_url?: string;
  final_detection_time?: string;
  found_method: FoundMethod;
  resolution_notes?: string;
  created_at: string;
}

export type ReportStatus = 'pending' | 'matched' | 'reviewed' | 'resolved' | 'rejected' | 'false_report';
export type MatchStatus = 'matched' | 'review_needed' | 'manually_matched';

export interface PublicReport {
  id: string;
  uploaded_images: string[];
  detected_person_id: string | null;
  ai_confidence: number;
  match_status: MatchStatus;
  report_location: string;
  report_time: string;
  notes: string;
  reporter_name?: string;
  reporter_phone?: string;
  reporter_email?: string;
  gps_lat?: number;
  gps_lng?: number;
  nearest_station_id: string;
  status: ReportStatus;
  linked_person_id?: string | null; // For manual linking of needs review
  resolved_at?: string | null;
  resolved_by?: string | null;
  review_notes?: string; // Officer review notes
  created_at: string;
}

export type AlertStatus = 'active' | 'investigating' | 'solved' | 'false_alarm' | 'new' | 'under_review' | 'confirmed' | 'false_positive' | 'resolved';

export interface Alert {
  id: string;
  person_id: string;
  person_name: string;
  confidence: number;
  camera_id: string;
  station_id: string;
  location: string;
  latitude?: number;
  longitude?: number;
  image_url: string;
  report_id?: string;
  detection_record_id?: string;
  status: AlertStatus;
  officer_assigned?: string;
  notes?: string;
  created_at: string;
}

export type CameraStatus = 'online' | 'offline' | 'maintenance' | 'active' | 'connecting' | 'LIVE' | 'CONNECTING' | 'OFFLINE';
export type CameraType = 'CCTV' | 'Traffic' | 'Drone' | 'Bodycam';

export interface Camera {
  id: string;
  camera_name: string;      // Note: User prompt asked for "name", but we will map "camera_name" visually unless we rename it to name. Let's keep camera_name if backend uses it, and add "name?: string"
  name?: string;
  location: string;
  latitude?: number;
  longitude?: number;
  stream_url: string;
  station_id: string;
  status: CameraStatus;
  last_active: string;
  last_active_at?: string;
  district?: string;
  state?: string;
  camera_type?: CameraType;
  snapshot_url?: string;
  created_at?: string;
}

export interface CameraStationAccess {
  id: string;
  camera_id: string;
  station_id: string;
  created_at: string;
}

export type DetectionStatus = 'matched' | 'unmatched' | 'false_positive' | 'resolved';

export interface DetectionRecord {
  id: string;
  camera_id: string;
  camera_name?: string;
  person_id?: string | null;
  person_name?: string | null;
  confidence: number;
  tracking_id?: string | null;
  image_url?: string;
  status: DetectionStatus;
  detected_at: string;
  created_at?: string;
  station_id?: string | null;
  district?: string;
  state?: string;
  notes?: string;
}

export type NotificationType = 'alert' | 'system' | 'message';

export interface Notification {
  id: string;
  title: string;
  message: string;
  type: NotificationType;
  target_role: UserRole | 'all';
  station_id?: string | null;
  is_read: boolean;
  created_at: string;
}

export interface ActivityLog {
  id: string;
  user_id: string;
  action: string;
  target_type: string;
  target_id: string;
  details: string;
  created_at: string;
}

export type ReviewNeededReportStatus = 'pending' | 'rejected';

export interface ReviewNeededReport {
  id: string;
  public_report_id?: string | null;
  image_url: string;
  location: string;
  latitude?: number | null;
  longitude?: number | null;
  confidence: number;
  target_person_id?: string | null;
  status: ReviewNeededReportStatus;
  station_id?: string | null;
  reporter_name?: string | null;
  reporter_phone?: string | null;
  notes?: string | null;
  expires_at?: string | null;
  created_at: string;
}
