"use client";

import React, { useEffect, useRef, useState } from 'react';
import { Loader2, VideoOff } from 'lucide-react';

interface WebRTCPlayerProps {
  cameraId: string;
  streamUrl?: string; // Kept for prop compatibility but unused internally
  className?: string;
  onStatusChange?: (status: 'CONNECTING' | 'LIVE' | 'RECONNECTING' | 'OFFLINE' | 'ERROR') => void;
}

// Global counter for debugging exact mount count across the whole app
let globalMountedInstances = 0;

export function WebRTCPlayer({ cameraId, className, onStatusChange }: WebRTCPlayerProps) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const pcRef = useRef<RTCPeerConnection | null>(null);
  const failedAttemptsRef = useRef(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const mediaMtxUrl = process.env.NEXT_PUBLIC_MEDIAMTX_URL || 'http://localhost:8889';

  useEffect(() => {
    globalMountedInstances++;
    const instanceId = Math.random().toString(36).substring(2, 9);
    console.log(`[WebRTC-${instanceId}] MOUNTED for camera: ${cameraId}. Total global mounted: ${globalMountedInstances}`);

    let active = true;
    let retryTimeout: NodeJS.Timeout;
    let abortController = new AbortController();
    let whepSessionUrl: string | null = null;
    let localStream: MediaStream | null = null;

    const cleanupCurrentSession = () => {
      console.log(`[WebRTC-${instanceId}] Executing cleanupCurrentSession...`);
      
      // 1. Abort any pending WHEP POST requests
      abortController.abort();
      abortController = new AbortController(); // Create fresh controller for next attempt

      // 2. Stop all MediaStream tracks
      if (localStream) {
        localStream.getTracks().forEach(track => track.stop());
        localStream = null;
      }

      // 3. Remove event listeners and close RTCPeerConnection
      if (pcRef.current) {
        pcRef.current.ontrack = null;
        pcRef.current.onconnectionstatechange = null;
        pcRef.current.oniceconnectionstatechange = null;
        pcRef.current.onsignalingstatechange = null;
        pcRef.current.onicegatheringstatechange = null;
        pcRef.current.close();
        pcRef.current = null;
        console.log(`[WebRTC-${instanceId}] PeerConnection closed`);
      }

      // 4. Send HTTP DELETE to teardown WHEP session on MediaMTX
      if (whepSessionUrl) {
        const urlToDelete = whepSessionUrl;
        whepSessionUrl = null; // Clear immediately to prevent duplicate deletes
        console.log(`[WebRTC-${instanceId}] Sending HTTP DELETE to:`, urlToDelete);
        
        // keepalive: true ensures the DELETE is sent even if the browser is navigating away
        fetch(urlToDelete, { method: 'DELETE', keepalive: true })
          .then(res => console.log(`[WebRTC-${instanceId}] DELETE response: ${res.status} ${res.statusText}`))
          .catch(err => console.error(`[WebRTC-${instanceId}] Failed to DELETE WHEP session:`, err));
      } else {
        console.log(`[WebRTC-${instanceId}] No WHEP session URL to delete.`);
      }
    };

    async function startStream() {
      if (!active) return;
      
      // Ensure previous session is entirely cleaned up before starting a new one
      cleanupCurrentSession();

      const timestamp = new Date().toISOString();
      console.log(`[WebRTC-${instanceId}] [${timestamp}] Starting stream for camera: ${cameraId}`);
      onStatusChange?.('CONNECTING');

      const currentPc = new RTCPeerConnection({
        iceServers: [{ urls: 'stun:stun.l.google.com:19302' }]
      });
      pcRef.current = currentPc;

      try {
        currentPc.addTransceiver('video', { direction: 'recvonly' });

        currentPc.ontrack = (event) => {
          if (videoRef.current && event.streams[0]) {
            localStream = event.streams[0];
            videoRef.current.srcObject = event.streams[0];
            videoRef.current.play().catch(e => {
              console.error('[WebRTC] Video play failed:', e);
            });
            setLoading(false);
            setError(null);
            failedAttemptsRef.current = 0; // Reset counter on success
            onStatusChange?.('LIVE');
          }
        };

        currentPc.onconnectionstatechange = () => {
          console.log(`[WebRTC-${instanceId}] connectionState -> ${currentPc.connectionState}`);
          if (currentPc.connectionState === 'failed' || currentPc.connectionState === 'disconnected' || currentPc.connectionState === 'closed') {
            // Only trigger reconnect if this is still the active peer connection
            if (active && pcRef.current === currentPc) {
              console.log(`[WebRTC-${instanceId}] Connection lost. Triggering reconnect...`);
              setLoading(true);
              onStatusChange?.('RECONNECTING');
              clearTimeout(retryTimeout);
              retryTimeout = setTimeout(() => {
                if (active) startStream();
              }, 1000);
            }
          }
        };

        const offer = await currentPc.createOffer();
        await currentPc.setLocalDescription(offer);

        if (currentPc.iceGatheringState !== 'complete') {
          await new Promise<void>((resolve) => {
            const checkState = () => {
              if (currentPc.iceGatheringState === 'complete') {
                currentPc.removeEventListener('icegatheringstatechange', checkState);
                resolve();
              }
            };
            currentPc.addEventListener('icegatheringstatechange', checkState);
            setTimeout(() => {
              currentPc.removeEventListener('icegatheringstatechange', checkState);
              resolve();
            }, 500); // Fast timeout for local ICE
          });
        }

        const safeCameraId = encodeURIComponent(cameraId);
        const whepUrl = `${mediaMtxUrl}/${safeCameraId}/whep`;
        
        const res = await fetch(whepUrl, {
          method: 'POST',
          headers: { 'Content-Type': 'application/sdp' },
          body: currentPc.localDescription?.sdp,
          signal: abortController.signal
        });

        if (!res.ok) {
          const errText = await res.text().catch(() => 'No response body');
          if (res.status === 404) {
             throw new Error(`404_TRANSIENT:${errText}`);
          }
          throw new Error(`MediaMTX WHEP failed: ${res.statusText} - ${errText}`);
        }

        const locationHeader = res.headers.get('Location');
        if (locationHeader) {
          whepSessionUrl = locationHeader.startsWith('http') 
            ? locationHeader 
            : new URL(locationHeader, whepUrl).toString();
          console.log(`[WebRTC-${instanceId}] WHEP Session Location set:`, whepSessionUrl);
        } else {
          console.warn(`[WebRTC-${instanceId}] WHEP POST succeeded but NO Location header was exposed. Session cleanup may fail!`);
        }

        const answerSdp = await res.text();
        if (active && pcRef.current === currentPc) {
          await currentPc.setRemoteDescription({ type: 'answer', sdp: answerSdp });
        }
      } catch (err: any) {
        if (active && err.name !== 'AbortError' && pcRef.current === currentPc) {
          failedAttemptsRef.current++;
          const is404 = err.message.startsWith('404_TRANSIENT:');
          const maxTransientRetries = 10; // ~15 seconds of transient waiting before showing error
          
          if (is404 && failedAttemptsRef.current <= maxTransientRetries) {
            console.log(`[WebRTC-${instanceId}] Camera stream not publishing yet (404). Waiting... (${failedAttemptsRef.current}/${maxTransientRetries})`);
            // Keep loading true, no error
            onStatusChange?.('CONNECTING');
          } else {
            console.error(`[WebRTC-${instanceId}] Error in startStream:`, err);
            const displayError = is404 
                ? 'Camera stream not found. Is the AI pipeline running?'
                : `MediaMTX Connection Failed: ${err.message.replace('404_TRANSIENT:', '')}. Retrying...`;
            setError(displayError);
            setLoading(false);
            onStatusChange?.('ERROR');
          }
          
          clearTimeout(retryTimeout);
          retryTimeout = setTimeout(() => {
            if (active) {
               // Only emit RECONNECTING if we are actually showing an error, otherwise we stay CONNECTING
               if (!is404 || failedAttemptsRef.current > maxTransientRetries) {
                 onStatusChange?.('RECONNECTING');
               }
               startStream();
            }
          }, 1500);
        }
      }
    }

    startStream();

    return () => {
      console.log(`[WebRTC-${instanceId}] UNMOUNTING for camera: ${cameraId}`);
      active = false;
      clearTimeout(retryTimeout);
      cleanupCurrentSession();
      globalMountedInstances--;
      console.log(`[WebRTC-${instanceId}] Total global mounted: ${globalMountedInstances}`);
    };
  }, [cameraId, mediaMtxUrl]);

  return (
    <div className={`relative ${className || ''}`}>
      {loading && !error && (
        <div className="absolute inset-0 flex items-center justify-center bg-black/60 z-10">
          <Loader2 className="w-8 h-8 text-cyan-400 animate-spin" />
        </div>
      )}
      {error && (
        <div className="absolute inset-0 flex flex-col items-center justify-center bg-black/80 z-10 gap-2 p-4">
          <VideoOff className="w-6 h-6 text-slate-500" />
          <p className="text-red-400 text-xs text-center break-words max-w-full">{error}</p>
        </div>
      )}
      <video
        ref={videoRef}
        autoPlay
        playsInline
        muted
        className="w-full h-full object-cover"
      />
      {/* Live indicator */}
      <div className="absolute top-2 left-2 z-30 flex items-center gap-1.5 bg-black/60 backdrop-blur-sm rounded-md px-2 py-0.5">
        <div className="w-1.5 h-1.5 rounded-full bg-red-500 animate-pulse" />
        <span className="text-[10px] font-mono text-red-400 uppercase tracking-wider">Live</span>
      </div>
    </div>
  );
}
