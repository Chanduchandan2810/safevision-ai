'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { Camera, MapPin, UploadCloud, UserPlus, XIcon, Loader2, Info } from 'lucide-react';
import { FormField, FormInput, FormTextarea } from '@/components/shared/Modal';
import { submitPublicReport } from '@/services/workflows/publicReportFlow';
import { useToast } from '@/components/shared/Toast';

export default function PublicReportPage() {
  const { addToast } = useToast();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSuccess, setIsSuccess] = useState(false);

  // Form State
  const [form, setForm] = useState({
    reporter_name: '',
    reporter_phone: '',
    reporter_email: '',
    report_location: '',
    report_time: '',
    notes: '',
  });

  // Image State
  const [files, setFiles] = useState<File[]>([]);
  const [previews, setPreviews] = useState<string[]>([]);
  const [isDragging, setIsDragging] = useState(false);

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  };
  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
  };
  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    if (e.dataTransfer.files) {
      addFiles(Array.from(e.dataTransfer.files));
    }
  };

  const addFiles = (newFiles: File[]) => {
    if (files.length + newFiles.length > 3) {
      addToast('You can upload a maximum of 3 images.', 'error');
      return;
    }
    setFiles(prev => [...prev, ...newFiles]);
    setPreviews(prev => [...prev, ...newFiles.map(f => URL.createObjectURL(f))]);
  };

  const removeFile = (idx: number) => {
    setFiles(prev => prev.filter((_, i) => i !== idx));
    setPreviews(prev => {
      const p = [...prev];
      URL.revokeObjectURL(p[idx]);
      p.splice(idx, 1);
      return p;
    });
  };

  const set = (key: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    setForm(prev => ({ ...prev, [key]: e.target.value }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!form.report_location.trim()) return addToast('Please provide a location.', 'error');
    if (!form.report_time.trim()) return addToast('Please specify when you saw the person.', 'error');
    if (files.length === 0) return addToast('Please upload at least one photo.', 'error');

    setIsSubmitting(true);
    
    // In a real app we'd trigger a reverse geocode for gps_lat/lng or ask for browser location.
    // We'll leave them undefined for now or mock them.
    const payload = {
      ...form,
      nearest_station_id: 'ps_001', // Default routing for public reports
    };

    const res = await submitPublicReport(payload, files);

    if (res.success) {
      setIsSuccess(true);
      addToast('Report submitted successfully! Thank you for your vigilant help.', 'success');
    } else {
      addToast(res.error || 'Failed to submit the report', 'error');
    }
    
    setIsSubmitting(false);
  };

  if (isSuccess) {
    return (
      <div className="min-h-screen bg-[#0a0f1c] flex items-center justify-center p-6 text-center">
        <div className="max-w-md bg-[#111827] border border-cyan-500/30 rounded-2xl p-8 shadow-[0_0_40px_rgba(6,182,212,0.1)]">
          <div className="w-16 h-16 bg-cyan-500/20 rounded-full flex items-center justify-center mx-auto mb-6 border border-cyan-500/30">
             <UserPlus className="w-8 h-8 text-cyan-400" />
          </div>
          <h1 className="text-2xl font-bold text-white mb-3">Report Submitted</h1>
          <p className="text-slate-400 mb-8">
            Thank you for submitting this sightings report. Our AI will analyze the images, and the appropriate police department has been notified.
          </p>
          <Link href="/">
             <button className="px-6 py-2.5 rounded-xl bg-white/5 hover:bg-white/10 text-white font-medium border border-white/10 transition-colors">
               Return Home
             </button>
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#0a0f1c] text-white flex flex-col items-center p-6 relative sm:py-16">
      
      {/* Background Ornaments */}
      <div className="fixed top-0 left-0 w-full h-[50vh] bg-gradient-to-b from-cyan-900/20 to-transparent pointer-events-none" />

      <div className="w-full max-w-2xl relative z-10">
        
        <Link href="/" className="inline-block text-cyan-400 hover:text-cyan-300 font-medium mb-8 tabular-nums tracking-wide text-sm transition-colors">
           &larr; Back to SafeVision
        </Link>
        
        <div className="mb-10">
          <h1 className="text-4xl sm:text-5xl font-extrabold tracking-tight mb-4 flex items-center gap-4">
             <Camera className="w-10 h-10 text-cyan-400" /> Report a Sighting
          </h1>
          <p className="text-slate-400 text-lg">
             Have you spotted someone who matches a missing person description? Submit a tip below. Our AI systems will analyze any images uploaded immediately.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="bg-[#111827]/80 backdrop-blur-xl border border-white/10 p-6 sm:p-10 rounded-3xl shadow-xl space-y-8">
          
          {/* Section: Upload */}
          <div className="space-y-4">
            <h2 className="text-lg font-bold text-white flex items-center gap-2">
              <span className="w-6 h-6 rounded-full bg-cyan-500/20 text-cyan-400 flex items-center justify-center text-xs border border-cyan-500/30">1</span>
              Upload Images <span className="text-red-400">*</span>
            </h2>
            <p className="text-sm text-slate-400">Clear photos of the person's face give the highest chance of a match.</p>
            
            <div 
              onDragOver={handleDragOver}
              onDragLeave={handleDragLeave}
              onDrop={handleDrop}
              className={`border-2 border-dashed rounded-2xl p-8 text-center transition-colors ${
                isDragging ? 'border-cyan-500 bg-cyan-500/10' : 'border-white/10 hover:border-white/20 bg-black/20'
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
              <label htmlFor="image-upload" className="cursor-pointer flex flex-col items-center justify-center space-y-4">
                <div className="w-14 h-14 bg-white/5 rounded-full flex items-center justify-center border border-white/5 shadow-inner">
                  <UploadCloud className="w-7 h-7 text-slate-400" />
                </div>
                <div>
                  <p className="text-slate-300 font-medium text-lg mb-1">
                    <span className="text-cyan-400 hover:text-cyan-300 transition-colors">Click to upload</span> or drag and drop
                  </p>
                  <p className="text-sm text-slate-500">JPG, PNG, WEBP (Max 3 files)</p>
                </div>
              </label>
            </div>

            {previews.length > 0 && (
              <div className="grid grid-cols-3 gap-4 mt-4">
                {previews.map((url, i) => (
                  <div key={i} className="group relative aspect-square rounded-xl bg-black border border-white/10 overflow-hidden shadow-lg">
                    <img src={url} alt="Preview" className="object-cover w-full h-full" />
                    <div className="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                      <button type="button" onClick={() => removeFile(i)} className="bg-red-500 hover:bg-red-600 text-white p-2 rounded-lg transition-transform hover:scale-105">
                        <XIcon className="w-5 h-5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <hr className="border-white/5" />

          {/* Section: Sighting Details */}
          <div className="space-y-6">
            <h2 className="text-lg font-bold text-white flex items-center gap-2">
              <span className="w-6 h-6 rounded-full bg-cyan-500/20 text-cyan-400 flex items-center justify-center text-xs border border-cyan-500/30">2</span>
              Sighting Details
            </h2>
            
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
              <FormField label="Where did you see them?" required>
                <div className="relative">
                  <FormInput value={form.report_location} onChange={set('report_location')} placeholder="Landmarks, exact street..." className="pl-10" />
                  <MapPin className="w-4 h-4 text-slate-500 absolute left-3.5 top-3" />
                </div>
              </FormField>
              <FormField label="When did you see them?" required>
                <FormInput type="datetime-local" value={form.report_time} onChange={set('report_time')} />
              </FormField>
            </div>

            <FormField label="Additional Details" required>
              <FormTextarea value={form.notes} onChange={set('notes')} placeholder="What were they wearing? Did they seem distressed? Any distinguishing features?" rows={4} />
            </FormField>
          </div>

          <hr className="border-white/5" />

          {/* Section: Contact Info */}
          <div className="space-y-6">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold text-white flex items-center gap-2">
                <span className="w-6 h-6 rounded-full bg-cyan-500/20 text-cyan-400 flex items-center justify-center text-xs border border-cyan-500/30">3</span>
                Your Information <span className="text-slate-400 font-normal text-sm ml-2">(Optional)</span>
              </h2>
            </div>
            
            <div className="bg-blue-500/10 border border-blue-500/20 rounded-xl p-4 flex gap-3 text-sm text-blue-200">
               <Info className="w-5 h-5 flex-shrink-0 text-blue-400" />
               <p>Your contact details help police follow up if they need more accurate information regarding this finding. You can remain completely anonymous if preferred.</p>
            </div>

            <FormField label="Full Name">
              <FormInput value={form.reporter_name} onChange={set('reporter_name')} placeholder="John Doe" />
            </FormField>
            
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
              <FormField label="Phone Number">
                <FormInput type="tel" value={form.reporter_phone} onChange={set('reporter_phone')} placeholder="+1 (555) 000-0000" />
              </FormField>
              <FormField label="Email Address">
                <FormInput type="email" value={form.reporter_email} onChange={set('reporter_email')} placeholder="john@example.com" />
              </FormField>
            </div>
          </div>

          {/* Submit Action */}
          <div className="pt-6">
            <button
              type="submit"
              disabled={isSubmitting}
              className="w-full py-4 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-white font-bold text-lg flex items-center justify-center gap-2 transition-all shadow-[0_0_20px_rgba(6,182,212,0.3)] hover:shadow-[0_0_30px_rgba(6,182,212,0.5)] disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="w-6 h-6 animate-spin" />
                  Processing Match & Submitting...
                </>
              ) : (
                'Submit Sighting Report'
              )}
            </button>
            <p className="text-center text-slate-500 text-xs mt-4">
              All data transmitted through SafeVision is encrypted and securely sent to law enforcement.
            </p>
          </div>

        </form>
      </div>
    </div>
  );
}
