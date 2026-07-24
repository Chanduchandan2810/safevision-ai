# SafeVision AI Database Architecture

This document describes the Supabase PostgreSQL schema and how to set up the real database to integrate with the SafeVision AI platform.

## Setup Instructions

1. Create a [Supabase Project](https://supabase.com).
2. Go to the SQL Editor in your Supabase dashboard.
3. Paste and run the contents of `supabase-schema.sql` to initialize all tables and enums.
4. Copy your **Project URL** and **anon public** key into your `.env.local` file:
   ```env
   NEXT_PUBLIC_SUPABASE_URL=your-project-url
   NEXT_PUBLIC_SUPABASE_ANON_KEY=your-anon-key
   ```
5. Go to the **Storage** dashboard in Supabase and create three public buckets:
   - `missing-persons-images`
   - `public-report-uploads`
   - `camera-snapshots`

## Schema Overview

The database uses PostgreSQL Enums heavily to enforce strict data integrity that natively maps to our TypeScript interfaces (`src/types/database.types.ts`).

### Tables

* **`users`**: Defines platform users. The `id` is a UUID that will eventually map one-to-one with Firebase Authentication UUIDs in Phase 5.
* **`police_stations`**: Contains geographic and hierarchical data for police sectors. Serves as a primary foreign key `station_id` across the platform to enforce isolated visibility.
* **`missing_persons`**: The core directory tracking active cases. Includes an array of image paths linking to the `missing-persons-images` bucket.
* **`public_reports`**: Sighting submissions uploaded via the public mobile app/web portal. 
* **`cameras`**: The hardware nodes. Uses a `TEXT` primary key (e.g., `cam_001` or `192.168.1.5`) rather than a UUID for easier mapping to physical network streams.
* **`alerts`**: Generated dynamically by the AI/ML python backend. Foreign keys link the detecting `camera_id` with the identified `person_id`.
* **`notifications` & `activity_logs`**: System audit trails and broadcast alerts targeting specific user roles.

## Future: Firebase Auth & RLS (Row Level Security)

Currently, the schema disables strict RLS because our Next.js frontend is managing routing based on mocked Auth Contexts.

In **Phase 5 (Firebase Integration)**, we will safely implement Row Level Security directly in Supabase using Custom JWTs minting from Firebase:

```sql
-- Example Future RLS Policy 
ALTER TABLE police_stations ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Police can view their own station"
ON police_stations FOR SELECT
USING ( auth.uid() = id );
```
