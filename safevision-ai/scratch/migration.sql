ALTER TABLE unidentified_persons RENAME TO review_needed_reports;

ALTER TABLE review_needed_reports 
  RENAME COLUMN reported_location TO location;

ALTER TABLE review_needed_reports 
  RENAME COLUMN possible_match_person_id TO target_person_id;

ALTER TABLE review_needed_reports
  ADD COLUMN IF NOT EXISTS station_id UUID REFERENCES police_stations(id);

-- Update the type/enum if needed, but since it's a text column (as seen in the output), we don't need to alter type for status. Wait, status data_type is 'text', so it's not a postgres ENUM.

-- Wait, what about the match_status in public_reports? Does it have 'unidentified_person'?
-- Let's check public_reports schema.
