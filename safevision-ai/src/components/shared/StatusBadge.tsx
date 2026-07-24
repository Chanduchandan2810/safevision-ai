'use client';

// ============================================================
// SafeVision AI — Status Badge Component
// ============================================================

import React from 'react';
import { cn, getStatusColor, getSeverityColor } from '@/lib/utils';

interface StatusBadgeProps {
  status?: string;
  severity?: 'critical' | 'warning' | 'resolved';
  className?: string;
  size?: 'sm' | 'md' | 'lg';
  type?: 'status' | 'severity';
}

export default function StatusBadge({
  status,
  severity,
  className,
  size = 'md',
  type = 'status',
}: StatusBadgeProps) {
  let colorStyles;

  if (type === 'severity' && severity) {
    const s = getSeverityColor(severity);
    colorStyles = `${s.bg} ${s.text} border border-${s.border}`;
  } else if (status) {
    const s = getStatusColor(status);
    colorStyles = `${s.bg} ${s.text} border border-current/20`;
  } else {
    colorStyles = 'bg-slate-500/10 text-slate-400 border border-slate-500/20';
  }

  const sizeStyles = {
    sm: 'px-1.5 py-0.5 text-[10px]',
    md: 'px-2 py-0.5 text-xs font-medium',
    lg: 'px-2.5 py-1 text-sm font-semibold',
  };

  const displayText = severity ? severity : status;

  return (
    <span
      className={cn(
        'inline-flex items-center justify-center rounded-full uppercase tracking-wider',
        sizeStyles[size],
        colorStyles,
        className
      )}
    >
      {displayText}
    </span>
  );
}
