-- =========================================================================================
-- SAFEVISION AI — SUPABASE POSTGRES SCHEMA DEFINITION
-- =========================================================================================

-- ENUMS (Strict Type Checking)
CREATE TYPE user_role AS ENUM ('admin', 'police', 'public');
CREATE TYPE user_status AS ENUM ('active', 'inactive', 'suspended');
CREATE TYPE approval_status AS ENUM ('pending', 'approved', 'rejected');
CREATE TYPE person_status AS ENUM ('missing', 'found', 'deceased');
CREATE TYPE report_status AS ENUM ('pending', 'matched', 'reviewed', 'resolved', 'rejected', 'false_report');
CREATE TYPE alert_status AS ENUM ('active', 'investigating', 'solved', 'false_alarm');
CREATE TYPE camera_status AS ENUM ('online', 'offline', 'maintenance');
CREATE TYPE notification_type AS ENUM ('alert', 'system', 'message');

-- ==========================================
-- TABLES
-- ==========================================

-- USERS (Firebase Binding Ready via 'firebase_uid' mapping)
CREATE TABLE users (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    name TEXT NOT NULL,
    email TEXT UNIQUE NOT NULL,
    role user_role DEFAULT 'public',
    station_id UUID, -- Nullable for public/admins
    status user_status DEFAULT 'active',
    firebase_uid TEXT UNIQUE, -- Maps to Firebase Auth UID
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- Index for fast Firebase UID lookups during login
CREATE INDEX IF NOT EXISTS idx_users_firebase_uid ON users(firebase_uid);
CREATE INDEX IF NOT EXISTS idx_users_email ON users(email);

-- POLICE STATIONS
CREATE TABLE police_stations (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    station_name TEXT NOT NULL,
    officer_name TEXT NOT NULL,
    email TEXT NOT NULL,
    phone TEXT NOT NULL,
    address TEXT NOT NULL,
    district TEXT NOT NULL,
    state TEXT NOT NULL,
    approval_status approval_status DEFAULT 'pending',
    performance_score INTEGER DEFAULT 0,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- MISSING PERSONS
CREATE TABLE missing_persons (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    full_name TEXT NOT NULL,
    age INTEGER,
    gender TEXT,
    description TEXT,
    last_seen_location TEXT,
    last_seen_date TIMESTAMP WITH TIME ZONE,
    police_station_id UUID REFERENCES police_stations(id),
    status person_status DEFAULT 'missing',
    images TEXT[], -- Storage bucket URLs
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- PUBLIC REPORTS
CREATE TABLE public_reports (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    uploaded_images TEXT[], -- Storage bucket URLs
    detected_person_id UUID REFERENCES missing_persons(id),
    ai_confidence INTEGER,
    match_status TEXT DEFAULT 'unidentified_person', -- 'matched', 'review_needed', 'unidentified_person'
    report_location TEXT NOT NULL,
    gps_lat DOUBLE PRECISION,
    gps_lng DOUBLE PRECISION,
    report_time TIMESTAMP WITH TIME ZONE,
    notes TEXT,
    reporter_name TEXT,
    reporter_phone TEXT,
    reporter_email TEXT,
    nearest_station_id UUID REFERENCES police_stations(id),
    linked_person_id UUID REFERENCES missing_persons(id), -- Manual linking
    review_notes TEXT,
    status report_status DEFAULT 'pending',
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- CAMERAS (Nodes)
CREATE TABLE cameras (
    id TEXT PRIMARY KEY, -- Using TEXT to support formats like 'cam_001'
    camera_name TEXT NOT NULL,
    location TEXT NOT NULL,
    latitude DOUBLE PRECISION,
    longitude DOUBLE PRECISION,
    stream_url TEXT NOT NULL,
    station_id UUID REFERENCES police_stations(id),
    status camera_status DEFAULT 'offline',
    last_active TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now())
);

-- ALERTS
CREATE TABLE alerts (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    person_id UUID REFERENCES missing_persons(id),
    person_name TEXT NOT NULL,
    confidence INTEGER,
    camera_id TEXT REFERENCES cameras(id),
    station_id UUID REFERENCES police_stations(id),
    location TEXT NOT NULL,
    latitude DOUBLE PRECISION,
    longitude DOUBLE PRECISION,
    image_url TEXT, -- Storage bucket URL for the snapshot event
    report_id UUID REFERENCES public_reports(id),
    status alert_status DEFAULT 'active',
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- NOTIFICATIONS
CREATE TABLE notifications (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    title TEXT NOT NULL,
    message TEXT NOT NULL,
    type notification_type NOT NULL,
    target_role TEXT NOT NULL, -- 'admin', 'police', 'public', or 'all'
    is_read BOOLEAN DEFAULT false,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- ACTIVITY LOGS
CREATE TABLE activity_logs (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID REFERENCES users(id) ON DELETE SET NULL, -- Nullable for system-level logs
    action TEXT NOT NULL,
    target_type TEXT NOT NULL,
    target_id TEXT NOT NULL,
    details TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- ==========================================
-- STORAGE BUCKETS & POLICIES
-- ==========================================

-- 1. Create the 'missing-person-images' bucket if it doesn't exist
INSERT INTO storage.buckets (id, name, public)
VALUES ('missing-person-images', 'missing-person-images', true)
ON CONFLICT (id) DO UPDATE SET public = true;

-- Enable RLS on storage.objects
alter table storage.objects enable row level security;

-- Remove old conflicting policies
drop policy if exists "Public can view missing person images" on storage.objects;
drop policy if exists "Authenticated users can upload missing person images" on storage.objects;
drop policy if exists "Authenticated users can update missing person images" on storage.objects;
drop policy if exists "Authenticated users can delete missing person images" on storage.objects;

-- Public read access
create policy "Public can view missing person images"
on storage.objects
for select
using (bucket_id = 'missing-person-images');

-- Authenticated upload access
create policy "Authenticated users can upload missing person images"
on storage.objects
for insert
to authenticated
with check (
  bucket_id = 'missing-person-images'
);

-- Authenticated update access
create policy "Authenticated users can update missing person images"
on storage.objects
for update
to authenticated
using (
  bucket_id = 'missing-person-images'
);

-- Authenticated delete access
create policy "Authenticated users can delete missing person images"
on storage.objects
for delete
to authenticated
using (
  bucket_id = 'missing-person-images'
);

-- Note: Other Buckets (public-report-uploads, camera-snapshots) must be similarly created in Supabase Studio.
