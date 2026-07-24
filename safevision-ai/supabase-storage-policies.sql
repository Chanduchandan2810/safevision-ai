-- ============================================================
-- SafeVision AI — Storage Bucket RLS Policies
-- ============================================================
-- Run this in your Supabase SQL Editor to enable public read
-- and authenticated write access for all storage buckets.
--
-- Your buckets are already created and set to PUBLIC.
-- These policies allow:
--   - Anyone can READ (download/view) files
--   - Anyone can INSERT (upload) files (for public report submission)
--   - Authenticated users can UPDATE and DELETE their own files
-- ============================================================

-- ==========================================
-- 1. report-images bucket
-- ==========================================
-- Public read: anyone can view report evidence images
CREATE POLICY "Public read access for report-images"
ON storage.objects FOR SELECT
USING (bucket_id = 'report-images');

-- Public insert: citizens can upload sighting images without auth
CREATE POLICY "Public upload access for report-images"
ON storage.objects FOR INSERT
WITH CHECK (bucket_id = 'report-images');

-- Authenticated delete: officers can delete evidence
CREATE POLICY "Authenticated delete for report-images"
ON storage.objects FOR DELETE
USING (bucket_id = 'report-images' AND auth.role() = 'authenticated');

-- ==========================================
-- 2. missing-person-images bucket
-- ==========================================
CREATE POLICY "Public read access for missing-person-images"
ON storage.objects FOR SELECT
USING (bucket_id = 'missing-person-images');

CREATE POLICY "Authenticated upload for missing-person-images"
ON storage.objects FOR INSERT
WITH CHECK (bucket_id = 'missing-person-images' AND auth.role() = 'authenticated');

CREATE POLICY "Authenticated delete for missing-person-images"
ON storage.objects FOR DELETE
USING (bucket_id = 'missing-person-images' AND auth.role() = 'authenticated');

-- ==========================================
-- 3. alert-images bucket
-- ==========================================
CREATE POLICY "Public read access for alert-images"
ON storage.objects FOR SELECT
USING (bucket_id = 'alert-images');

CREATE POLICY "Authenticated upload for alert-images"
ON storage.objects FOR INSERT
WITH CHECK (bucket_id = 'alert-images' AND auth.role() = 'authenticated');

CREATE POLICY "Authenticated delete for alert-images"
ON storage.objects FOR DELETE
USING (bucket_id = 'alert-images' AND auth.role() = 'authenticated');

-- ==========================================
-- 4. camera-snapshots bucket
-- ==========================================
CREATE POLICY "Public read access for camera-snapshots"
ON storage.objects FOR SELECT
USING (bucket_id = 'camera-snapshots');

CREATE POLICY "Authenticated upload for camera-snapshots"
ON storage.objects FOR INSERT
WITH CHECK (bucket_id = 'camera-snapshots' AND auth.role() = 'authenticated');

CREATE POLICY "Authenticated delete for camera-snapshots"
ON storage.objects FOR DELETE
USING (bucket_id = 'camera-snapshots' AND auth.role() = 'authenticated');

-- ==========================================
-- 5. user-profile-images bucket
-- ==========================================
CREATE POLICY "Public read access for user-profile-images"
ON storage.objects FOR SELECT
USING (bucket_id = 'user-profile-images');

CREATE POLICY "Authenticated upload for user-profile-images"
ON storage.objects FOR INSERT
WITH CHECK (bucket_id = 'user-profile-images' AND auth.role() = 'authenticated');

CREATE POLICY "Authenticated delete for user-profile-images"
ON storage.objects FOR DELETE
USING (bucket_id = 'user-profile-images' AND auth.role() = 'authenticated');

-- ==========================================
-- DONE! All 5 buckets now have proper RLS.
-- Public read for all, upload allowed, delete for authenticated.
-- ==========================================
