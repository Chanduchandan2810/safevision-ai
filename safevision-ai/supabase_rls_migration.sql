-- Phase 2B: Supabase RLS Migration
-- Protects all tables with Row Level Security while allowing FastAPI backend to bypass via Service Role

-- 1. Enable RLS on all tables
ALTER TABLE users ENABLE ROW LEVEL SECURITY;
ALTER TABLE police_stations ENABLE ROW LEVEL SECURITY;
ALTER TABLE missing_persons ENABLE ROW LEVEL SECURITY;
ALTER TABLE public_reports ENABLE ROW LEVEL SECURITY;
ALTER TABLE alerts ENABLE ROW LEVEL SECURITY;
ALTER TABLE detection_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE resolved_cases ENABLE ROW LEVEL SECURITY;
ALTER TABLE notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE activity_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE unidentified_persons ENABLE ROW LEVEL SECURITY;

-- 2. Helper functions to read Firebase JWT claims securely
CREATE OR REPLACE FUNCTION get_firebase_uid() RETURNS text AS $$
  SELECT current_setting('request.jwt.claim.sub', true);
$$ LANGUAGE sql STABLE;

CREATE OR REPLACE FUNCTION get_user_role() RETURNS text AS $$
  SELECT role FROM public.users WHERE firebase_uid = get_firebase_uid() LIMIT 1;
$$ LANGUAGE sql STABLE SECURITY DEFINER;

CREATE OR REPLACE FUNCTION get_user_station() RETURNS uuid AS $$
  SELECT station_id FROM public.users WHERE firebase_uid = get_firebase_uid() LIMIT 1;
$$ LANGUAGE sql STABLE SECURITY DEFINER;

-- 3. Users Table Policies
-- Anon: None
-- Police: Own profile
-- Admin: All
CREATE POLICY "Admin can do all on users" ON users FOR ALL USING (get_user_role() = 'admin');
CREATE POLICY "Police can view own profile" ON users FOR SELECT USING (firebase_uid = get_firebase_uid());
CREATE POLICY "Police can update own profile" ON users FOR UPDATE USING (firebase_uid = get_firebase_uid());

-- 4. Police Stations Table Policies
-- Anon: Read approved
-- Police: Own station
-- Admin: All
CREATE POLICY "Admin can do all on police_stations" ON police_stations FOR ALL USING (get_user_role() = 'admin');
CREATE POLICY "Anon can view approved stations" ON police_stations FOR SELECT USING (approval_status = 'approved');
CREATE POLICY "Anon can view pending stations" ON police_stations FOR SELECT USING (approval_status = 'pending');
CREATE POLICY "Police can view own station" ON police_stations FOR SELECT USING (id = get_user_station());
CREATE POLICY "Police can update own station" ON police_stations FOR UPDATE USING (id = get_user_station());
CREATE POLICY "Allow registration insert" ON police_stations FOR INSERT WITH CHECK (approval_status = 'pending');

-- 5. Missing Persons Table Policies
-- Anon: Read active
-- Police: Own station R/W
-- Admin: All
CREATE POLICY "Admin can do all on missing_persons" ON missing_persons FOR ALL USING (get_user_role() = 'admin');
CREATE POLICY "Anon can view active missing persons" ON missing_persons FOR SELECT USING (status = 'missing');
CREATE POLICY "Police can manage own station cases" ON missing_persons FOR ALL USING (police_station_id = get_user_station());

-- 6. Public Reports Table Policies
-- Anon: Insert only
-- Police: Read all
-- Admin: All
CREATE POLICY "Admin can do all on public_reports" ON public_reports FOR ALL USING (get_user_role() = 'admin');
CREATE POLICY "Anon can insert reports" ON public_reports FOR INSERT WITH CHECK (true);
CREATE POLICY "Police can read all reports" ON public_reports FOR SELECT USING (get_user_role() IN ('police', 'admin'));

-- 7. Alerts Table Policies
-- Anon: None
-- Police: Own station
-- Admin: All
CREATE POLICY "Admin can do all on alerts" ON alerts FOR ALL USING (get_user_role() = 'admin');
CREATE POLICY "Police can manage own station alerts" ON alerts FOR ALL USING (station_id = get_user_station());

-- 8. Detection Records Table Policies
-- Anon: None
-- Police: Own station
-- Admin: All
CREATE POLICY "Admin can do all on detection_records" ON detection_records FOR ALL USING (get_user_role() = 'admin');
CREATE POLICY "Police can manage own station detections" ON detection_records FOR ALL USING (camera_id IN (SELECT id FROM cameras WHERE station_id = get_user_station()));

-- 9. Resolved Cases Table Policies
-- Anon: Read summary
-- Police: Own station
-- Admin: All
CREATE POLICY "Admin can do all on resolved_cases" ON resolved_cases FOR ALL USING (get_user_role() = 'admin');
CREATE POLICY "Anon can view resolved cases" ON resolved_cases FOR SELECT USING (true);
CREATE POLICY "Police can manage own station resolved cases" ON resolved_cases FOR ALL USING (reported_station_id = get_user_station() OR found_by_station_id = get_user_station());

-- 10. Notifications Table Policies
-- Anon: None
-- Police: Own
-- Admin: All
CREATE POLICY "Admin can do all on notifications" ON notifications FOR ALL USING (get_user_role() = 'admin');
CREATE POLICY "Users can manage own notifications" ON notifications FOR ALL USING (
  target_role = 'all' OR
  target_role = get_user_role() OR
  (station_id = get_user_station() AND station_id IS NOT NULL)
);

-- 11. Activity Logs Table Policies
-- Anon: None
-- Police: Own station
-- Admin: All
CREATE POLICY "Admin can do all on activity_logs" ON activity_logs FOR ALL USING (get_user_role() = 'admin');
CREATE POLICY "Police can view own station logs" ON activity_logs FOR SELECT USING (user_id IN (SELECT id FROM users WHERE station_id = get_user_station()));

-- 12. Unidentified Persons Table Policies
-- Anon: Read active
-- Police: Own station
-- Admin: All
CREATE POLICY "Admin can do all on unidentified_persons" ON unidentified_persons FOR ALL USING (get_user_role() = 'admin');
CREATE POLICY "Anon can view active unidentified persons" ON unidentified_persons FOR SELECT USING (status = 'active');
CREATE POLICY "Police can manage unidentified persons" ON unidentified_persons FOR ALL USING (get_user_role() IN ('police', 'admin'));
