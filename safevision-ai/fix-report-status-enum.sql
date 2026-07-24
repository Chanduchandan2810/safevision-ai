-- Update Postgres Enum for public_reports.status
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_enum WHERE enumlabel = 'matched' AND enumtypid = 'report_status'::regtype) THEN
    ALTER TYPE report_status ADD VALUE 'matched';
  END IF;
  
  IF NOT EXISTS (SELECT 1 FROM pg_enum WHERE enumlabel = 'pending' AND enumtypid = 'report_status'::regtype) THEN
    ALTER TYPE report_status ADD VALUE 'pending';
  END IF;
  
  IF NOT EXISTS (SELECT 1 FROM pg_enum WHERE enumlabel = 'reviewed' AND enumtypid = 'report_status'::regtype) THEN
    ALTER TYPE report_status ADD VALUE 'reviewed';
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_enum WHERE enumlabel = 'rejected' AND enumtypid = 'report_status'::regtype) THEN
    ALTER TYPE report_status ADD VALUE 'rejected';
  END IF;
  
EXCEPTION WHEN others THEN
  RAISE NOTICE 'Skipping - type might not be report_status or values exist';
END $$;
