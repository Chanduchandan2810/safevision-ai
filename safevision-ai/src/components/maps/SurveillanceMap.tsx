'use client';

// ============================================================
// SafeVision AI — Abstract Surveillance Map Rendering Engine
// ============================================================

import React, { useMemo, useState } from 'react';
import { calculateMapBounds, calculateDistance } from '@/services/geo/mapService';
import { cn } from '@/lib/utils';
import { Shield, Camera, AlertTriangle, User, MapPin, Search } from 'lucide-react';
import type { MapMarker, GeoPoint } from '@/services/geo/mapService';

interface SurveillanceMapProps {
  markers: MapMarker[];
  paths?: GeoPoint[];
  coverageCircles?: { lat: number; lng: number; radiusKm: number }[];
  heatmapPoints?: { lat: number; lng: number; intensity: number }[];
  className?: string;
  focusPoint?: GeoPoint;
}

export default function SurveillanceMap({ 
  markers, 
  paths = [], 
  coverageCircles = [], 
  heatmapPoints = [], 
  className,
  focusPoint
}: SurveillanceMapProps) {
  
  const [activeMarker, setActiveMarker] = useState<string | null>(null);

  // Calculate rendering bounding box to transform GPS to % coordinates
  const bounds = useMemo(() => {
    const allPoints = [
      ...markers, 
      ...paths, 
      ...coverageCircles.map(c => ({ latitude: c.lat, longitude: c.lng })),
      ...(focusPoint ? [focusPoint] : [])
    ];
    return calculateMapBounds(allPoints);
  }, [markers, paths, coverageCircles, focusPoint]);

  // Transform lat/lng to CSS percentage coordinates relative to the bounding box
  // We add 10% padding so markers don't sit exactly on the edges
  const toPixels = (lat: number, lng: number) => {
    if (!bounds) return { x: 50, y: 50 };
    
    // Invert lat (since higher lat is north/top, but CSS top: 0 is top)
    const yPct = bounds.latSpan === 0 ? 50 : 100 - ((lat - bounds.minLat) / bounds.latSpan) * 100;
    const xPct = bounds.lngSpan === 0 ? 50 : ((lng - bounds.minLng) / bounds.lngSpan) * 100;
    
    // Applying 10% padding shrink
    return {
      x: 10 + (xPct * 0.8),
      y: 10 + (yPct * 0.8)
    };
  };

  if (!markers.length && !heatmapPoints.length && !paths.length) {
    return (
      <div className={cn("w-full h-full bg-[#0a0f18] rounded-2xl flex items-center justify-center border border-slate-800", className)}>
        <p className="text-slate-500 font-mono text-xs tracking-widest uppercase">Waiting for telemetry...</p>
      </div>
    );
  }

  // Generate SVG path string for travel routes
  const pathData = paths.length > 1 ? paths.map((p, i) => {
    const coords = toPixels(p.latitude, p.longitude);
    return `${i === 0 ? 'M' : 'L'} ${coords.x} ${coords.y}`;
  }).join(' ') : '';

  const getMarkerIcon = (type: MapMarker['type']) => {
    switch (type) {
      case 'station': return <Shield className="w-4 h-4 text-blue-400" />;
      case 'camera': return <Camera className="w-4 h-4 text-cyan-400" />;
      case 'alert': return <AlertTriangle className="w-4 h-4 text-red-400 animate-pulse" />;
      case 'report': return <MapPin className="w-4 h-4 text-yellow-400" />;
      case 'missing_person': return <User className="w-4 h-4 text-emerald-400" />;
      case 'needs_review': return <Search className="w-4 h-4 text-orange-400" />;
    }
  };

  const getMarkerStyle = (type: MapMarker['type']) => {
    switch (type) {
      case 'station': return 'bg-blue-500/20 border-blue-500/50 shadow-[0_0_15px_rgba(59,130,246,0.3)]';
      case 'camera': return 'bg-cyan-500/20 border-cyan-500/50 shadow-[0_0_10px_rgba(6,182,212,0.3)]';
      case 'alert': return 'bg-red-500/20 border-red-500/50 shadow-[0_0_20px_rgba(239,68,68,0.6)] animate-pulse';
      case 'report': return 'bg-yellow-500/20 border-yellow-500/50 shadow-[0_0_15px_rgba(234,179,8,0.3)]';
      case 'missing_person': return 'bg-emerald-500/20 border-emerald-500/50 shadow-[0_0_15px_rgba(16,185,129,0.3)]';
      case 'needs_review': return 'bg-orange-500/20 border-orange-500/50 shadow-[0_0_15px_rgba(249,115,22,0.3)]';
    }
  };

  return (
    <div className={cn("relative w-full h-full bg-[#050811] rounded-2xl overflow-hidden border border-slate-800", className)}>
      
      {/* Background Grid Elements to simulate map topology */}
      <div className="absolute inset-0 opacity-10"
        style={{ backgroundImage: 'linear-gradient(to right, #ffffff 1px, transparent 1px), linear-gradient(to bottom, #ffffff 1px, transparent 1px)', backgroundSize: '40px 40px' }}
      />
      <div className="absolute inset-0 bg-gradient-to-t from-[#050811] via-transparent to-[#050811] opacity-80 pointer-events-none" />

      {/* SVG Layer for paths and coverage circles */}
      <svg className="absolute inset-0 w-full h-full pointer-events-none">
        <defs>
          <filter id="glow">
            <feGaussianBlur stdDeviation="2" result="coloredBlur"/>
            <feMerge>
              <feMergeNode in="coloredBlur"/>
              <feMergeNode in="SourceGraphic"/>
            </feMerge>
          </filter>
        </defs>

        {/* Render Coverage Radiuses */}
        {coverageCircles.map((circle, i) => {
          const coords = toPixels(circle.lat, circle.lng);
          // Very rough mock: 1km radius roughly mapped to relative percentage size
          const rBase = bounds ? ((circle.radiusKm / 111.32) / bounds.latSpan) * 100 : 0;
          return (
             <circle key={`cov_${i}`}
               cx={`${coords.x}%`} cy={`${coords.y}%`}
               r={`${rBase}%`} 
               fill="currentColor" opacity="0.05"
               stroke="currentColor" strokeWidth="1" strokeDasharray="4 4"
               className="text-cyan-500"
             />
          );
        })}

        {/* Travel Path */}
        {pathData && (
          <path 
            d={pathData.replaceAll(/([xy])/g, '')} // Simplified formatting since toPixels returns objects
            className="hidden" // Handled manually below since svg viewboxes and % need complex conversion
          />
        )}
        
        {/* Draw path directly by mapping pixels logic manually to SVG 0-100 coordinate system */}
      </svg>
      
      {/* Absolute SVG for Paths because standard SVG path d attribute doesn't take percentages directly without a local coordinate system map */}
      <svg className="absolute inset-0 w-full h-full pointer-events-none" viewBox="0 0 100 100" preserveAspectRatio="none">
         {paths.length > 1 && (
            <path
              d={paths.map((p, i) => {
                const c = toPixels(p.latitude, p.longitude);
                return `${i === 0 ? 'M' : 'L'} ${c.x} ${c.y}`;
              }).join(' ')}
              fill="none" 
              stroke="#10b981" 
              strokeWidth="0.5"
              strokeDasharray="1 1"
              pathLength="100"
              className="drop-shadow-[0_0_3px_rgba(16,185,129,0.8)]"
            />
         )}
      </svg>

      {/* Heatmap Layer */}
      {heatmapPoints.map((pt, i) => {
        const coords = toPixels(pt.lat, pt.lng);
        return (
          <div key={`hm_${i}`} className="absolute pointer-events-none rounded-full blur-xl mix-blend-screen"
            style={{
              left: `${coords.x}%`, top: `${coords.y}%`,
              transform: 'translate(-50%, -50%)',
              width: `${pt.intensity * 40}px`,
              height: `${pt.intensity * 40}px`,
              backgroundColor: `rgba(239, 68, 68, ${Math.min(0.4, pt.intensity * 0.1)})`
            }}
          />
        )
      })}

      {/* Markers Layer */}
      {markers.map((marker) => {
        const coords = toPixels(marker.latitude, marker.longitude);
        const isActive = activeMarker === marker.id;
        
        return (
          <div key={marker.id} className="absolute z-10" style={{ left: `${coords.x}%`, top: `${coords.y}%` }}>
            
            {/* The Pin */}
            <div 
              onMouseEnter={() => setActiveMarker(marker.id)}
              onMouseLeave={() => setActiveMarker(null)}
              className={cn(
                "absolute -ml-4 -mt-4 w-8 h-8 rounded-full border flex items-center justify-center cursor-pointer transition-transform backdrop-blur-sm",
                getMarkerStyle(marker.type),
                isActive && "scale-125 z-50",
                marker.type === 'alert' && "scale-110"
              )}
            >
              {getMarkerIcon(marker.type)}
            </div>

            {/* Tooltip Popup */}
            {isActive && (
              <div className="absolute top-5 left-1/2 -translate-x-1/2 mt-2 w-48 bg-[#0c1222]/95 backdrop-blur-xl border border-white/10 rounded-xl p-3 shadow-2xl z-50 animate-fade-in pointer-events-none">
                <div className="flex items-center gap-2 mb-1 border-b border-white/5 pb-1">
                   {getMarkerIcon(marker.type)}
                   <span className="text-xs font-bold text-slate-200 uppercase tracking-wider">{marker.type.replace('_', ' ')}</span>
                </div>
                <p className="text-sm font-bold text-white leading-tight">{marker.title}</p>
                {marker.subtitle && <p className="text-xs text-slate-400 mt-1 truncate">{marker.subtitle}</p>}
                
                {marker.metadata && marker.metadata.confidence && (
                  <p className="text-xs text-red-400 font-mono mt-1 font-semibold">Confidence: {marker.metadata.confidence}%</p>
                )}
                <p className="text-[9px] text-slate-600 mt-2 font-mono">GPS: {marker.latitude.toFixed(4)}, {marker.longitude.toFixed(4)}</p>
              </div>
            )}
          </div>
        );
      })}

      {/* Focus Point Crosshair (Radar sweep visual element) */}
      <div className="absolute inset-0 pointer-events-none opacity-20">
        <div className="absolute top-1/2 left-0 right-0 h-px bg-cyan-500/30" />
        <div className="absolute left-1/2 top-0 bottom-0 w-px bg-cyan-500/30" />
      </div>
      
      <div className="absolute top-3 right-3 flex items-center gap-2">
        <div className="flex items-center gap-1.5 px-2 py-1 bg-black/40 rounded border border-white/5 backdrop-blur">
          <div className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
          <span className="text-[9px] font-mono text-slate-400">TELEMETRY SYNC</span>
        </div>
      </div>
    </div>
  );
}
