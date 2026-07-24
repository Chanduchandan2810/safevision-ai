'use client';

// ============================================================
// SafeVision AI — Camera Card Component
// ============================================================

import React, { useRef, useState } from 'react';
import type { Camera } from '@/types/database.types';
import { cn, formatTime } from '@/lib/utils';
import { Users, Clock, Video, Maximize2, UploadCloud, Loader2 } from 'lucide-react';
import { WebRTCPlayer } from './WebRTCPlayer';
import { CanvasOverlay } from './CanvasOverlay';
import { useCameraStreamStatus } from '@/hooks/useCameraStreamStatus';

interface CameraCardProps {
  camera: Camera;
  delay?: number;
  onClick?: () => void;
  onUploadSnapshot?: (file: File, cameraId: string) => Promise<void>;
}

export function CameraCard({ camera, delay = 0, onClick, onUploadSnapshot }: CameraCardProps) {
  const [isUploading, setIsUploading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const isRegisteredOnline = camera.status === 'LIVE' || camera.status === 'online';
  
  const { streamStatus, setStreamStatus, badgeStyles, dotClass } = useCameraStreamStatus(
    isRegisteredOnline ? 'CONNECTING' : 'OFFLINE'
  );

  // Simulate active detection
  const simulatedPersonsDetected = streamStatus === 'LIVE' ? Math.floor(Math.random() * 3) : 0;

  const handleUploadClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    fileInputRef.current?.click();
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !onUploadSnapshot) return;
    try {
      setIsUploading(true);
      await onUploadSnapshot(file, camera.id);
    } finally {
      setIsUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  return (
    <div
      className="glass-card overflow-hidden animate-fade-in cursor-pointer group"
      style={{ animationDelay: `${delay * 0.08}s` }}
      onClick={isUploading ? undefined : onClick}
    >
      {/* Camera Feed Placeholder & Snapshot */}
      <div 
        className="camera-feed aspect-video relative flex items-center justify-center bg-black/80 bg-cover bg-center"
        style={{ backgroundImage: camera.snapshot_url ? `url(${camera.snapshot_url})` : undefined }}
      >
        {isRegisteredOnline && (
           <>
             <WebRTCPlayer 
               cameraId={camera.id} 
               streamUrl={camera.stream_url} 
               className="absolute inset-0 w-full h-full z-0" 
               onStatusChange={setStreamStatus}
             />
             <CanvasOverlay cameraId={camera.id} className="absolute inset-0 w-full h-full z-10" />
           </>
        )}
        <div className={cn("camera-grid-overlay absolute inset-0 z-10", camera.snapshot_url ? 'opacity-30' : '')} />

        {/* Overlay Info */}
        <div className="absolute inset-0 flex flex-col justify-between p-3 z-20">
          {/* Top row */}
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 bg-black/50 backdrop-blur-sm rounded-md px-2 py-1">
              <div className={cn('status-dot', dotClass)} />
              <span className="text-xs font-mono text-white">{camera.id}</span>
            </div>
            <div className="bg-black/50 backdrop-blur-sm rounded-md px-2 py-1">
              <span className="text-xs font-mono text-slate-300">{streamStatus}</span>
            </div>
          </div>

          {/* Center - Camera icon for offline or disabled cameras */}
          {!isRegisteredOnline && !camera.snapshot_url && (
            <div className="flex items-center justify-center">
              <div className="text-center">
                <Video className="w-8 h-8 text-slate-600 mx-auto mb-1" />
                <span className="text-xs text-slate-500">Camera Disabled</span>
              </div>
            </div>
          )}

          {isUploading && (
             <div className="absolute inset-0 flex items-center justify-center bg-transparent backdrop-blur-sm z-20">
                <div className="flex flex-col items-center gap-2">
                   <Loader2 className="w-6 h-6 text-cyan-400 animate-spin" />
                   <span className="text-xs font-mono text-cyan-400 bg-black/60 px-2 py-1 rounded">PROCESSING...</span>
                </div>
             </div>
          )}

          {/* Bottom row */}
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-1.5 bg-black/50 backdrop-blur-sm rounded-md px-2 py-1">
              <Users className="w-3 h-3 text-cyan-400" />
              <span className="text-xs text-white font-mono">{simulatedPersonsDetected}</span>
            </div>
            <div className="opacity-0 group-hover:opacity-100 transition-opacity flex items-center gap-2">
              {onUploadSnapshot && (
                 <>
                   <input 
                     type="file" 
                     className="hidden" 
                     accept="image/*" 
                     ref={fileInputRef} 
                     onChange={handleFileChange} 
                   />
                   <button 
                     onClick={handleUploadClick}
                     className="bg-black/50 backdrop-blur-sm rounded-md p-1.5 hover:bg-cyan-500/20 transition-colors"
                     disabled={isUploading}
                     title="Upload Frame for AI Detection"
                   >
                     <UploadCloud className="w-3.5 h-3.5 text-cyan-400" />
                   </button>
                 </>
              )}
              <button className="bg-black/50 backdrop-blur-sm rounded-md p-1.5 hover:bg-cyan-500/20 transition-colors">
                <Maximize2 className="w-3.5 h-3.5 text-white" />
              </button>
            </div>
          </div>
        </div>

        {/* Animated scan line  */}
        {streamStatus === 'LIVE' && (
          <div className="absolute inset-0 overflow-hidden pointer-events-none">
            <div
              className="absolute left-0 right-0 h-px bg-gradient-to-r from-transparent via-cyan-400/30 to-transparent animate-scan-line"
            />
          </div>
        )}
      </div>

      {/* Info Strip */}
      <div className="px-4 py-3 border-t border-slate-700/20">
        <h3 className="text-sm font-semibold text-white truncate leading-tight" title={camera.camera_name}>
          {camera.camera_name}
        </h3>
        <p className="text-xs text-slate-400 truncate mt-0.5 leading-tight" title={camera.location}>
          {camera.location}
        </p>
        <div className="flex items-center justify-between mt-2">
          <div className="flex items-center gap-1.5">
            <Clock className="w-3 h-3 text-slate-500 shrink-0" />
            <span className="text-xs text-slate-500">{formatTime(camera.last_active)}</span>
          </div>
          <div className={cn('sv-badge text-[11px]', badgeStyles)}>
            {streamStatus}
          </div>
        </div>
      </div>
    </div>
  );
}

// Memoize: only re-render if camera data actually changed
export default React.memo(CameraCard, (prev, next) => 
  prev.camera.id === next.camera.id &&
  prev.camera.status === next.camera.status &&
  prev.camera.snapshot_url === next.camera.snapshot_url &&
  prev.camera.last_active === next.camera.last_active &&
  prev.delay === next.delay
);
