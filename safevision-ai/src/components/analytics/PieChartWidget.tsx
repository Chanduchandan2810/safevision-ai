'use client';

// ============================================================
// SafeVision AI — Pie Chart Widget Component
// ============================================================

import React from 'react';
import {
  PieChart, Pie, Cell, Tooltip, ResponsiveContainer, Legend
} from 'recharts';
import { cn } from '@/lib/utils';
import { Loader2 } from 'lucide-react';

interface PieChartWidgetProps {
  title: string;
  data: { name: string; value: number; color?: string }[];
  loading?: boolean;
  className?: string;
}

export default function PieChartWidget({
  title,
  data,
  loading = false,
  className
}: PieChartWidgetProps) {
  
  // Default dark surveillance theme colors if missing
  const defaultColors = ['#0891b2', '#6366f1', '#f43f5e', '#eab308', '#22c55e', '#8b5cf6'];
  
  return (
    <div className={cn("glass-card p-5 h-[350px] flex flex-col w-full", className)}>
      <h3 className="text-sm font-semibold text-slate-400 uppercase tracking-wider mb-2">{title}</h3>
      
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
            <PieChart>
              <Pie
                data={data}
                cx="50%"
                cy="45%"
                innerRadius={65}
                outerRadius={90}
                paddingAngle={4}
                dataKey="value"
                stroke="none"
              >
                {data.map((entry, index) => (
                  <Cell 
                    key={`cell-${index}`} 
                    fill={entry.color || defaultColors[index % defaultColors.length]} 
                  />
                ))}
              </Pie>
              <Tooltip 
                contentStyle={{ 
                  backgroundColor: '#0f172a', 
                  borderColor: '#334155',
                  borderRadius: '0.75rem',
                  color: '#fff',
                  boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1), 0 2px 4px -2px rgb(0 0 0 / 0.1)'
                }}
                itemStyle={{ color: '#fff', fontWeight: 600 }}
                labelStyle={{ display: 'none' }}
              />
              <Legend 
                verticalAlign="bottom" 
                height={36} 
                iconType="circle"
                wrapperStyle={{ fontSize: '12px', color: '#94a3b8' }}
              />
            </PieChart>
          </ResponsiveContainer>
        )}
      </div>
    </div>
  );
}
