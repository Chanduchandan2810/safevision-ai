'use client';

// ============================================================
// SafeVision AI — Drag & Drop Upload Zone
// ============================================================

import React, { useRef, useState, useCallback } from 'react';
import { Upload, FileImage, AlertCircle } from 'lucide-react';
import { cn } from '@/lib/utils';

interface DragAndDropUploadZoneProps {
  onFiles: (files: File[]) => void;
  accept?: string;
  multiple?: boolean;
  maxSizeMb?: number;
  className?: string;
  label?: string;
  disabled?: boolean;
}

export default function DragAndDropUploadZone({
  onFiles,
  accept = 'image/*',
  multiple = true,
  maxSizeMb = 10,
  className,
  label = 'Drop files here or click to browse',
  disabled = false,
}: DragAndDropUploadZoneProps) {
  const [isDragging, setIsDragging] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const validateAndEmit = useCallback((files: FileList | null) => {
    if (!files || files.length === 0) return;
    setError(null);

    const validFiles: File[] = [];
    const maxBytes = maxSizeMb * 1024 * 1024;

    for (let i = 0; i < files.length; i++) {
      const f = files[i];
      if (f.size > maxBytes) {
        setError(`File "${f.name}" exceeds ${maxSizeMb}MB limit`);
        continue;
      }
      if (accept !== '*' && !f.type.startsWith(accept.replace('/*', '/'))) {
        setError(`File "${f.name}" is not a supported format`);
        continue;
      }
      validFiles.push(f);
    }

    if (validFiles.length > 0) onFiles(validFiles);
  }, [onFiles, maxSizeMb, accept]);

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    if (disabled) return;
    validateAndEmit(e.dataTransfer.files);
  }, [disabled, validateAndEmit]);

  const handleDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    if (!disabled) setIsDragging(true);
  }, [disabled]);

  const handleDragLeave = useCallback(() => setIsDragging(false), []);

  return (
    <div className={cn('space-y-2', className)}>
      <div
        onDrop={handleDrop}
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onClick={() => !disabled && inputRef.current?.click()}
        className={cn(
          'relative border-2 border-dashed rounded-xl p-8 text-center cursor-pointer transition-all duration-300',
          isDragging
            ? 'border-cyan-400 bg-cyan-500/10 scale-[1.02]'
            : 'border-slate-600 hover:border-cyan-500/50 hover:bg-cyan-500/5',
          disabled && 'opacity-50 cursor-not-allowed',
        )}
      >
        {/* Scanline effect */}
        {isDragging && (
          <div className="absolute inset-0 overflow-hidden rounded-xl pointer-events-none">
            <div className="absolute inset-0 bg-gradient-to-b from-cyan-400/5 via-transparent to-transparent animate-pulse" />
          </div>
        )}

        <div className="flex flex-col items-center gap-3">
          {isDragging ? (
            <FileImage className="w-10 h-10 text-cyan-400 animate-bounce" />
          ) : (
            <Upload className="w-10 h-10 text-slate-500" />
          )}
          <div>
            <p className="text-sm font-medium text-slate-300">{label}</p>
            <p className="text-xs text-slate-500 mt-1">
              {accept === 'image/*' ? 'JPG, PNG, WebP' : accept} · Max {maxSizeMb}MB {multiple ? '· Multiple files' : ''}
            </p>
          </div>
        </div>

        <input
          ref={inputRef}
          type="file"
          accept={accept}
          multiple={multiple}
          onChange={(e) => validateAndEmit(e.target.files)}
          className="hidden"
        />
      </div>

      {error && (
        <div className="flex items-center gap-2 text-xs text-red-400 bg-red-500/10 border border-red-500/20 rounded-lg px-3 py-2">
          <AlertCircle className="w-3.5 h-3.5 shrink-0" />
          {error}
        </div>
      )}
    </div>
  );
}
