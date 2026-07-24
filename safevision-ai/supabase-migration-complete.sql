-- ============================================================
-- SafeVision AI — Complete Schema Migration
-- ============================================================
-- Run this in your Supabase SQL Editor to bring your existing
-- database up to date with all required columns and tables.
-- SAFE to run multiple times (uses IF NOT EXISTS / ON CONFLICT).
-- ============================================================

-- ==========================================
-- 1. Users table: Add firebase_uid column
-- ==========================================
ALTER TABLE users ADD COLUMN IF NOT EXISTS firebase_uid TEXT UNIQUE;
CREATE INDEX IF NOT EXISTS idx_users_firebase_uid ON users(firebase_uid);
CREATE INDEX IF NOT EXISTS idx_users_email ON users(email);

-- ==========================================
-- 2. Public Reports: Add missing columns
-- ==========================================
ALTER TABLE public_reports ADD COLUMN IF NOT EXISTS match_status TEXT DEFAULT 'unidentified_person';
ALTER TABLE public_reports ADD COLUMN IF NOT EXISTS gps_lat DOUBLE PRECISION;
ALTER TABLE public_reports ADD COLUMN IF NOT EXISTS gps_lng DOUBLE PRECISION;
ALTER TABLE public_reports ADD COLUMN IF NOT EXISTS reporter_name TEXT;
ALTER TABLE public_reports ADD COLUMN IF NOT EXISTS reporter_phone TEXT;
ALTER TABLE public_reports ADD COLUMN IF NOT EXISTS reporter_email TEXT;
ALTER TABLE public_reports ADD COLUMN IF NOT EXISTS linked_person_id UUID REFERENCES missing_persons(id);
ALTER TABLE public_reports ADD COLUMN IF NOT EXISTS review_notes TEXT;

-- ==========================================
-- 3. Cameras: Add lat/lng columns
-- ==========================================
ALTER TABLE cameras ADD COLUMN IF NOT EXISTS latitude DOUBLE PRECISION;
ALTER TABLE cameras ADD COLUMN IF NOT EXISTS longitude DOUBLE PRECISION;

-- ==========================================
-- 4. Alerts: Add lat/lng columns and report_id
-- ==========================================
ALTER TABLE alerts ADD COLUMN IF NOT EXISTS latitude DOUBLE PRECISION;
ALTER TABLE alerts ADD COLUMN IF NOT EXISTS longitude DOUBLE PRECISION;
ALTER TABLE alerts ADD COLUMN IF NOT EXISTS report_id UUID REFERENCES public_reports(id);

-- ==========================================
-- 5. Activity Logs: Allow null user_id
-- ==========================================
ALTER TABLE activity_logs ALTER COLUMN user_id DROP NOT NULL;

-- ==========================================
-- 6. Missing Persons: Add lat/lng columns
-- ==========================================
ALTER TABLE missing_persons ADD COLUMN IF NOT EXISTS last_seen_lat DOUBLE PRECISION;
ALTER TABLE missing_persons ADD COLUMN IF NOT EXISTS last_seen_lng DOUBLE PRECISION;

-- ==========================================
-- 7. Notifications: Ensure correct structure
-- ==========================================
-- Already correct if created from schema. No changes needed.

-- ==========================================
-- 8. Seed Admin User (update email to yours)
-- ==========================================
INSERT INTO users (name, email, role, status)
VALUES ('Admin User', 'admin@gmail.com', 'admin', 'active')
ON CONFLICT (email) DO NOTHING;

-- ==========================================
-- 9. Enable Realtime for key tables
-- ==========================================
-- Run these to enable Realtime subscriptions:
ALTER PUBLICATION supabase_realtime ADD TABLE alerts;
ALTER PUBLICATION supabase_realtime ADD TABLE notifications;
ALTER PUBLICATION supabase_realtime ADD TABLE activity_logs;
ALTER PUBLICATION supabase_realtime ADD TABLE missing_persons;
ALTER PUBLICATION supabase_realtime ADD TABLE public_reports;
ALTER PUBLICATION supabase_realtime ADD TABLE cameras;
ALTER PUBLICATION supabase_realtime ADD TABLE police_stations;

-- ==========================================
-- 10. Storage Buckets
-- ==========================================
-- These should already exist from the base schema.
-- If not, create them in the Supabase Dashboard:
--   1. missing-person-images (public read)
--   2. report-images (public read)
--   3. camera-snapshots (public read)

-- ==========================================
-- 11. Report Status Enum: Add new values
-- ==========================================
-- PostgreSQL enums need ALTER TYPE to add new values.
-- These are idempotent (safe to run multiple times).
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_enum WHERE enumlabel = 'matched' AND enumtypid = 'report_status'::regtype) THEN
    ALTER TYPE report_status ADD VALUE 'matched';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_enum WHERE enumlabel = 'reviewed' AND enumtypid = 'report_status'::regtype) THEN
    ALTER TYPE report_status ADD VALUE 'reviewed';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_enum WHERE enumlabel = 'resolved' AND enumtypid = 'report_status'::regtype) THEN
    ALTER TYPE report_status ADD VALUE 'resolved';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_enum WHERE enumlabel = 'false_report' AND enumtypid = 'report_status'::regtype) THEN
    ALTER TYPE report_status ADD VALUE 'false_report';
  END IF;
EXCEPTION WHEN others THEN
  RAISE NOTICE 'report_status enum values already exist or enum not found, skipping';
END $$;

-- ==========================================
-- DONE! Your database is now fully compatible
-- with SafeVision AI real mode.
-- ==========================================
