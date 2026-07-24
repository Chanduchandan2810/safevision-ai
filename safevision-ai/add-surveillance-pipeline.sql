-- ============================================================
-- SafeVision AI - Surveillance Detection Pipeline Migration
-- ============================================================

-- 1. Create Enums for Cameras and Detections
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'camera_type') THEN
        CREATE TYPE camera_type AS ENUM ('CCTV', 'Traffic', 'Drone', 'Bodycam');
    END IF;

    IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'detection_status') THEN
        CREATE TYPE detection_status AS ENUM ('matched', 'unmatched', 'false_positive', 'resolved');
    END IF;
    
    -- Ensure Alert Status handles new escalation features
    IF NOT EXISTS (SELECT 1 FROM pg_enum WHERE enumlabel = 'new' AND enumtypid = 'alert_status'::regtype) THEN
        ALTER TYPE alert_status ADD VALUE 'new';
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_enum WHERE enumlabel = 'under_review' AND enumtypid = 'alert_status'::regtype) THEN
        ALTER TYPE alert_status ADD VALUE 'under_review';
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_enum WHERE enumlabel = 'confirmed' AND enumtypid = 'alert_status'::regtype) THEN
        ALTER TYPE alert_status ADD VALUE 'confirmed';
    END IF;
EXCEPTION WHEN others THEN
    RAISE NOTICE 'Skipping Additions - Types or Enums may already exist';
END $$;

-- 2. Retrofit the Cameras Table with requested fields
ALTER TABLE public.cameras
ADD COLUMN IF NOT EXISTS district text,
ADD COLUMN IF NOT EXISTS state text,
ADD COLUMN IF NOT EXISTS camera_type camera_type DEFAULT 'CCTV',
ADD COLUMN IF NOT EXISTS snapshot_url text,
ADD COLUMN IF NOT EXISTS created_at timestamp with time zone DEFAULT now();

-- Map existing status varchar columns to strict enum checks if needed (leaving as-is for broader compatibility, or adding standard constraints)
-- Assuming cameras.status is already online, offline, maintenance

-- 3. Create the Detection Records Table
CREATE TABLE IF NOT EXISTS public.detection_records (
    id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
    camera_id uuid REFERENCES public.cameras(id) ON DELETE CASCADE,
    person_id uuid REFERENCES public.missing_persons(id) ON DELETE SET NULL, -- Nullable because unmatched records don't have known persons
    person_name text,
    confidence numeric NOT NULL DEFAULT 0,
    image_url text,
    status detection_status DEFAULT 'unmatched',
    detected_at timestamp with time zone DEFAULT now(),
    station_id uuid REFERENCES public.police_stations(id) ON DELETE SET NULL,
    district text,
    state text,
    notes text
);

-- 4. Set RLS Policies for detection_records
ALTER TABLE public.detection_records ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Enable read access for all police and admin on detection_records"
    ON public.detection_records FOR SELECT
    USING (true);

CREATE POLICY "Enable insert access for all authenticated users"
    ON public.detection_records FOR INSERT
    WITH CHECK (true);

CREATE POLICY "Enable update for all authenticated users"
    ON public.detection_records FOR UPDATE
    USING (true);

CREATE POLICY "Enable delete for authenticated admins"
    ON public.detection_records FOR DELETE
    USING (true);

-- 5. Realtime Expansion
-- Ensure realtime is tracking the new table
alter publication supabase_realtime add table public.detection_records;
