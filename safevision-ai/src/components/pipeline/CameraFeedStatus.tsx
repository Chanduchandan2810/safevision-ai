'use client';

// ============================================================
// SafeVision AI — Camera Feed Status Component
// ============================================================

import React, { useState, useEffect } from 'react';
import { Camera, Wifi, WifiOff, Activity, RefreshCw } from 'lucide-react';
import { cameraStreamApi, CameraFeedInfo } from '@/services/pipeline/cameraStreamApi';
import { cn } from '@/lib/utils';

export default function CameraFeedStatus({ className }: { className?: string }) {
  const [feeds, setFeeds] = useState<CameraFeedInfo[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchFeeds = async () => {
    setLoading(true);
    const data = await cameraStreamApi.getLiveFeeds();
    setFeeds(data);
    setLoading(false);
  };

  useEffect(() => { fetchFeeds(); const t = setInterval(fetchFeeds, 15000); return () => clearInterval(t); }, []);

  const statusIcon = (s: string) => {
    if (s === 'streaming') return <Wifi className="w-3 h-3 text-green-400" />;
    if (s === 'buffering') return <Activity className="w-3 h-3 text-amber-400 animate-pulse" />;
    return <WifiOff className="w-3 h-3 text-red-400" />;
  };

  return (
    <div className={cn('rounded-2xl bg-[#111827]/80 backdrop-blur border border-white/5 p-5', className)}>
      <div className="flex items-center justify-between mb-4">
        <h3 className="text-sm font-semibold text-white flex items-center gap-2">
          <Camera className="w-4 h-4 text-cyan-400" />
          Live Feed Status
        </h3>
        <button onClick={fetchFeeds} className="p-1.5 hover:bg-white/5 rounded-lg text-slate-500 hover:text-cyan-400 transition-colors">
          <RefreshCw className={cn('w-3.5 h-3.5', loading && 'animate-spin')} />
        </button>
      </div>

      <div className="space-y-2">
        {feeds.map(feed => (
          <div key={feed.camera_id} className="flex items-center justify-between p-2.5 rounded-lg bg-[#0B0F19] border border-white/5">
            <div className="flex items-center gap-2.5">
              {statusIcon(feed.status)}
              <span className="text-xs font-mono text-slate-300">{feed.camera_id}</span>
            </div>
            <div className="flex items-center gap-3 text-xs text-slate-500">
              {feed.status === 'streaming' && (
                <>
                  <span className="font-mono">{feed.fps}fps</span>
                  <span className="font-mono">{feed.latency_ms}ms</span>
                </>
              )}
              <span className={cn(
                'px-1.5 py-0.5 rounded text-[10px] font-bold uppercase',
                feed.status === 'streaming' ? 'bg-green-500/10 text-green-400' :
                feed.status === 'buffering' ? 'bg-amber-500/10 text-amber-400' :
                'bg-red-500/10 text-red-400'
              )}>{feed.status}</span>
            </div>
          </div>
        ))}
        {feeds.length === 0 && !loading && (
          <p className="text-center text-slate-500 text-xs py-4">No camera feeds detected</p>
        )}
      </div>
    </div>
  );
}
