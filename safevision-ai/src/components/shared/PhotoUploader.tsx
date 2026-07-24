'use client';

// ============================================================
// SafeVision AI — Photo Uploader Component
// ============================================================

import React, { useRef } from 'react';
import { Upload, X, Camera } from 'lucide-react';
import { cn } from '@/lib/utils';

interface PhotoUploaderProps {
  photos: File[];
  onPhotosChange: (photos: File[]) => void;
  maxPhotos?: number;
  className?: string;
}

export default function PhotoUploader({
  photos,
  onPhotosChange,
  maxPhotos = 5,
  className,
}: PhotoUploaderProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files) {
      const newFiles = Array.from(e.target.files);
      const combined = [...photos, ...newFiles].slice(0, maxPhotos);
      onPhotosChange(combined);
    }
    if (fileInputRef.current) {
      fileInputRef.current.value = ''; // Reset to allow same file upload if needed
    }
  };

  const removePhoto = (index: number) => {
    const newPhotos = [...photos];
    newPhotos.splice(index, 1);
    onPhotosChange(newPhotos);
  };

  return (
    <div className={cn('space-y-4', className)}>
      <div className="flex flex-wrap gap-4">
        {photos.map((photo, index) => {
          const objectUrl = URL.createObjectURL(photo);
          return (
            <div key={index} className="relative group w-24 h-24 rounded-lg overflow-hidden border border-slate-700">
              <img src={objectUrl} alt={`Upload preview ${index + 1}`} className="w-full h-full object-cover" />
              <button
                type="button"
                onClick={() => removePhoto(index)}
                className="absolute top-1 right-1 p-1 bg-black/60 hover:bg-red-500/80 text-white rounded-full opacity-0 group-hover:opacity-100 transition-all"
              >
                <X className="w-3 h-3" />
              </button>
            </div>
          );
        })}

        {photos.length < maxPhotos && (
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="w-24 h-24 rounded-lg flex flex-col items-center justify-center border-2 border-dashed border-slate-600 hover:border-cyan-500/50 hover:bg-cyan-500/5 text-slate-400 hover:text-cyan-400 transition-all"
          >
            <Upload className="w-6 h-6 mb-1" />
            <span className="text-[10px] font-medium uppercase tracking-wider">Upload</span>
          </button>
        )}
      </div>

      <input
        type="file"
        ref={fileInputRef}
        onChange={handleFileChange}
        accept="image/*"
        multiple
        className="hidden"
      />

      <div className="flex items-center gap-2 text-xs text-slate-500">
        <Camera className="w-3.5 h-3.5" />
        <p>You can upload up to {maxPhotos} photos ({photos.length}/{maxPhotos})</p>
      </div>
    </div>
  );
}
