'use client';

// ============================================================
// SafeVision AI — Upload Progress Bar
// ============================================================

import React from 'react';
import { cn } from '@/lib/utils';

interface UploadProgressBarProps {
  percent: number;
  label?: string;
  className?: string;
}

export default function UploadProgressBar({ percent, label, className }: UploadProgressBarProps) {
  const clamped = Math.min(100, Math.max(0, percent));
  
  return (
    <div className={cn('space-y-1', className)}>
      {label && (
        <div className="flex items-center justify-between text-xs">
          <span className="text-slate-400 font-mono">{label}</span>
          <span className="text-cyan-400 font-mono font-bold">{clamped}%</span>
        </div>
      )}
      <div className="w-full h-1.5 bg-slate-800 rounded-full overflow-hidden">
        <div
          className={cn(
            'h-full rounded-full transition-all duration-500 ease-out',
            clamped < 100 ? 'bg-gradient-to-r from-cyan-500 to-blue-500 animate-pulse' : 'bg-gradient-to-r from-green-500 to-emerald-400'
          )}
          style={{ width: `${clamped}%` }}
        />
      </div>
    </div>
  );
}
