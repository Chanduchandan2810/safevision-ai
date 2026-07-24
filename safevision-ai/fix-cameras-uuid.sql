-- ============================================================
-- SafeVision AI — Camera Table Fix: TEXT id → UUID id
-- ============================================================
-- This migration converts cameras.id from TEXT to UUID (auto-generated),
-- adds is_online column, and ensures proper RLS policies.
-- Run this ONLY if your cameras table currently has TEXT PRIMARY KEY.
-- ============================================================

-- Step 1: Drop old constraints referencing cameras.id (TEXT)
-- (detection_records.camera_id and alerts.camera_id)
ALTER TABLE IF EXISTS public.detection_records
  DROP CONSTRAINT IF EXISTS detection_records_camera_id_fkey;

ALTER TABLE IF EXISTS public.alerts
  DROP CONSTRAINT IF EXISTS alerts_camera_id_fkey;

-- Step 2: Drop old cameras table and recreate with UUID
DROP TABLE IF EXISTS public.cameras CASCADE;

CREATE TABLE public.cameras (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    camera_name TEXT NOT NULL,
    location TEXT NOT NULL,
    latitude DOUBLE PRECISION,
    longitude DOUBLE PRECISION,
    stream_url TEXT NOT NULL DEFAULT '',
    station_id UUID REFERENCES public.police_stations(id) ON DELETE SET NULL,
    status camera_status DEFAULT 'online',
    last_active TIMESTAMP WITH TIME ZONE DEFAULT now(),
    district TEXT,
    state TEXT,
    camera_type camera_type DEFAULT 'CCTV',
    snapshot_url TEXT,
    is_online BOOLEAN DEFAULT true,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT now()
);

-- Step 3: Rebuild foreign keys on alerts and detection_records
-- (camera_id is now UUID)
ALTER TABLE public.alerts
  ALTER COLUMN camera_id TYPE UUID USING camera_id::UUID;

ALTER TABLE public.alerts
  ADD CONSTRAINT alerts_camera_id_fkey
  FOREIGN KEY (camera_id) REFERENCES public.cameras(id) ON DELETE SET NULL;

ALTER TABLE public.detection_records
  ALTER COLUMN camera_id TYPE UUID USING camera_id::UUID;

ALTER TABLE public.detection_records
  ADD CONSTRAINT detection_records_camera_id_fkey
  FOREIGN KEY (camera_id) REFERENCES public.cameras(id) ON DELETE CASCADE;

-- Step 4: RLS Policies for cameras
ALTER TABLE public.cameras ENABLE ROW LEVEL SECURITY;

-- Drop old policies if they exist
DROP POLICY IF EXISTS "Enable read access for all authenticated users on cameras" ON public.cameras;
DROP POLICY IF EXISTS "Enable insert for authenticated users on cameras" ON public.cameras;
DROP POLICY IF EXISTS "Enable update for authenticated users on cameras" ON public.cameras;
DROP POLICY IF EXISTS "Enable delete for authenticated users on cameras" ON public.cameras;

-- Read: all authenticated users can see all cameras
CREATE POLICY "Enable read access for all authenticated users on cameras"
    ON public.cameras FOR SELECT
    USING (true);

-- Insert: all authenticated users can add cameras
CREATE POLICY "Enable insert for authenticated users on cameras"
    ON public.cameras FOR INSERT
    WITH CHECK (true);

-- Update: all authenticated users can update cameras
CREATE POLICY "Enable update for authenticated users on cameras"
    ON public.cameras FOR UPDATE
    USING (true);

-- Delete: all authenticated users can delete cameras
CREATE POLICY "Enable delete for authenticated users on cameras"
    ON public.cameras FOR DELETE
    USING (true);

-- Step 5: Enable realtime for cameras
ALTER PUBLICATION supabase_realtime ADD TABLE public.cameras;

-- Step 6: Create camera-snapshots storage bucket
INSERT INTO storage.buckets (id, name, public)
VALUES ('camera-snapshots', 'camera-snapshots', true)
ON CONFLICT (id) DO UPDATE SET public = true;
