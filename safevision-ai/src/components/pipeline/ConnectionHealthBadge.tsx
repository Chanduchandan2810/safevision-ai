'use client';

// ============================================================
// SafeVision AI — Connection Health Badge
// ============================================================

import React, { useState, useEffect } from 'react';
import { Wifi, WifiOff, Loader2 } from 'lucide-react';
import { pipelineApi, PipelineStatus } from '@/services/pipeline/pipelineApi';
import { cn } from '@/lib/utils';

export default function ConnectionHealthBadge({ className }: { className?: string }) {
  const [status, setStatus] = useState<PipelineStatus>('offline');
  const [checking, setChecking] = useState(true);

  useEffect(() => {
    const check = async () => {
      setChecking(true);
      const s = await pipelineApi.getStatus();
      setStatus(s);
      setChecking(false);
    };
    check();
    const t = setInterval(check, 30000);
    return () => clearInterval(t);
  }, []);

  const config: Record<PipelineStatus, { bg: string; text: string; label: string }> = {
    online: { bg: 'bg-green-500/10 border-green-500/20', text: 'text-green-400', label: 'PIPELINE ONLINE' },
    offline: { bg: 'bg-red-500/10 border-red-500/20', text: 'text-red-400', label: 'PIPELINE OFFLINE' },
    starting: { bg: 'bg-amber-500/10 border-amber-500/20', text: 'text-amber-400', label: 'STARTING...' },
    stopping: { bg: 'bg-amber-500/10 border-amber-500/20', text: 'text-amber-400', label: 'STOPPING...' },
    error: { bg: 'bg-red-500/10 border-red-500/20', text: 'text-red-400', label: 'ERROR' },
  };

  const c = config[status];

  return (
    <div className={cn('inline-flex items-center gap-2 px-3 py-1.5 rounded-lg border text-xs font-mono font-bold', c.bg, c.text, className)}>
      {checking ? (
        <Loader2 className="w-3 h-3 animate-spin" />
      ) : status === 'online' ? (
        <Wifi className="w-3 h-3" />
      ) : (
        <WifiOff className="w-3 h-3" />
      )}
      {c.label}
    </div>
  );
}
