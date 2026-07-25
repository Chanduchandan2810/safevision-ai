// ============================================================
// SafeVision AI — Type Definitions (3-System Architecture)
// ============================================================

export type UserRole = 'public' | 'police' | 'admin';

export interface Camera {
  id: string;
  location: string;
  stream_url: string;
  status: 'online' | 'offline';
  persons_detected: number;
  last_activity: string;
  assignedStationId?: string;
}

export interface Detection {
  id: string;
  person_name: string;
  global_id: string;
  camera_id: string;
  confidence: number;
  location: string;
  image_url: string;
  timestamp: string;
  status: 'detected' | 'tracking' | 'lost';
}

export interface MissingPerson {
  id: string;
  name: string;
  image_url: string;
  photos: string[];
  age: number;
  gender: string;
  description: string;
  last_seen_location: string;
  last_seen_date: string;
  city: string;
  district: string;
  created_at: string;
  status: 'active' | 'found' | 'resolved';
  policeStationId: string;
  contactInfo: string;
}

export interface Alert {
  id: string;
  person_name: string;
  global_id: string;
  camera_id: string;
  confidence: number;
  location: string;
  image_url: string;
  timestamp: string;
  severity: 'critical' | 'warning' | 'resolved';
  stationId?: string;
}

export interface MovementLog {
  id: string;
  person_name: string;
  global_id: string;
  from_camera: string;
  to_camera: string;
  from_location: string;
  to_location: string;
  timestamp: string;
}

export interface LogEntry {
  id: string;
  person_name: string;
  global_id: string;
  camera_id: string;
  confidence: number;
  timestamp: string;
  location: string;
  detection_status: 'detected' | 'tracking' | 'lost' | 'matched';
}

export interface User {
  uid: string;
  email: string;
  displayName: string;
  photoURL?: string;
  role: UserRole;
  policeStationId?: string;
  policeStationName?: string;
  status?: string;
}

export interface PoliceStation {
  id: string;
  name: string;
  officerName: string;
  email: string;
  phone: string;
  address: string;
  district: string;
  state: string;
  city?: string;
  stationId: string;
  status: 'pending' | 'approved' | 'rejected';
  createdAt: string;
  totalCases: number;
  resolvedCases: number;
  activeCases: number;
}

export interface PublicReport {
  id: string;
  photos: string[];
  reporterName?: string;
  reporterPhone?: string;
  location: string;
  gpsLat?: number;
  gpsLng?: number;
  notes?: string;
  status: 'submitted' | 'matching' | 'matched' | 'no-match' | 'false-report';
  matchedPersonId?: string;
  aiConfidence?: number;
  timestamp: string;
  assignedStationId?: string;
}

export interface SightingTimeline {
  id: string;
  personId: string;
  location: string;
  timestamp: string;
  source: 'camera' | 'public-report' | 'police';
  cameraId?: string;
  reportId?: string;
  notes?: string;
}

export interface NotificationSettings {
  emailAlerts: boolean;
  telegramAlerts: boolean;
  telegramBotToken: string;
  telegramChatId: string;
  alertSound: boolean;
  alertCooldown: number;
  confidenceThreshold: number;
}

export interface AppSettings {
  theme: 'dark' | 'light';
  notifications: NotificationSettings;
  cameras: Camera[];
}

export interface SystemUser {
  id: string;
  name: string;
  email: string;
  role: 'admin' | 'operator' | 'viewer';
  status: 'active' | 'inactive' | 'suspended';
  lastLogin: string;
  createdAt: string;
  avatar?: string;
}

export interface NotificationItem {
  id: string;
  type: 'alert' | 'system' | 'telegram' | 'email' | 'station-request' | 'public-report';
  title: string;
  message: string;
  severity: 'critical' | 'warning' | 'info' | 'success';
  timestamp: string;
  read: boolean;
  channel: 'in-app' | 'telegram' | 'email';
  relatedId?: string;
}

export interface ActivityLog {
  id: string;
  userId: string;
  userName: string;
  action: string;
  category: 'auth' | 'detection' | 'camera' | 'system' | 'user' | 'alert' | 'station' | 'report';
  details: string;
  ipAddress: string;
  timestamp: string;
}

export interface SystemHealthMetric {
  name: string;
  status: 'healthy' | 'degraded' | 'down';
  value: number;
  maxValue: number;
  unit: string;
  lastChecked: string;
}

export interface PersonNote {
  id: string;
  personId: string;
  author: string;
  content: string;
  timestamp: string;
}

export interface ReportDataPoint {
  label: string;
  value: number;
}

export interface DailyReport {
  date: string;
  detections: number;
  alerts: number;
  resolved: number;
  avgConfidence: number;
}
