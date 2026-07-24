'use client';

// ============================================================
// SafeVision AI — Police Add Missing Person
// ============================================================

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import AdminDashboardLayout from '@/components/layout/AdminDashboardLayout';
import PhotoUploader from '@/components/shared/PhotoUploader';
import { useAuth } from '@/context/AuthContext';
import { ArrowLeft, UserPlus, Save, AlertCircle } from 'lucide-react';

export default function PoliceAddMissingPerson() {
  const router = useRouter();
  const { user } = useAuth();
  
  const [formData, setFormData] = useState({
    name: '',
    age: '',
    gender: 'Male',
    last_seen_location: '',
    last_seen_date: '',
    description: '',
    status: 'active',
  });
  const [photos, setPhotos] = useState<File[]>([]);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    // Simulate API call
    setTimeout(() => {
      setIsSubmitting(false);
      router.push('/admin/missing-persons');
    }, 300);
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };

  return (
    <AdminDashboardLayout>
      <div className="space-y-6 max-w-4xl animate-fade-in">
        <div className="flex items-center justify-between">
          <Link href="/admin/missing-persons" className="inline-flex items-center gap-2 text-sm text-slate-400 hover:text-blue-400 transition-colors group">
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
                    <label className="block text-sm font-medium text-slate-400 mb-1.5">Full Name</label>
                    <input type="text" name="name" required value={formData.name} onChange={handleChange} className="w-full bg-[#0c1222] border border-white/10 rounded-xl px-4 py-2.5 text-white placeholder:text-slate-600 focus:border-blue-500/50 outline-none text-sm" placeholder="e.g. Rahul Sharma" />
                  </div>
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="block text-sm font-medium text-slate-400 mb-1.5">Age</label>
                      <input type="number" name="age" required value={formData.age} onChange={handleChange} className="w-full bg-[#0c1222] border border-white/10 rounded-xl px-4 py-2.5 text-white placeholder:text-slate-600 focus:border-blue-500/50 outline-none text-sm" placeholder="e.g. 24" />
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-slate-400 mb-1.5">Gender</label>
                      <select name="gender" value={formData.gender} onChange={handleChange} className="w-full bg-[#0c1222] border border-white/10 rounded-xl px-4 py-2.5 text-white focus:border-blue-500/50 outline-none text-sm">
                        <option value="Male">Male</option>
                        <option value="Female">Female</option>
                        <option value="Other">Other</option>
                      </select>
                    </div>
                  </div>
                </div>
              </div>

              {/* Sighting Information */}
              <div className="space-y-4 md:col-span-2 mt-2">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500 pb-2 border-b border-white/5">Incident Information</h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-slate-400 mb-1.5">Last Known Location</label>
                    <input type="text" name="last_seen_location" required value={formData.last_seen_location} onChange={handleChange} className="w-full bg-[#0c1222] border border-white/10 rounded-xl px-4 py-2.5 text-white placeholder:text-slate-600 focus:border-blue-500/50 outline-none text-sm" placeholder="e.g. Bandra Station, Mumbai" />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-slate-400 mb-1.5">Date & Time of Sighting</label>
                    <input type="datetime-local" name="last_seen_date" required value={formData.last_seen_date} onChange={handleChange} className="w-full bg-[#0c1222] border border-white/10 rounded-xl px-4 py-2.5 text-white focus:border-blue-500/50 outline-none text-sm" />
                  </div>
                  <div className="md:col-span-2">
                    <label className="block text-sm font-medium text-slate-400 mb-1.5">Detailed Physical Description</label>
                    <textarea name="description" required value={formData.description} onChange={handleChange} rows={4} className="w-full bg-[#0c1222] border border-white/10 rounded-xl px-4 py-3 text-white placeholder:text-slate-600 focus:border-blue-500/50 outline-none text-sm resize-none" placeholder="Height, build, clothing worn, identifying marks..." />
                  </div>
                </div>
              </div>

              {/* AI Reference Photos */}
              <div className="space-y-4 md:col-span-2 mt-2">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500 pb-2 border-b border-white/5 flex justify-between">
                  <span>AI Reference Photos</span>
                  <span className="text-blue-400 lowercase font-medium text-[10px] flex items-center gap-1"><AlertCircle className="w-3 h-3" /> Minimum 1 required for AI tracking</span>
                </h3>
                <PhotoUploader photos={photos} onPhotosChange={setPhotos} maxPhotos={5} />
              </div>

            </div>

            <div className="pt-6 border-t border-white/10 flex justify-end gap-3">
              <Link href="/admin/missing-persons" className="px-6 py-2.5 rounded-xl border border-white/10 text-slate-300 hover:bg-white/5 transition-colors font-medium text-sm">
                Cancel
              </Link>
              <button disabled={isSubmitting} type="submit" className="px-6 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white font-medium flex items-center gap-2 transition-all shadow-lg hover:shadow-blue-500/25 text-sm">
                {isSubmitting ? 'Registering Case...' : <><Save className="w-4 h-4" /> Save Profile & Init AI Tracker</>}
              </button>
            </div>
          </form>

        </div>
      </div>
    </AdminDashboardLayout>
  );
}
