import { supabase } from '@/lib/supabase';
import type { DetectionRecord } from '@/types/database.types';

// ============================================================
// SafeVision AI — Detection Records Supabase Service
// ============================================================
// Real Supabase CRUD for the detection_records table.
// This replaces the mock detection layer and enables the
// Python AI pipeline to write real detections.

export const detectionRecordsSupabaseService = {
  /** Get all detection records, newest first */
  get: async () => {
    if (!supabase) throw new Error('Supabase not configured');
    return await supabase
      .from('detection_records')
      .select('*')
      .order('detected_at', { ascending: false });
  },

  /** Get a single detection record by ID */
  getById: async (id: string) => {
    if (!supabase) throw new Error('Supabase not configured');
    return await supabase
      .from('detection_records')
      .select('*')
      .eq('id', id)
      .single();
  },

  /** Insert a new detection record */
  insert: async (data: Omit<DetectionRecord, 'id' | 'detected_at'>) => {
    if (!supabase) throw new Error('Supabase not configured');
    return await supabase
      .from('detection_records')
      .insert(data)
      .select()
      .single();
  },

  /** Update a detection record */
  update: async (id: string, data: Partial<DetectionRecord>) => {
    if (!supabase) throw new Error('Supabase not configured');
    return await supabase
      .from('detection_records')
      .update(data)
      .eq('id', id)
      .select()
      .single();
  },

  /** Delete a detection record */
  delete: async (id: string) => {
    if (!supabase) throw new Error('Supabase not configured');
    return await supabase
      .from('detection_records')
      .delete()
      .eq('id', id);
  },

  /** Get detections for a specific station */
  getByStation: async (stationId: string) => {
    if (!supabase) throw new Error('Supabase not configured');
    return await supabase
      .from('detection_records')
      .select('*')
      .eq('station_id', stationId)
      .order('detected_at', { ascending: false });
  },

  /** Get all matched detections */
  getMatched: async () => {
    if (!supabase) throw new Error('Supabase not configured');
    return await supabase
      .from('detection_records')
      .select('*')
      .eq('status', 'matched')
      .order('detected_at', { ascending: false });
  },

  /** Get all unmatched detections (needs review) */
  getUnmatched: async () => {
    if (!supabase) throw new Error('Supabase not configured');
    return await supabase
      .from('detection_records')
      .select('*')
      .eq('status', 'unmatched')
      .order('detected_at', { ascending: false });
  },

  /** Get detections for a specific camera */
  getByCamera: async (cameraId: string) => {
    if (!supabase) throw new Error('Supabase not configured');
    return await supabase
      .from('detection_records')
      .select('*')
      .eq('camera_id', cameraId)
      .order('detected_at', { ascending: false });
  },
};
