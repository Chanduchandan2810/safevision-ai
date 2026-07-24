'use client';

// ============================================================
// SafeVision AI — KPI Statistic Card Component
// ============================================================

import React from 'react';
import { cn } from '@/lib/utils';
import { ArrowUpRight, ArrowDownRight, Minus } from 'lucide-react';

interface KPIStatCardProps {
  title: string;
  value: string | number;
  icon: React.ElementType;
  trend?: number; // percentage (-10 to 100)
  trendLabel?: string;
  inverseTrend?: boolean; // if true, lower is better (green), higher is worse (red)
  className?: string;
}

export default function KPIStatCard({
  title,
  value,
  icon: Icon,
  trend,
  trendLabel,
  inverseTrend = false,
  className
}: KPIStatCardProps) {
  
  let trendColor = 'text-slate-400';
  let TrendIcon = Minus;
  
  if (trend !== undefined) {
    if (trend > 0) {
      trendColor = inverseTrend ? 'text-red-400' : 'text-emerald-400';
      TrendIcon = ArrowUpRight;
    } else if (trend < 0) {
      trendColor = inverseTrend ? 'text-emerald-400' : 'text-red-400';
      TrendIcon = ArrowDownRight;
    }
  }

  return (
    <div className={cn("glass-card p-5 animate-fade-in group hover:border-cyan-500/30 transition-all cursor-default", className)}>
      <div className="flex items-start justify-between">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-slate-800/50 flex items-center justify-center border border-white/5 group-hover:bg-cyan-500/10 group-hover:border-cyan-500/30 transition-colors">
            <Icon className="w-5 h-5 text-cyan-400" />
          </div>
          <h3 className="text-sm font-semibold text-slate-400 uppercase tracking-wider">{title}</h3>
        </div>
      </div>
      
      <div className="mt-4 flex items-end justify-between">
        <div className="text-3xl font-extrabold text-white tracking-tight">{value}</div>
        
        {trend !== undefined && (
          <div className="flex flex-col items-end">
            <div className={cn("flex items-center gap-1 text-sm font-bold", trendColor)}>
              <TrendIcon className="w-4 h-4" />
              {Math.abs(trend)}%
            </div>
            {trendLabel && (
              <span className="text-[10px] text-slate-500 uppercase tracking-widest mt-0.5">{trendLabel}</span>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
