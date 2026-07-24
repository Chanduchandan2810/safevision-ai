-- Fix uploaded_images column type if it is currently text
ALTER TABLE public_reports
ALTER COLUMN uploaded_images TYPE text[]
USING ARRAY[uploaded_images];
