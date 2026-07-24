'use client';

// ============================================================
// SafeVision AI — Cross-Camera Tracking Page
// ============================================================

import React, { useState, useMemo } from 'react';
import PoliceDashboardLayout from '@/components/layout/PoliceDashboardLayout';

const mockMovementLogs = [
  { id: 'ml_1', personId: 'mp_1', cameraId: 'cam_1', timestamp: new Date(Date.now() - 3600000).toISOString(), confidence: 98, location: 'Main Gate', person_name: 'John Doe', person_image: '', camera_name: 'Main Gate' }
];

import {
  Route, Search, Clock, MapPin, Camera, ArrowRight,
  User, ChevronDown, ChevronUp, Target, Loader2
} from 'lucide-react';
import { cn, formatTime } from '@/lib/utils';
import SurveillanceMap from '@/components/maps/SurveillanceMap';
import { api } from '@/services/dbOperations';
import type { Alert, Camera as CameraType } from '@/types/database.types';
import type { MapMarker, GeoPoint } from '@/services/geo/mapService';
import { useMultiTableRealtime } from '@/hooks/useRealtimeSubscription';

export default function TrackingPage() {
  const [search, setSearch] = useState('');
  const [expandedPerson, setExpandedPerson] = useState<string | null>(null);
  
  const [alerts, setAlerts] = useState<Alert[]>([]);
  const [cameras, setCameras] = useState<CameraType[]>([]);
  const [loading, setLoading] = useState(true);

  const loadData = async () => {
    setLoading(true);
    const [alertsRes, camerasRes] = await Promise.all([
      api.alerts.get(),
      api.cameras.get()
    ]);
    setAlerts(alertsRes.data || []);
    setCameras(camerasRes.data || []);
    setLoading(false);
  };

  React.useEffect(() => {
    loadData();
  }, []);

  useMultiTableRealtime(['alerts', 'cameras'], () => {
    loadData();
  });

  const mapData = useMemo(() => {
    const markers: MapMarker[] = [];
    const coverageCircles: { lat: number; lng: number; radiusKm: number }[] = [];
    const heatmapPoints: { lat: number; lng: number; intensity: number }[] = [];
    
    // Show all online cameras as coverage
    cameras.filter(c => c.status === 'online').forEach(c => {
      if (c.latitude && c.longitude) {
        coverageCircles.push({ lat: c.latitude, lng: c.longitude, radiusKm: 0.5 });
        markers.push({
           id: c.id, type: 'camera', latitude: c.latitude, longitude: c.longitude, title: c.camera_name
        });
      }
    });

    // Show alerts 
    alerts.forEach(a => {
      if (a.latitude && a.longitude) {
        markers.push({
          id: a.id, type: a.status === 'active' ? 'alert' : 'report',
          latitude: a.latitude, longitude: a.longitude,
          title: `Detection: ${a.person_name}`, metadata: { confidence: a.confidence }
        });
        if (a.status === 'active') {
          heatmapPoints.push({ lat: a.latitude, lng: a.longitude, intensity: a.confidence / 100 });
        }
      }
    });

    return { markers, coverageCircles, heatmapPoints };
  }, [alerts, cameras]);

  // Group movements by person
  const personMovements = useMemo(() => {
    const grouped: Record<string, typeof mockMovementLogs> = {};
    mockMovementLogs.forEach((log) => {
      if (!grouped[log.person_name]) grouped[log.person_name] = [];
      grouped[log.person_name].push(log);
    });
    // Sort each person's logs by time
    Object.values(grouped).forEach((logs) =>
      logs.sort((a, b) => new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime())
    );
    return grouped;
  }, []);

  const filteredPersons = useMemo(() => {
    const keys = Object.keys(personMovements);
    if (!search) return keys;
    return keys.filter((name) =>
      name.toLowerCase().includes(search.toLowerCase())
    );
  }, [search, personMovements]);

  const toggleExpand = (name: string) => {
    setExpandedPerson((prev) => (prev === name ? null : name));
  };

  return (
    <PoliceDashboardLayout>
      <div className="space-y-6">
        {/* Header */}
        <div>
          <h1 className="text-2xl font-bold text-white flex items-center gap-3">
            <Route className="w-6 h-6 text-cyan-400" />
            Cross-Camera Tracking
          </h1>
          <p className="text-sm text-slate-400 mt-1">
            Track person movement across cameras
          </p>
        </div>

        {/* Search */}
        <div className="relative max-w-md">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by person name..."
            className="sv-input pl-10"
            id="tracking-search"
          />
        </div>

        {/* Tactical Map View */}
        <div className="bg-[#1a2340]/40 border border-white/5 rounded-2xl p-6 backdrop-blur-md">
          <h2 className="text-lg font-bold text-white mb-4 flex items-center gap-2">
            <Target className="w-5 h-5 text-emerald-400" /> Live Global Tracking Map
          </h2>
          <div className="w-full h-[500px]">
            {loading ? (
               <div className="w-full h-full bg-[#0a0f18] flex flex-col items-center justify-center border border-slate-800 rounded-xl">
                 <Loader2 className="w-8 h-8 text-cyan-500 animate-spin mb-3" />
                 <p className="text-slate-500 font-mono text-xs uppercase">Connecting to tracking grid...</p>
               </div>
            ) : mapData.markers.length > 0 ? (
               <SurveillanceMap 
                 markers={mapData.markers} 
                 coverageCircles={mapData.coverageCircles}
                 heatmapPoints={mapData.heatmapPoints}
                 className="w-full h-full"
               />
            ) : (
               <div className="w-full h-full bg-[#0a0f18] flex items-center justify-center border border-slate-800 rounded-xl">
                   <p className="text-slate-500 font-mono text-xs uppercase">No telemetry available</p>
               </div>
            )}
          </div>
        </div>

        {/* Person Movement Cards */}
        <div className="space-y-4">
          {filteredPersons.map((personName, pi) => {
            const movements = personMovements[personName];
            const isExpanded = expandedPerson === personName;
            const lastMovement = movements[movements.length - 1];

            return (
              <div
                key={personName}
                className="glass-card overflow-hidden animate-fade-in"
                style={{ animationDelay: `${pi * 0.08}s` }}
              >
                {/* Person header row */}
                <button
                  onClick={() => toggleExpand(personName)}
                  className="w-full flex items-center justify-between p-5 hover:bg-white/[0.02] transition-colors text-left"
                >
                  <div className="flex items-center gap-4">
                    <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-cyan-500/20 to-purple-500/20 border border-cyan-500/20 flex items-center justify-center">
                      <User className="w-6 h-6 text-cyan-400" />
                    </div>
                    <div>
                      <h3 className="text-lg font-semibold text-white">{personName}</h3>
                      <div className="flex items-center gap-3 mt-1">
                        <span className="text-xs text-slate-400 flex items-center gap-1">
                          <Camera className="w-3 h-3" />
                          {movements.length + 1} camera transitions
                        </span>
                        <span className="text-xs text-slate-500">•</span>
                        <span className="text-xs text-cyan-400/80 flex items-center gap-1">
                          <MapPin className="w-3 h-3" />
                          Last: {(lastMovement as any).to_location || (lastMovement as any).location}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-3">
                    {/* Quick movement preview */}
                    <div className="hidden md:flex items-center gap-1 text-xs text-slate-500">
                      {movements.slice(0, 3).map((m, i) => (
                        <React.Fragment key={m.id}>
                          {i === 0 && (
                            <span className="text-cyan-400/60 font-mono">{(m as any).from_camera || (m as any).camera_name}</span>
                          )}
                          <ArrowRight className="w-3 h-3 text-slate-600" />
                          <span className="text-cyan-400/60 font-mono">{(m as any).to_camera || (m as any).camera_name}</span>
                        </React.Fragment>
                      ))}
                      {movements.length > 3 && (
                        <span className="text-slate-600">+{movements.length - 3} more</span>
                      )}
                    </div>
                    {isExpanded ? (
                      <ChevronUp className="w-5 h-5 text-slate-500" />
                    ) : (
                      <ChevronDown className="w-5 h-5 text-slate-500" />
                    )}
                  </div>
                </button>

                {/* Expanded Timeline */}
                {isExpanded && (
                  <div className="border-t border-slate-700/30 p-5 animate-fade-in">
                    {/* Movement flow bar */}
                    <div className="mb-6 p-4 bg-slate-800/30 rounded-xl border border-slate-700/20">
                      <p className="text-xs text-slate-500 mb-3 uppercase tracking-wider font-semibold">Movement Flow</p>
                      <div className="flex items-center gap-2 overflow-x-auto pb-2">
                        <div className="flex items-center gap-1 bg-cyan-500/10 border border-cyan-500/20 rounded-lg px-3 py-1.5 shrink-0">
                          <Camera className="w-3.5 h-3.5 text-cyan-400" />
                          <span className="text-sm font-mono text-cyan-400">{(movements[0] as any).from_camera || (movements[0] as any).camera_name}</span>
                        </div>
                        {movements.map((m) => (
                          <React.Fragment key={m.id}>
                            <ArrowRight className="w-4 h-4 text-slate-600 shrink-0" />
                            <div className="flex items-center gap-1 bg-cyan-500/10 border border-cyan-500/20 rounded-lg px-3 py-1.5 shrink-0">
                              <Camera className="w-3.5 h-3.5 text-cyan-400" />
                              <span className="text-sm font-mono text-cyan-400">{(m as any).to_camera || (m as any).camera_name}</span>
                            </div>
                          </React.Fragment>
                        ))}
                      </div>
                    </div>

                    {/* Timeline */}
                    <div className="relative pl-8">
                      <div className="timeline-line" />

                      {/* Start point */}
                      <div className="relative pb-6">
                        <div className="timeline-dot absolute left-[-25px]" />
                        <div className="ml-3 glass-card p-3 inline-block">
                          <div className="flex items-center gap-3">
                            <div>
                              <p className="text-sm font-semibold text-white">{(movements[0] as any).from_location || (movements[0] as any).location}</p>
                              <p className="text-xs text-cyan-400 font-mono">{(movements[0] as any).from_camera || (movements[0] as any).camera_name}</p>
                            </div>
                            <div className="flex items-center gap-1 text-xs text-slate-400">
                              <Clock className="w-3 h-3" />
                              {formatTime(movements[0].timestamp)}
                            </div>
                          </div>
                        </div>
                      </div>

                      {/* Movement entries */}
                      {movements.map((movement) => (
                        <div key={movement.id} className="relative pb-6">
                          <div className="timeline-dot absolute left-[-25px]" style={{ background: '#8b5cf6', boxShadow: '0 0 8px rgba(139,92,246,0.5)' }} />
                          <div className="ml-3 glass-card p-3 inline-block">
                            <div className="flex items-center gap-3">
                              <div>
                                <p className="text-sm font-semibold text-white">{(movement as any).to_location || (movement as any).location}</p>
                                <p className="text-xs text-purple-400 font-mono">{(movement as any).to_camera || (movement as any).camera_name}</p>
                              </div>
                              <div className="flex items-center gap-1 text-xs text-slate-400">
                                <Clock className="w-3 h-3" />
                                {formatTime(movement.timestamp)}
                              </div>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {filteredPersons.length === 0 && (
          <div className="text-center py-16">
            <Route className="w-12 h-12 text-slate-600 mx-auto mb-3" />
            <p className="text-slate-400">No tracking data found.</p>
          </div>
        )}
      </div>
    </PoliceDashboardLayout>
  );
}
