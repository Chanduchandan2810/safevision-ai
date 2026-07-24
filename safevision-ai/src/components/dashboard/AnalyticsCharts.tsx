'use client';

// ============================================================
// SafeVision AI — Analytics Chart Components
// ============================================================

import React from 'react';
import { cn } from '@/lib/utils';

// Pure CSS bar chart — no external chart library needed
interface BarChartProps {
  title: string;
  data: { label: string; value: number; color?: string }[];
  className?: string;
  maxValue?: number;
}

const BarChartInner = function BarChart({ title, data, className, maxValue }: BarChartProps) {
  const max = maxValue || Math.max(...data.map(d => d.value), 1);

  return (
    <div className={cn('rounded-2xl bg-[#111827]/80 backdrop-blur border border-white/5 p-5', className)}>
      <h3 className="text-sm font-semibold text-white mb-4">{title}</h3>
      <div className="space-y-3">
        {data.map((item, i) => (
          <div key={i} className="space-y-1">
            <div className="flex items-center justify-between text-xs">
              <span className="text-slate-400">{item.label}</span>
              <span className="text-white font-mono font-bold">{item.value}</span>
            </div>
            <div className="w-full h-2 bg-slate-800 rounded-full overflow-hidden">
              <div
                className="h-full rounded-full transition-all duration-700 ease-out"
                style={{
                  width: `${(item.value / max) * 100}%`,
                  background: item.color || `hsl(${180 + i * 30}, 70%, 50%)`,
                }}
              />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
export const BarChart = React.memo(BarChartInner);

// Donut / Ring chart
interface DonutChartProps {
  title: string;
  data: { label: string; value: number; color: string }[];
  className?: string;
}

const DonutChartInner = function DonutChart({ title, data, className }: DonutChartProps) {
  const total = data.reduce((sum, d) => sum + d.value, 0);
  let cumulativePercent = 0;

  const segments = data.map(d => {
    const percent = total > 0 ? (d.value / total) * 100 : 0;
    const offset = cumulativePercent;
    cumulativePercent += percent;
    return { ...d, percent, offset };
  });

  const gradientStops = segments.map(s => `${s.color} ${s.offset}% ${s.offset + s.percent}%`).join(', ');

  return (
    <div className={cn('rounded-2xl bg-[#111827]/80 backdrop-blur border border-white/5 p-5', className)}>
      <h3 className="text-sm font-semibold text-white mb-4">{title}</h3>
      <div className="flex items-center gap-6">
        <div
          className="w-24 h-24 rounded-full shrink-0"
          style={{
            background: `conic-gradient(${gradientStops})`,
            WebkitMask: 'radial-gradient(circle, transparent 55%, black 56%)',
            mask: 'radial-gradient(circle, transparent 55%, black 56%)',
          }}
        />
        <div className="space-y-2 flex-1">
          {segments.map((s, i) => (
            <div key={i} className="flex items-center gap-2 text-xs">
              <div className="w-2.5 h-2.5 rounded-full shrink-0" style={{ background: s.color }} />
              <span className="text-slate-400 flex-1">{s.label}</span>
              <span className="text-white font-mono font-bold">{s.value}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
export const DonutChart = React.memo(DonutChartInner);

// Mini sparkline-style stat with trend
interface MiniStatProps {
  label: string;
  value: string | number;
  icon: React.ReactNode;
  trend?: { value: string; positive: boolean };
  accentColor?: string;
  className?: string;
}

const MiniStatInner = function MiniStat({ label, value, icon, trend, accentColor = '#06b6d4', className }: MiniStatProps) {
  return (
    <div className={cn('rounded-xl bg-[#111827]/80 backdrop-blur border border-white/5 p-4 flex items-center gap-3', className)}>
      <div className="p-2.5 rounded-lg" style={{ background: `${accentColor}15` }}>
        <div style={{ color: accentColor }}>{icon}</div>
      </div>
      <div className="flex-1 min-w-0">
        <p className="text-xs text-slate-500 truncate">{label}</p>
        <p className="text-lg font-bold text-white font-mono">{value}</p>
      </div>
      {trend && (
        <span className={cn('text-xs font-mono font-bold', trend.positive ? 'text-green-400' : 'text-red-400')}>
          {trend.value}
        </span>
      )}
    </div>
  );
}
export const MiniStat = React.memo(MiniStatInner);
