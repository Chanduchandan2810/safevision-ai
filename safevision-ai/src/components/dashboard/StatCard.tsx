'use client';

// ============================================================
// SafeVision AI — Stat Card Component
// ============================================================

import React from 'react';
import { cn } from '@/lib/utils';
import { LucideIcon } from 'lucide-react';

interface StatCardProps {
  icon: LucideIcon;
  label: string;
  value: string | number;
  subtitle?: string;
  trend?: { value: string; positive: boolean };
  accentClass?: string;
  delay?: number;
}

function StatCard({ icon: Icon, label, value, subtitle, trend, accentClass = 'stat-card-cyan', delay = 0 }: StatCardProps) {
  return (
    <div
      className={cn('glass-card p-5 animate-fade-in', accentClass)}
      style={{ animationDelay: `${delay * 0.05}s` }}
    >
      <div className="flex items-start justify-between mb-3">
        <div className="w-10 h-10 rounded-xl bg-white/5 flex items-center justify-center">
          <Icon className="w-5 h-5 text-cyan-400" />
        </div>
        {trend && (
          <span className={cn(
            'text-xs font-semibold px-2 py-1 rounded-md',
            trend.positive ? 'bg-emerald-500/10 text-emerald-400' : 'bg-red-500/10 text-red-400'
          )}>
            {trend.positive ? '↑' : '↓'} {trend.value}
          </span>
        )}
      </div>
      <div className="text-2xl font-bold text-white mb-1">{value}</div>
      <div className="text-sm text-slate-400">{label}</div>
      {subtitle && <div className="text-xs text-slate-500 mt-1">{subtitle}</div>}
    </div>
  );
}

export default React.memo(StatCard);
