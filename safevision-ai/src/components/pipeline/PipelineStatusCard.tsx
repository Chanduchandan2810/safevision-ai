'use client';

// ============================================================
// SafeVision AI — Pipeline Status Card
// ============================================================

import React, { useState, useEffect } from 'react';
import { Activity, Cpu, Wifi, WifiOff, Zap, Clock, Server, RefreshCw } from 'lucide-react';
import { pipelineApi, PipelineHealth } from '@/services/pipeline/pipelineApi';
import { cn } from '@/lib/utils';

export default function PipelineStatusCard({ className }: { className?: string }) {
  const [health, setHealth] = useState<PipelineHealth | null>(null);
  const [loading, setLoading] = useState(true);

  const fetchHealth = async () => {
    setLoading(true);
    const h = await pipelineApi.getHealth();
    setHealth(h);
    setLoading(false);
  };

  useEffect(() => { fetchHealth(); const t = setInterval(fetchHealth, 30000); return () => clearInterval(t); }, []);

  const statusColors: Record<string, string> = {
    online: 'text-green-400 bg-green-500/10 border-green-500/20',
    offline: 'text-red-400 bg-red-500/10 border-red-500/20',
    starting: 'text-amber-400 bg-amber-500/10 border-amber-500/20',
    stopping: 'text-amber-400 bg-amber-500/10 border-amber-500/20',
    error: 'text-red-400 bg-red-500/10 border-red-500/20',
  };

  const formatUptime = (s: number) => {
    const h = Math.floor(s / 3600);
    const m = Math.floor((s % 3600) / 60);
    return `${h}h ${m}m`;
  };

  return (
    <div className={cn('rounded-2xl bg-[#111827]/80 backdrop-blur border border-white/5 p-5', className)}>
      <div className="flex items-center justify-between mb-4">
        <h3 className="text-sm font-semibold text-white flex items-center gap-2">
          <Cpu className="w-4 h-4 text-purple-400" />
          AI Pipeline
        </h3>
        <button onClick={fetchHealth} className="p-1.5 rounded-lg hover:bg-white/5 text-slate-500 hover:text-cyan-400 transition-colors">
          <RefreshCw className={cn('w-3.5 h-3.5', loading && 'animate-spin')} />
        </button>
      </div>

      {!health ? (
        <div className="text-center py-6 text-slate-500 text-sm">Loading pipeline status...</div>
      ) : (
        <div className="space-y-3">
          {/* Status Badge */}
          <div className={cn('inline-flex items-center gap-2 px-3 py-1.5 rounded-lg border text-xs font-bold uppercase tracking-wider', statusColors[health.status])}>
            {health.status === 'online' ? <Zap className="w-3 h-3" /> : <WifiOff className="w-3 h-3" />}
            {health.status}
          </div>

          <div className="grid grid-cols-2 gap-3 mt-3">
            <div className="bg-[#0B0F19] rounded-lg p-3 border border-white/5">
              <p className="text-xs text-slate-500">Uptime</p>
              <p className="text-sm font-bold text-white font-mono">{formatUptime(health.uptime)}</p>
            </div>
            <div className="bg-[#0B0F19] rounded-lg p-3 border border-white/5">
              <p className="text-xs text-slate-500">GPU</p>
              <p className={cn('text-sm font-bold font-mono', health.gpu_available ? 'text-green-400' : 'text-red-400')}>
                {health.gpu_available ? 'ACTIVE' : 'N/A'}
              </p>
            </div>
            <div className="bg-[#0B0F19] rounded-lg p-3 border border-white/5">
              <p className="text-xs text-slate-500">Cameras</p>
              <p className="text-sm font-bold text-cyan-400 font-mono">{health.cameras_connected}</p>
            </div>
            <div className="bg-[#0B0F19] rounded-lg p-3 border border-white/5">
              <p className="text-xs text-slate-500">Version</p>
              <p className="text-sm font-bold text-slate-300 font-mono">{health.version}</p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
