'use client';

// ============================================================
// SafeVision AI — Missing Person Add/Edit Form Modal
// ============================================================

import React, { useState, useEffect } from 'react';
import Modal, { FormField, FormInput, FormTextarea, FormSelect } from '@/components/shared/Modal';
import { useToast } from '@/components/shared/Toast';
import { api } from '@/services/dbOperations';
import { MissingPerson, PoliceStation } from '@/types/database.types';
import { Loader2, Save, UserPlus, Image as ImageIcon, UploadCloud, X as XIcon, Trash2 } from 'lucide-react';
import { uploadMissingPersonImage } from '@/services/storage/uploadMissingPersonImage';
import { logActivity } from '@/services/activityLogger';
import { notifyMissingPersonAdded } from '@/services/notificationService';
import { useAuth } from '@/context/AuthContext';
import { auth } from '@/lib/firebase';

interface MissingPersonFormProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess?: (record?: MissingPerson) => void;
  editData?: MissingPerson | null;
  defaultStationId?: string;
}

const initialState = {
  full_name: '',
  age: '',
  gender: 'male',
  description: '',
  last_seen_location: '',
  last_seen_date: '',
  police_station_id: '',
  status: 'missing' as 'missing' | 'found' | 'deceased',
};

export default function MissingPersonForm({ isOpen, onClose, onSuccess, editData, defaultStationId }: MissingPersonFormProps) {
  const { addToast } = useToast();
  const [form, setForm] = useState(initialState);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const { user } = useAuth();
  const [existingImages, setExistingImages] = useState<string[]>([]);
  const [newFiles, setNewFiles] = useState<File[]>([]);
  const [previews, setPreviews] = useState<string[]>([]);
  const [isDragging, setIsDragging] = useState(false);
  const [stations, setStations] = useState<PoliceStation[]>([]);

  const isEdit = !!editData;

  useEffect(() => {
    async function fetchLocalStations() {
      const res = await api.stations.get();
      if (res.data) setStations(res.data);
    }
    fetchLocalStations();
  }, []);

  useEffect(() => {
    if (editData) {
      setForm({
        full_name: editData.full_name,
        age: String(editData.age),
        gender: editData.gender,
        description: editData.description,
        last_seen_location: editData.last_seen_location,
        last_seen_date: editData.last_seen_date.split('T')[0],
        police_station_id: editData.police_station_id,
        status: editData.status as 'missing' | 'found' | 'deceased',
      });
      setExistingImages(editData.images || []);
    } else {
      setForm({ ...initialState, police_station_id: defaultStationId || '' });
      setExistingImages([]);
    }
    setNewFiles([]);
    setPreviews([]);
    setErrors({});
  }, [editData, isOpen]);

  useEffect(() => {
    return () => previews.forEach(p => URL.revokeObjectURL(p));
  }, [previews]);

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    if (e.dataTransfer.files?.length > 0) {
      addFiles(Array.from(e.dataTransfer.files));
    }
  };

  const addFiles = (files: File[]) => {
    const validFiles = files.filter(f => f.type.startsWith('image/'));
    if (!validFiles.length) return addToast('Please upload valid image files', 'error');
    
    setNewFiles(prev => [...prev, ...validFiles]);
    setPreviews(prev => [...prev, ...validFiles.map(f => URL.createObjectURL(f))]);
  };

  const removeNewFile = (index: number) => {
    setNewFiles(prev => prev.filter((_, i) => i !== index));
    setPreviews(prev => {
      URL.revokeObjectURL(prev[index]);
      return prev.filter((_, i) => i !== index);
    });
  };

  const removeExisting = (index: number) => {
    setExistingImages(prev => prev.filter((_, i) => i !== index));
  };

  function validate(): boolean {
    const newErrors: Record<string, string> = {};
    if (!form.full_name.trim()) newErrors.full_name = 'Name is required';
    if (!form.age || isNaN(Number(form.age)) || Number(form.age) < 1) newErrors.age = 'Valid age is required';
    if (!form.description.trim()) newErrors.description = 'Description is required';
    if (!form.last_seen_location.trim()) newErrors.last_seen_location = 'Location is required';
    
    if (!form.last_seen_date) {
      newErrors.last_seen_date = 'Date is required';
    } else {
      const d = new Date(form.last_seen_date);
      if (isNaN(d.getTime())) {
        newErrors.last_seen_date = 'Invalid date format';
      } else if (d.getFullYear() < 1900 || d.getFullYear() > 2100) {
        newErrors.last_seen_date = 'Please enter a valid year between 1900 and 2100';
      }
    }

    if (!form.police_station_id.trim()) {
      newErrors.police_station_id = 'Station ID is required';
    } else {
      const isUUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(form.police_station_id);
      // Let it pass if mock mode is detected (starts with ps_), otherwise enforce UUID
      if (!isUUID && !form.police_station_id.startsWith('ps_') && !form.police_station_id.startsWith('station_')) {
        newErrors.police_station_id = 'Please select a valid police station before submitting.';
      }
    }
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!validate()) {
      if (errors.police_station_id) {
         addToast('Please select a valid police station before submitting.', 'error');
         console.error('UUID validation error:', errors.police_station_id);
      }
      return;
    }

    setSaving(true);

    try {
      let finalImages = [...existingImages];

      if (newFiles.length > 0) {
        const tmpId = isEdit && editData ? editData.id : `tmp_${Date.now()}`;
        const uploadResults = await Promise.all(
          newFiles.map(file => uploadMissingPersonImage(file, tmpId))
        );
        
        // Check if any upload natively failed and blocked storage
        const failed = uploadResults.find(r => r.error);
        if (failed) {
          setSaving(false);
          return addToast(`Storage Error: ${failed.error}`, 'error');
        }

        const uploadedUrls = uploadResults.map(r => r.url).filter(Boolean) as string[];
        finalImages = [...finalImages, ...uploadedUrls];
      }

      let safeIsoDate = '';
      try {
        const d = new Date(form.last_seen_date);
        if (!isNaN(d.getTime())) {
          safeIsoDate = d.toISOString();
        } else {
          return addToast('Invalid date. Please fix before saving.', 'error');
        }
      } catch {
        return addToast('Invalid date. Please fix before saving.', 'error');
      }

      const payload = {
        full_name: form.full_name.trim(),
        age: Number(form.age),
        gender: form.gender,
        description: form.description.trim(),
        last_seen_location: form.last_seen_location.trim(),
        last_seen_date: safeIsoDate,
        police_station_id: form.police_station_id.trim(),
        status: form.status,
        images: finalImages,
      };

      let res;
      let newPersonId = '';

      if (isEdit && editData) {
        // Delegate Update to FastAPI
        const { images, ...dataWithoutImages } = payload;
        try {
          const PIPELINE_BASE = process.env.NEXT_PUBLIC_PIPELINE_URL || 'http://localhost:8000';
          const token = auth?.currentUser ? await auth.currentUser.getIdToken() : '';
          const apiRes = await fetch(`${PIPELINE_BASE}/update-person/${editData.id}`, {
            method: 'PUT',
            headers: { 
              'Content-Type': 'application/json',
              'Authorization': `Bearer ${token}`
            },
            body: JSON.stringify({ person_id: editData.id, data: dataWithoutImages, images: images })
          });
          if (!apiRes.ok) throw new Error(`FastAPI Update failed: ${apiRes.statusText}`);
          newPersonId = editData.id;
          res = { data: { ...editData, ...payload, id: editData.id }, error: null };
        } catch (error: any) {
          console.error("FastAPI Update error:", error);
          res = { data: null, error: error };
        }
      } else {
        // Create via FastAPI (handles DB insert + embedding generation)
        res = await api.missingPersons.insert(payload);
        if (res.data?.id) {
          newPersonId = res.data.id;
        }
      }

      if (res.error) {
        console.error('Operation failed:', res.error);
        throw res.error;
      }

      await logActivity({
        action: isEdit ? 'missing_person_updated' : 'missing_person_created',
        userId: user?.uid,
        targetType: 'missing_person',
        targetId: res.data?.id || 'unknown',
        details: `${isEdit ? 'Updated' : 'Registered'} missing person record for ${payload.full_name}`,
      });
      
      if (!isEdit) {
        await notifyMissingPersonAdded(payload.full_name);
      }

      addToast(isEdit ? 'Person record updated successfully' : 'Missing person case registered', 'success');
      onSuccess?.(res.data || undefined);

      onClose();
    } catch (err: any) {
      addToast(err.message || 'Failed to save record. Please try again.', 'error');
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete() {
    if (!editData || !window.confirm('Are you sure you want to permanently delete this missing person record?')) return;
    
    setDeleting(true);
    try {
      const PIPELINE_BASE = process.env.NEXT_PUBLIC_PIPELINE_URL || 'http://localhost:8000';
      const apiRes = await fetch(`${PIPELINE_BASE}/remove-person/${editData.id}`, {
        method: 'DELETE'
      });
      
      const responseData = await apiRes.json().catch(() => null);
      if (!apiRes.ok || (responseData && responseData.status === 'error')) {
        throw new Error(`Delete failed: ${responseData?.detail || apiRes.statusText}`);
      }
      
      await logActivity({
        action: 'missing_person_deleted',
        userId: user?.uid,
        targetType: 'missing_person',
        targetId: editData.id,
        details: `Deleted missing person record for ${editData.full_name}`,
      });

      addToast('Missing person record deleted securely.', 'success');
      onSuccess?.();
      onClose();
    } catch (err: any) {
      addToast(err.message || 'Failed to delete record.', 'error');
    } finally {
      setDeleting(false);
    }
  }

  const set = (key: string) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
    setForm(prev => ({ ...prev, [key]: e.target.value }));
    if (errors[key]) setErrors(prev => ({ ...prev, [key]: '' }));
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} title={isEdit ? 'Update Missing Person' : 'Register Missing Person'} subtitle="Fill out the case details below" maxWidth="xl">
      <form onSubmit={handleSubmit} className="space-y-5">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
          <FormField label="Full Name" required error={errors.full_name}>
            <FormInput value={form.full_name} onChange={set('full_name')} placeholder="Enter full name" />
          </FormField>
          <div className="grid grid-cols-2 gap-4">
            <FormField label="Age" required error={errors.age}>
              <FormInput type="number" value={form.age} onChange={set('age')} placeholder="Age" min={1} max={120} />
            </FormField>
            <FormField label="Gender">
              <FormSelect value={form.gender} onChange={set('gender')}>
                <option value="male">Male</option>
                <option value="female">Female</option>
                <option value="other">Other</option>
              </FormSelect>
            </FormField>
          </div>
        </div>

        <FormField label="Physical Description" required error={errors.description}>
          <FormTextarea value={form.description} onChange={set('description')} placeholder="Height, build, distinguishing marks, clothing last worn..." />
        </FormField>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
          <FormField label="Last Seen Location" required error={errors.last_seen_location}>
            <FormInput value={form.last_seen_location} onChange={set('last_seen_location')} placeholder="e.g. MG Road, Bengaluru" />
          </FormField>
          <FormField label="Last Seen Date" required error={errors.last_seen_date}>
            <FormInput type="date" value={form.last_seen_date} onChange={set('last_seen_date')} />
          </FormField>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
          <FormField label="Police Station" required error={errors.police_station_id}>
            <FormSelect
               value={form.police_station_id} 
               onChange={set('police_station_id')} 
               disabled={!!defaultStationId}
               className={defaultStationId ? 'opacity-50 cursor-not-allowed text-slate-400 bg-white/5' : ''}
               title={defaultStationId ? "Automatically locked to your assigned jurisdiction" : ""}
            >
              <option value="">Select a Police Station...</option>
              {stations.length > 0 ? stations.map(s => (
                 <option key={s.id} value={s.id}>{s.station_name} ({s.district || 'HQ'})</option>
              )) : (
                 <option value={defaultStationId || ''} disabled>
                   {defaultStationId ? `Station ID: ${defaultStationId}` : 'Loading stations...'}
                 </option>
              )}
            </FormSelect>
          </FormField>
          {isEdit && (
            <FormField label="Status">
              <FormSelect value={form.status} onChange={set('status')}>
                <option value="missing">Missing</option>
                <option value="found">Found</option>
                <option value="deceased">Deceased</option>
              </FormSelect>
            </FormField>
          )}
        </div>

        <FormField label="Photos & Images">
          <div 
            onDragOver={(e) => { e.preventDefault(); setIsDragging(true); }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={handleDrop}
            className={`border-2 border-dashed rounded-xl p-6 text-center transition-colors ${
              isDragging ? 'border-cyan-500 bg-cyan-500/10' : 'border-white/10 hover:border-white/20 bg-[#111827]'
            }`}
          >
            <input 
              type="file" 
              multiple 
              accept="image/*" 
              className="hidden" 
              id="image-upload" 
              onChange={(e) => e.target.files && addFiles(Array.from(e.target.files))}
            />
            <label htmlFor="image-upload" className="cursor-pointer flex flex-col items-center justify-center space-y-3">
              <div className="w-12 h-12 bg-white/5 rounded-full flex items-center justify-center">
                <UploadCloud className="w-6 h-6 text-slate-400" />
              </div>
              <p className="text-sm text-slate-400">
                <span className="text-cyan-400 hover:text-cyan-300 font-medium transition-colors">Click to upload</span> or drag and drop
              </p>
              <p className="text-xs text-slate-500">JPG, PNG, WEBP up to 5MB</p>
            </label>
          </div>

          {(existingImages.length > 0 || previews.length > 0) && (
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mt-4">
              {existingImages.map((url, i) => (
                <div key={`exist-${i}`} className="group relative aspect-square rounded-xl bg-[#0c1222] border border-white/5 overflow-hidden">
                  <img src={url} alt="Uploaded" className="object-cover w-full h-full" />
                  <div className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                    <button type="button" onClick={() => removeExisting(i)} className="bg-red-500 hover:bg-red-600 text-white p-1.5 rounded-lg transition-colors">
                      <XIcon className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
              {previews.map((url, i) => (
                <div key={`new-${i}`} className="group relative aspect-square rounded-xl bg-[#0c1222] border border-cyan-500/30 overflow-hidden shadow-[0_0_10px_rgba(6,182,212,0.1)]">
                  <img src={url} alt="Preview" className="object-cover w-full h-full" />
                  <div className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                    <button type="button" onClick={() => removeNewFile(i)} className="bg-red-500 hover:bg-red-600 text-white p-1.5 rounded-lg transition-colors">
                      <XIcon className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </FormField>

        {/* Footer */}
        <div className="flex items-center justify-between pt-4 border-t border-white/10">
          <div>
            {isEdit && (
              <button
                type="button"
                onClick={handleDelete}
                disabled={deleting || saving}
                className="px-4 py-2.5 rounded-xl bg-red-500/10 hover:bg-red-500/20 text-red-500 text-sm font-semibold flex items-center gap-2 transition-colors border border-red-500/20 disabled:opacity-50"
              >
                {deleting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Trash2 className="w-4 h-4" />}
                {deleting ? 'Deleting...' : 'Delete Case'}
              </button>
            )}
          </div>
          <div className="flex items-center gap-3">
            <button type="button" onClick={onClose} disabled={deleting || saving} className="px-5 py-2.5 rounded-xl text-sm font-medium text-slate-400 hover:text-white transition-colors disabled:opacity-50">
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving || deleting}
              className="px-6 py-2.5 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-white text-sm font-semibold flex items-center gap-2 transition-colors shadow-lg shadow-cyan-500/20 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : isEdit ? <Save className="w-4 h-4" /> : <UserPlus className="w-4 h-4" />}
              {saving ? 'Saving...' : isEdit ? 'Update Record' : 'Register Case'}
            </button>
          </div>
        </div>
      </form>
    </Modal>
  );
}
