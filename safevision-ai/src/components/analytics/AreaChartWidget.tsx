'use client';

// ============================================================
// SafeVision AI — Area Chart Widget Component
// ============================================================

import React from 'react';
import {
  AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer
} from 'recharts';
import { cn } from '@/lib/utils';
import { Loader2 } from 'lucide-react';

interface AreaChartWidgetProps {
  title: string;
  data: any[];
  dataKey: string;
  xAxisKey: string;
  color?: string; // hex color for gradient
  loading?: boolean;
  className?: string;
}

export default function AreaChartWidget({
  title,
  data,
  dataKey,
  xAxisKey,
  color = '#22d3ee', // default cyan-400
  loading = false,
  className
}: AreaChartWidgetProps) {
  const gradientId = `color-${dataKey}`;

  return (
    <div className={cn("glass-card p-5 h-[350px] flex flex-col w-full", className)}>
      <h3 className="text-sm font-semibold text-slate-400 uppercase tracking-wider mb-6">{title}</h3>
      
      <div className="flex-1 w-full relative">
        {loading ? (
          <div className="absolute inset-0 flex flex-col items-center justify-center">
            <Loader2 className="w-8 h-8 text-cyan-500 animate-spin mb-3" />
            <span className="text-slate-500 text-xs font-mono uppercase tracking-widest">Loading Telemetry...</span>
          </div>
        ) : data.length === 0 ? (
          <div className="absolute inset-0 flex items-center justify-center">
            <span className="text-slate-500 text-xs font-mono uppercase tracking-widest border border-slate-700/50 px-4 py-2 rounded-lg bg-slate-800/20">No data available</span>
          </div>
        ) : (
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={data} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
              <defs>
                <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor={color} stopOpacity={0.8}/>
                  <stop offset="95%" stopColor={color} stopOpacity={0}/>
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#1e293b" />
              <XAxis 
                dataKey={xAxisKey} 
                axisLine={false} 
                tickLine={false} 
                tick={{ fill: '#64748b', fontSize: 12 }} 
                dy={10}
              />
              <YAxis 
                axisLine={false} 
                tickLine={false} 
                tick={{ fill: '#64748b', fontSize: 12 }}
              />
              <Tooltip
                contentStyle={{ 
                  backgroundColor: '#0f172a', 
                  borderColor: '#334155',
                  borderRadius: '0.75rem',
                  color: '#fff',
                  boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1), 0 2px 4px -2px rgb(0 0 0 / 0.1)'
                }}
                itemStyle={{ color: '#fff', fontWeight: 600 }}
                labelStyle={{ color: '#94a3b8', marginBottom: '0.25rem' }}
              />
              <Area 
                type="monotone" 
                dataKey={dataKey} 
                stroke={color} 
                strokeWidth={3}
                fillOpacity={1} 
                fill={`url(#${gradientId})`} 
                animationDuration={1500}
              />
            </AreaChart>
          </ResponsiveContainer>
        )}
      </div>
    </div>
  );
}
