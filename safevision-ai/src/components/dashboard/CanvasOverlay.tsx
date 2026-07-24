"use client";

import React, { useEffect, useRef } from 'react';

interface TelemetryEvent {
  camera_id: string;
  track_id: number;
  bbox: [number, number, number, number];
  status: string;
  name: string | null;
  confidence: number;
  timestamp: number;
}

interface CanvasOverlayProps {
  cameraId: string;
  className?: string;
  aiFrameWidth?: number;
  aiFrameHeight?: number;
}

export function CanvasOverlay({ cameraId, className, aiFrameWidth = 640, aiFrameHeight = 360 }: CanvasOverlayProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const eventsRef = useRef<TelemetryEvent[]>([]);
  const wsRef = useRef<WebSocket | null>(null);
  const animationFrameRef = useRef<number | null>(null);

  useEffect(() => {
    // 1. Connect to WebSocket
    const wsUrl = process.env.NEXT_PUBLIC_WS_URL || 'ws://127.0.0.1:8000';
    const ws = new WebSocket(`${wsUrl}/api/pipeline/telemetry/ws`);
    wsRef.current = ws;

    ws.onmessage = (event) => {
      try {
        console.log("Telemetry raw data:", event.data);
        const data = JSON.parse(event.data);
        if (data.type === 'telemetry' && data.events) {
          // Filter events for this camera
          const camEvents = data.events.filter((e: TelemetryEvent) => e.camera_id === cameraId);
          if (camEvents.length > 0) {
             // Overwrite current events with latest frame
             eventsRef.current = camEvents;
          }
        }
      } catch (err) {
        console.error("Telemetry parse error", err);
      }
    };

    return () => {
      ws.close();
    };
  }, [cameraId]);

  useEffect(() => {
    // 2. Render Loop via requestAnimationFrame
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Resize canvas internal buffer to match its CSS display size for 1:1 pixel mapping
    const updateCanvasSize = () => {
      const rect = canvas.getBoundingClientRect();
      if (canvas.width !== rect.width || canvas.height !== rect.height) {
        canvas.width = rect.width;
        canvas.height = rect.height;
      }
    };

    const render = () => {
      updateCanvasSize();
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      const events = eventsRef.current;
      const now = Date.now() / 1000;

      for (const ev of events) {
        // Simple decay: if event is older than 2.0s, don't draw it (AI might run at 1-3 FPS on CPU)
        if (now - ev.timestamp > 2.0) continue;

        const [x1, y1, x2, y2] = ev.bbox;
        const w = x2 - x1;
        const h = y2 - y1;

        // Scale bbox from AI frame resolution to current canvas resolution
        const scaleX = canvas.width / aiFrameWidth;
        const scaleY = canvas.height / aiFrameHeight;

        const sx = x1 * scaleX;
        const sy = y1 * scaleY;
        const sw = w * scaleX;
        const sh = h * scaleY;

        // Draw Box
        ctx.strokeStyle = ev.name ? '#00FF00' : '#00FFFF'; // Green if confirmed, Cyan if scanning
        ctx.lineWidth = 2;
        ctx.strokeRect(sx, sy, sw, sh);

        // Draw Label Background
        ctx.fillStyle = ev.name ? '#00FF00' : '#00FFFF';
        ctx.fillRect(sx, sy - 20, Math.max(sw, 120), 20);

        // Draw Label Text
        ctx.fillStyle = '#000000';
        ctx.font = 'bold 12px monospace';
        const labelText = ev.name ? `MISSING: ${ev.name}` : `Scanning... [ID: ${ev.track_id}]`;
        ctx.fillText(labelText, sx + 4, sy - 6);
      }

      animationFrameRef.current = requestAnimationFrame(render);
    };

    render();

    return () => {
      if (animationFrameRef.current) cancelAnimationFrame(animationFrameRef.current);
    };
  }, [aiFrameWidth, aiFrameHeight]);

  return (
    <canvas
      ref={canvasRef}
      width={aiFrameWidth}
      height={aiFrameHeight}
      className={className}
      style={{ pointerEvents: 'none', position: 'absolute', top: 0, left: 0, width: '100%', height: '100%' }} // Ensure overlay
    />
  );
}
