import os
import re

def process_file(filepath, replacements):
    with open(filepath, 'r', encoding='utf-8') as f:
        content = f.read()
    
    for old, new in replacements:
        content = content.replace(old, new)
        
    with open(filepath, 'w', encoding='utf-8') as f:
        f.write(content)

# 1. admin/health/page.tsx
health_page = "src/app/admin/health/page.tsx"
health_mock_code = """
const mockSystemHealth = [
  { id: 'sys_1', name: 'API Gateway', status: 'healthy', uptime: '99.99%', lastCheck: new Date().toISOString(), type: 'infrastructure' },
  { id: 'sys_2', name: 'AI Pipeline', status: 'healthy', uptime: '99.95%', lastCheck: new Date().toISOString(), type: 'service' },
  { id: 'sys_3', name: 'Database (Supabase)', status: 'healthy', uptime: '99.99%', lastCheck: new Date().toISOString(), type: 'database' },
  { id: 'sys_4', name: 'Camera Network', status: 'degraded', uptime: '98.50%', lastCheck: new Date().toISOString(), type: 'infrastructure', message: '3 cameras offline' },
  { id: 'sys_5', name: 'Face Encoder (ArcFace)', status: 'healthy', uptime: '99.99%', lastCheck: new Date().toISOString(), type: 'model' },
];
const mockCameras = [];
"""
process_file(health_page, [
    ("import { mockSystemHealth, mockCameras } from '@/data/mock';", health_mock_code)
])

# 2. admin/reports/page.tsx
reports_page = "src/app/admin/reports/page.tsx"
reports_mock_code = """
const mockDailyReports = [
  { date: '2026-06-01', reports: 12, alerts: 3, resolved: 2 },
  { date: '2026-06-02', reports: 15, alerts: 5, resolved: 4 },
  { date: '2026-06-03', reports: 10, alerts: 2, resolved: 3 },
  { date: '2026-06-04', reports: 18, alerts: 8, resolved: 6 },
  { date: '2026-06-05', reports: 14, alerts: 4, resolved: 5 },
  { date: '2026-06-06', reports: 22, alerts: 10, resolved: 8 },
  { date: '2026-06-07', reports: 19, alerts: 7, resolved: 9 },
];
const mockAlerts = [];
const mockCameras = [];
"""
process_file(reports_page, [
    ("import { mockDailyReports, mockAlerts, mockCameras } from '@/data/mock';", reports_mock_code)
])

# 3. admin/settings/page.tsx
admin_settings_page = "src/app/admin/settings/page.tsx"
admin_settings_mock_code = "const mockCameras: any[] = [];"
process_file(admin_settings_page, [
    ("import { mockCameras } from '@/data/mock';", admin_settings_mock_code)
])

# 4. police/settings/page.tsx
police_settings_page = "src/app/police/settings/page.tsx"
police_settings_mock_code = "const mockCameras: any[] = [];"
process_file(police_settings_page, [
    ("import { mockCameras } from '@/data/mock';", police_settings_mock_code)
])

# 5. police/tracking/page.tsx
tracking_page = "src/app/police/tracking/page.tsx"
tracking_mock_code = """
const mockMovementLogs = [
  { id: 'ml_1', personId: 'mp_1', cameraId: 'cam_1', timestamp: new Date(Date.now() - 3600000).toISOString(), confidence: 98, location: 'Main Gate' }
];
"""
process_file(tracking_page, [
    ("import { mockMovementLogs } from '@/data/mock';", tracking_mock_code)
])

# 6. src/lib/firebase.ts
firebase_file = "src/lib/firebase.ts"
process_file(firebase_file, [
    ("import { mockPoliceStations } from '@/data/mock';", ""),
    ("const station = mockPoliceStations.find((s) => s.email === email);", "const station = null;"),
])

print("Mock usages mitigated.")
