'use client';

// ============================================================
// SafeVision AI — Police Add Missing Person (Full Page Form)
// ============================================================

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import PoliceDashboardLayout from '@/components/layout/PoliceDashboardLayout';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/components/shared/Toast';
import { api } from '@/services/dbOperations';
import { PoliceStation } from '@/types/database.types';
import { uploadMissingPersonImage } from '@/services/storage/uploadMissingPersonImage';
import {
  ArrowLeft, UserPlus, Save, AlertCircle, Loader2,
  UploadCloud, X as XIcon, Image as ImageIcon
} from 'lucide-react';

export default function PoliceAddMissingPerson() {
  const router = useRouter();
  const { user } = useAuth();
  const { addToast } = useToast();

  const [formData, setFormData] = useState({
    full_name: '',
    age: '',
    gender: 'male',
    last_seen_location: '',
    last_seen_date: '',
    description: '',
    police_station_id: '',
    status: 'missing',
  });
  const [photos, setPhotos] = useState<File[]>([]);
  const [previews, setPreviews] = useState<string[]>([]);
  const [stations, setStations] = useState<PoliceStation[]>([]);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [isDragging, setIsDragging] = useState(false);

  // Load police stations from Supabase
  useEffect(() => {
    async function loadStations() {
      const res = await api.stations.get();
      if (res.data) setStations(res.data);
    }
    loadStations();
  }, []);

  // Pre-fill station if user has one assigned
  useEffect(() => {
    if (user?.policeStationId && !formData.police_station_id) {
      setFormData(prev => ({ ...prev, police_station_id: user.policeStationId || '' }));
    }
  }, [user]);

  // Cleanup blob URLs
  useEffect(() => {
    return () => previews.forEach(p => URL.revokeObjectURL(p));
  }, [previews]);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
    if (errors[name]) setErrors(prev => ({ ...prev, [name]: '' }));
  };

  const addFiles = (files: File[]) => {
    const validFiles = files.filter(f => f.type.startsWith('image/'));
    if (!validFiles.length) return addToast('Please upload valid image files', 'error');
    setPhotos(prev => [...prev, ...validFiles]);
    setPreviews(prev => [...prev, ...validFiles.map(f => URL.createObjectURL(f))]);
  };

  const removePhoto = (index: number) => {
    setPhotos(prev => prev.filter((_, i) => i !== index));
    setPreviews(prev => {
      URL.revokeObjectURL(prev[index]);
      return prev.filter((_, i) => i !== index);
    });
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    if (e.dataTransfer.files?.length > 0) {
      addFiles(Array.from(e.dataTransfer.files));
    }
  };

  function validate(): boolean {
    const newErrors: Record<string, string> = {};
    if (!formData.full_name.trim()) newErrors.full_name = 'Name is required';
    if (!formData.age || isNaN(Number(formData.age)) || Number(formData.age) < 1) newErrors.age = 'Valid age is required';
    if (!formData.description.trim()) newErrors.description = 'Description is required';
    if (!formData.last_seen_location.trim()) newErrors.last_seen_location = 'Location is required';
    if (!formData.last_seen_date) newErrors.last_seen_date = 'Date is required';
    if (!formData.police_station_id) newErrors.police_station_id = 'Please select a valid police station';
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validate()) {
      addToast('Please fix the highlighted errors before submitting.', 'error');
      return;
    }

    setIsSubmitting(true);
    try {
      // 1. Upload images to Supabase Storage
      let imageUrls: string[] = [];
      if (photos.length > 0) {
        const tmpId = `tmp_${Date.now()}`;
        const uploadResults = await Promise.all(
          photos.map(file => uploadMissingPersonImage(file, tmpId))
        );

        const failed = uploadResults.find(r => r.error);
        if (failed) {
          setIsSubmitting(false);
          return addToast(`Image upload failed: ${failed.error}`, 'error');
        }

        imageUrls = uploadResults.map(r => r.url).filter(Boolean) as string[];
      }

      // 2. Build ISO date
      let safeIsoDate = '';
      try {
        const d = new Date(formData.last_seen_date);
        if (!isNaN(d.getTime())) {
          safeIsoDate = d.toISOString();
        } else {
          setIsSubmitting(false);
          return addToast('Invalid date format. Please fix before saving.', 'error');
        }
      } catch {
        setIsSubmitting(false);
        return addToast('Invalid date format.', 'error');
      }

      // 3. Build payload
      const payload = {
        full_name: formData.full_name.trim(),
        age: Number(formData.age),
        gender: formData.gender,
        description: formData.description.trim(),
        last_seen_location: formData.last_seen_location.trim(),
        last_seen_date: safeIsoDate,
        police_station_id: formData.police_station_id,
        status: formData.status as 'missing' | 'found' | 'deceased',
        images: imageUrls,
      };

      // 4. Insert via FastAPI (handles DB insert + embedding generation)
      const res = await api.missingPersons.insert(payload);

  
      if (res.error) {
        console.error('[AddPage] Insert failed:', res.error);
        throw res.error;
      }

        addToast('Missing person case registered successfully!', 'success');
      router.push('/police/missing-persons');
    } catch (err: any) {
      console.error('[AddPage] Submit error:', err);
      addToast(err.message || 'Failed to register case. Please try again.', 'error');
    } finally {
      setIsSubmitting(false);
    }
  };

  const inputClass = "w-full bg-[#0c1222] border border-white/10 rounded-xl px-4 py-2.5 text-white placeholder:text-slate-600 focus:border-blue-500/50 focus:ring-1 focus:ring-blue-500/50 outline-none text-sm transition-all";
  const errorInputClass = "border-red-500/50 focus:border-red-500/50 focus:ring-red-500/50";
  const labelClass = "block text-sm font-medium text-slate-400 mb-1.5";

  return (
    <PoliceDashboardLayout>
      <div className="space-y-6 max-w-4xl animate-fade-in">
        <div className="flex items-center justify-between">
          <Link href="/police/missing-persons" className="inline-flex items-center gap-2 text-sm text-slate-400 hover:text-blue-400 transition-colors group">
            <ArrowLeft className="w-4 h-4 transform group-hover:-translate-x-1 transition-transform" /> Back to Database
          </Link>
        </div>

        <div className="bg-[#111827]/80 backdrop-blur-xl border border-white/5 rounded-2xl p-6 shadow-xl border-t-4 border-t-blue-500">
          <div className="mb-8 border-b border-white/10 pb-6">
            <h1 className="text-2xl font-bold text-white flex items-center gap-2">
              <UserPlus className="w-6 h-6 text-blue-400" /> Register New Case
            </h1>
            <p className="text-sm text-slate-400 mt-2">Enter details for a new missing person record. This profile will be instantly pushed to the AI matching pipeline.</p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-8">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">

              {/* Primary Details */}
              <div className="space-y-4 md:col-span-2">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500 pb-2 border-b border-white/5">Primary Subject Details</h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className={labelClass}>Full Name <span className="text-red-400">*</span></label>
                    <input type="text" name="full_name" required value={formData.full_name} onChange={handleChange} className={`${inputClass} ${errors.full_name ? errorInputClass : ''}`} placeholder="e.g. Rahul Sharma" />
                    {errors.full_name && <p className="text-xs text-red-400 mt-1">{errors.full_name}</p>}
                  </div>
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className={labelClass}>Age <span className="text-red-400">*</span></label>
                      <input type="number" name="age" required value={formData.age} onChange={handleChange} className={`${inputClass} ${errors.age ? errorInputClass : ''}`} placeholder="e.g. 24" min={1} max={120} />
                      {errors.age && <p className="text-xs text-red-400 mt-1">{errors.age}</p>}
                    </div>
                    <div>
                      <label className={labelClass}>Gender</label>
                      <select name="gender" value={formData.gender} onChange={handleChange} className={inputClass}>
                        <option value="male">Male</option>
                        <option value="female">Female</option>
                        <option value="other">Other</option>
                      </select>
                    </div>
                  </div>
                </div>
              </div>

              {/* Incident Information */}
              <div className="space-y-4 md:col-span-2 mt-2">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500 pb-2 border-b border-white/5">Incident Information</h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className={labelClass}>Last Known Location <span className="text-red-400">*</span></label>
                    <input type="text" name="last_seen_location" required value={formData.last_seen_location} onChange={handleChange} className={`${inputClass} ${errors.last_seen_location ? errorInputClass : ''}`} placeholder="e.g. Bandra Station, Mumbai" />
                    {errors.last_seen_location && <p className="text-xs text-red-400 mt-1">{errors.last_seen_location}</p>}
                  </div>
                  <div>
                    <label className={labelClass}>Date &amp; Time of Sighting <span className="text-red-400">*</span></label>
                    <input type="datetime-local" name="last_seen_date" required value={formData.last_seen_date} onChange={handleChange} className={`${inputClass} ${errors.last_seen_date ? errorInputClass : ''}`} />
                    {errors.last_seen_date && <p className="text-xs text-red-400 mt-1">{errors.last_seen_date}</p>}
                  </div>
                  <div className="md:col-span-2">
                    <label className={labelClass}>Detailed Physical Description <span className="text-red-400">*</span></label>
                    <textarea name="description" required value={formData.description} onChange={handleChange} rows={4} className={`${inputClass} resize-none ${errors.description ? errorInputClass : ''}`} placeholder="Height, build, clothing worn, identifying marks..." />
                    {errors.description && <p className="text-xs text-red-400 mt-1">{errors.description}</p>}
                  </div>
                </div>
              </div>

              {/* Police Station Selection */}
              <div className="space-y-4 md:col-span-2 mt-2">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500 pb-2 border-b border-white/5">Jurisdiction</h3>
                <div>
                  <label className={labelClass}>Assigned Police Station <span className="text-red-400">*</span></label>
                  <select
                    name="police_station_id"
                    value={formData.police_station_id}
                    onChange={handleChange}
                    className={`${inputClass} ${errors.police_station_id ? errorInputClass : ''}`}
                    disabled={!!user?.policeStationId}
                  >
                    <option value="">Select a Police Station...</option>
                    {stations.map(s => (
                      <option key={s.id} value={s.id}>{s.station_name} ({s.district || 'HQ'})</option>
                    ))}
                  </select>
                  {errors.police_station_id && <p className="text-xs text-red-400 mt-1">{errors.police_station_id}</p>}
                </div>
              </div>

              {/* AI Reference Photos */}
              <div className="space-y-4 md:col-span-2 mt-2">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500 pb-2 border-b border-white/5 flex justify-between">
                  <span>AI Reference Photos</span>
                  <span className="text-blue-400 lowercase font-medium text-[10px] flex items-center gap-1"><AlertCircle className="w-3 h-3" /> Recommended for AI tracking</span>
                </h3>

                <div
                  onDragOver={(e) => { e.preventDefault(); setIsDragging(true); }}
                  onDragLeave={() => setIsDragging(false)}
                  onDrop={handleDrop}
                  className={`border-2 border-dashed rounded-xl p-6 text-center transition-colors ${
                    isDragging ? 'border-cyan-500 bg-cyan-500/10' : 'border-white/10 hover:border-white/20 bg-[#0c1222]'
                  }`}
                >
                  <input
                    type="file"
                    multiple
                    accept="image/*"
                    className="hidden"
                    id="photo-upload"
                    onChange={(e) => e.target.files && addFiles(Array.from(e.target.files))}
                  />
                  <label htmlFor="photo-upload" className="cursor-pointer flex flex-col items-center justify-center space-y-3">
                    <div className="w-12 h-12 bg-white/5 rounded-full flex items-center justify-center">
                      <UploadCloud className="w-6 h-6 text-cyan-400" />
                    </div>
                    <div>
                      <span className="text-sm text-cyan-400 font-medium">Click to upload</span>
                      <span className="text-sm text-slate-500"> or drag and drop</span>
                    </div>
                    <span className="text-xs text-slate-600">PNG, JPG, WEBP up to 10MB each</span>
                  </label>
                </div>

                {/* Photo Preview Grid */}
                {previews.length > 0 && (
                  <div className="grid grid-cols-3 sm:grid-cols-5 gap-3 mt-4">
                    {previews.map((src, i) => (
                      <div key={i} className="relative group rounded-xl overflow-hidden border border-white/10 aspect-square">
                        <img src={src} alt="" className="w-full h-full object-cover" />
                        <button
                          type="button"
                          onClick={() => removePhoto(i)}
                          className="absolute top-1 right-1 bg-red-500/80 text-white rounded-full p-1 opacity-0 group-hover:opacity-100 transition-opacity"
                        >
                          <XIcon className="w-3 h-3" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

            </div>

            <div className="pt-6 border-t border-white/10 flex justify-end gap-3">
              <Link href="/police/missing-persons" className="px-6 py-2.5 rounded-xl border border-white/10 text-slate-300 hover:bg-white/5 transition-colors font-medium text-sm">
                Cancel
              </Link>
              <button disabled={isSubmitting} type="submit" className="px-6 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white font-medium flex items-center gap-2 transition-all shadow-lg hover:shadow-blue-500/25 text-sm">
                {isSubmitting ? (
                  <><Loader2 className="w-4 h-4 animate-spin" /> Registering Case...</>
                ) : (
                  <><Save className="w-4 h-4" /> Save Profile &amp; Init AI Tracker</>
                )}
              </button>
            </div>
          </form>
        </div>
      </div>
    </PoliceDashboardLayout>
  );
}
