'use client';

// ============================================================
// SafeVision AI — Multi Image Uploader (with Preview, Progress, Remove)
// ============================================================

import React, { useState, useCallback } from 'react';
import { X, Upload, CheckCircle, Loader2, AlertCircle, Image as ImageIcon } from 'lucide-react';
import { cn } from '@/lib/utils';
import DragAndDropUploadZone from './DragAndDropUploadZone';
import UploadProgressBar from './UploadProgressBar';

interface ImageEntry {
  id: string;
  file: File;
  previewUrl: string;
  status: 'pending' | 'uploading' | 'done' | 'error';
  progress: number;
  uploadedUrl?: string;
  error?: string;
}

interface MultiImageUploaderProps {
  onUpload: (file: File, onProgress: (p: { percent: number }) => void) => Promise<{ url: string; error: string | null }>;
  onImagesChange?: (urls: string[]) => void;
  maxImages?: number;
  className?: string;
  label?: string;
}

export default function MultiImageUploader({
  onUpload,
  onImagesChange,
  maxImages = 5,
  className,
  label = 'Upload Images',
}: MultiImageUploaderProps) {
  const [images, setImages] = useState<ImageEntry[]>([]);

  const addFiles = useCallback(async (files: File[]) => {
    const newEntries: ImageEntry[] = files.slice(0, maxImages - images.length).map(file => ({
      id: `img_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      file,
      previewUrl: URL.createObjectURL(file),
      status: 'pending' as const,
      progress: 0,
    }));

    const merged = [...images, ...newEntries];
    setImages(merged);

    // Auto-upload each file
    for (const entry of newEntries) {
      setImages(prev => prev.map(e => e.id === entry.id ? { ...e, status: 'uploading' } : e));

      try {
        const result = await onUpload(entry.file, (p) => {
          setImages(prev => prev.map(e => e.id === entry.id ? { ...e, progress: p.percent } : e));
        });

        if (result.error) {
          setImages(prev => prev.map(e => e.id === entry.id ? { ...e, status: 'error', error: result.error! } : e));
        } else {
          setImages(prev => {
            const updated = prev.map(e => e.id === entry.id ? { ...e, status: 'done' as const, progress: 100, uploadedUrl: result.url } : e);
            if (onImagesChange) {
              onImagesChange(updated.filter(e => e.uploadedUrl).map(e => e.uploadedUrl!));
            }
            return updated;
          });
        }
      } catch (err: any) {
        setImages(prev => prev.map(e => e.id === entry.id ? { ...e, status: 'error', error: err.message } : e));
      }
    }
  }, [images, maxImages, onUpload, onImagesChange]);

  const removeImage = useCallback((id: string) => {
    setImages(prev => {
      const updated = prev.filter(e => e.id !== id);
      if (onImagesChange) {
        onImagesChange(updated.filter(e => e.uploadedUrl).map(e => e.uploadedUrl!));
      }
      return updated;
    });
  }, [onImagesChange]);

  return (
    <div className={cn('space-y-4', className)}>
      <div className="flex items-center justify-between">
        <label className="text-sm font-medium text-slate-300 flex items-center gap-2">
          <ImageIcon className="w-4 h-4 text-cyan-500" />
          {label}
        </label>
        <span className="text-xs text-slate-500 font-mono">{images.length}/{maxImages}</span>
      </div>

      {/* Image Preview Grid */}
      {images.length > 0 && (
        <div className="grid grid-cols-3 sm:grid-cols-5 gap-3">
          {images.map((img) => (
            <div key={img.id} className="relative group rounded-lg overflow-hidden border border-slate-700 bg-slate-900 aspect-square">
              <img src={img.previewUrl} alt="Preview" className="w-full h-full object-cover" />

              {/* Overlay status */}
              <div className={cn(
                'absolute inset-0 flex items-center justify-center transition-opacity',
                img.status === 'uploading' ? 'bg-black/60' : img.status === 'error' ? 'bg-red-900/50' : 'bg-transparent'
              )}>
                {img.status === 'uploading' && <Loader2 className="w-6 h-6 text-cyan-400 animate-spin" />}
                {img.status === 'error' && <AlertCircle className="w-6 h-6 text-red-400" />}
                {img.status === 'done' && (
                  <div className="absolute top-1 left-1 p-0.5 bg-green-500/80 rounded-full">
                    <CheckCircle className="w-3 h-3 text-white" />
                  </div>
                )}
              </div>

              {/* Remove button */}
              <button
                type="button"
                onClick={() => removeImage(img.id)}
                className="absolute top-1 right-1 p-1 bg-black/70 hover:bg-red-500/80 text-white rounded-full opacity-0 group-hover:opacity-100 transition-all"
              >
                <X className="w-3 h-3" />
              </button>

              {/* Progress bar */}
              {img.status === 'uploading' && (
                <div className="absolute bottom-0 left-0 right-0 px-1 pb-1">
                  <UploadProgressBar percent={img.progress} />
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {/* Drop zone */}
      {images.length < maxImages && (
        <DragAndDropUploadZone
          onFiles={addFiles}
          multiple
          label={images.length === 0 ? 'Drop images here or click to browse' : 'Add more images'}
        />
      )}
    </div>
  );
}
