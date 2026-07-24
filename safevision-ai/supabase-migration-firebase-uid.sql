-- ============================================================
-- SafeVision AI — Schema Migration: Add firebase_uid to users
-- ============================================================
-- Run this in your Supabase SQL Editor if you have an existing
-- database that was created before this column was added.
-- This is SAFE to run multiple times (idempotent).
-- ============================================================

-- Step 1: Add the firebase_uid column (nullable, unique)
ALTER TABLE users ADD COLUMN IF NOT EXISTS firebase_uid TEXT UNIQUE;

-- Step 2: Create indexes for fast lookups
CREATE INDEX IF NOT EXISTS idx_users_firebase_uid ON users(firebase_uid);
CREATE INDEX IF NOT EXISTS idx_users_email ON users(email);

-- Step 3: Seed an admin user (update the email to match your Firebase admin account)
-- Uncomment and modify the INSERT below if you need to create an admin manually:
--
-- INSERT INTO users (name, email, role, status)
-- VALUES ('Admin User', 'admin@gmail.com', 'admin', 'active')
-- ON CONFLICT (email) DO NOTHING;
