'use client';

// ============================================================
// SafeVision AI — Alert Card Component
// ============================================================

import React from 'react';
import type { Alert } from '@/types/database.types';
import { cn, formatTimestamp, formatConfidence, getSeverityColor } from '@/lib/utils';
import { Camera, MapPin, Clock, AlertTriangle, CheckCircle, AlertCircle, User } from 'lucide-react';

interface AlertCardProps {
  alert: Alert;
  delay?: number;
  compact?: boolean;
}

function AlertCard({ alert, delay = 0, compact = false }: AlertCardProps) {
  // Map status to legacy severity UI
  const severityValue = alert.status === 'active' ? 'critical' : alert.status === 'investigating' ? 'warning' : 'resolved';
  const severity = getSeverityColor(severityValue);

  const SeverityIcon = severityValue === 'critical' ? AlertCircle : severityValue === 'warning' ? AlertTriangle : CheckCircle;

  return (
    <div
      className={cn(
        'glass-card animate-fade-in overflow-hidden',
        alert.status === 'active' && 'border-red-500/20 hover:border-red-500/40 hover:shadow-[0_0_20px_rgba(239,68,68,0.1)]',
        alert.status === 'investigating' && 'border-amber-500/20 hover:border-amber-500/40',
        (alert.status === 'solved' || alert.status === 'false_alarm') && 'border-emerald-500/20 hover:border-emerald-500/40',
      )}
      style={{ animationDelay: `${delay * 0.08}s` }}
    >
      <div className={cn('flex', compact ? 'items-center gap-4 p-4' : 'flex-col')}>
        {/* Snapshot placeholder */}
        {!compact && (
          <div className={cn('relative h-32 bg-gradient-to-br from-slate-800 to-slate-900 overflow-hidden')}>
            <div className="absolute inset-0 flex items-center justify-center">
              {alert.image_url ? (
                <img src={alert.image_url} alt={alert.person_name} className="w-full h-full object-cover" />
              ) : (
                <div className="w-14 h-14 rounded-full bg-slate-700/50 flex items-center justify-center">
                  <User className="w-7 h-7 text-slate-500" />
                </div>
              )}
            </div>
            {/* Severity banner */}
            <div className={cn('absolute top-3 right-3')}>
              <div className={cn('sv-badge', severity.bg, severity.text, `border ${severity.border}`)}>
                <SeverityIcon className="w-3 h-3" />
                {alert.status}
              </div>
            </div>
            {/* Source badge */}
            {alert.camera_id === 'public_report' && (
              <div className="absolute top-3 left-3">
                <div className="sv-badge bg-blue-500/10 text-blue-400 border border-blue-500/30 text-[10px]">
                  📱 Public
                </div>
              </div>
            )}
            {/* Confidence bar */}
            <div className="absolute bottom-0 left-0 right-0 h-1 bg-slate-800">
              <div
                className={cn(
                  'h-full transition-all duration-1000',
                  (alert.confidence / 100) >= 0.85 ? 'bg-emerald-500' : (alert.confidence / 100) >= 0.7 ? 'bg-amber-500' : 'bg-red-500'
                )}
                style={{ width: `${alert.confidence}%` }}
              />
            </div>
          </div>
        )}

        {/* Info */}
        <div className={cn('flex-1', !compact && 'p-4')}>
          {compact && (
            <div className={cn('w-10 h-10 rounded-lg flex items-center justify-center shrink-0', severity.bg)}>
              <SeverityIcon className={cn('w-5 h-5', severity.text)} />
            </div>
          )}

          <div className={cn(compact && 'ml-3 flex-1')}>
            <div className="flex items-center justify-between mb-1">
              <h3 className="text-sm font-semibold text-white">{alert.person_name}</h3>
              {compact && (
                <span className={cn('sv-badge text-[10px]', severity.bg, severity.text, `border ${severity.border}`)}>
                  {alert.status}
                </span>
              )}
            </div>
            <p className="text-xs text-cyan-400/80 font-mono mb-2">{alert.person_id}</p>

            <div className="space-y-1">
              <div className="flex items-center gap-1.5 text-xs text-slate-400">
                <Camera className="w-3 h-3" />
                <span>{alert.camera_id}</span>
                <span className="text-slate-600">•</span>
                <span className={cn(
                  'font-semibold',
                  (alert.confidence / 100) >= 0.85 ? 'text-emerald-400' : (alert.confidence / 100) >= 0.7 ? 'text-amber-400' : 'text-red-400'
                )}>
                  {formatConfidence(alert.confidence / 100)}
                </span>
              </div>
              <div className="flex items-center gap-1.5 text-xs text-slate-400">
                <MapPin className="w-3 h-3" />
                <span>{alert.location}</span>
              </div>
              <div className="flex items-center gap-1.5 text-xs text-slate-500">
                <Clock className="w-3 h-3" />
                <span>{formatTimestamp(alert.created_at)}</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default React.memo(AlertCard, (prev, next) => 
  prev.alert.id === next.alert.id &&
  prev.alert.status === next.alert.status &&
  prev.alert.confidence === next.alert.confidence &&
  prev.delay === next.delay &&
  prev.compact === next.compact
);
