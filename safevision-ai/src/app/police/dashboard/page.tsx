'use client';

// ============================================================
// SafeVision AI — Police Dashboard (Enhanced with Analytics)
// ============================================================

import React from 'react';
import PoliceDashboardLayout from '@/components/layout/PoliceDashboardLayout';
import StatCard from '@/components/dashboard/StatCard';
import CameraCard from '@/components/dashboard/CameraCard';
import AlertCard from '@/components/dashboard/AlertCard';
import ConnectionHealthBadge from '@/components/pipeline/ConnectionHealthBadge';
const mockStats = { activeCameras: 0, missingPersons: 0, alerts: 0, activeOfficers: 0 };
import { api } from '@/services/dbOperations';
import { useMultiTableRealtime } from '@/hooks/useRealtimeSubscription';
import type { Alert, Camera as CameraType, DetectionRecord, MissingPerson, CameraStationAccess, ResolvedCase } from '@/types/database.types';
import {
  Camera,
  Users,
  UserCheck,
  Bell,
  Activity,
  Loader2,
  Clock,
  Wifi,
  WifiOff
} from 'lucide-react';
import Link from 'next/link';
import { useAuth } from '@/context/AuthContext';

export default function PoliceDashboardPage() {
  const { user } = useAuth();
  const [alerts, setAlerts] = React.useState<Alert[]>([]);
  const [cameras, setCameras] = React.useState<CameraType[]>([]);
  const [detections, setDetections] = React.useState<DetectionRecord[]>([]);
  const [missingPersons, setMissingPersons] = React.useState<MissingPerson[]>([]);
  const [resolvedCases, setResolvedCases] = React.useState<ResolvedCase[]>([]);
  const [cameraAccess, setCameraAccess] = React.useState<CameraStationAccess[]>([]);
  const [systemHealth, setSystemHealth] = React.useState<any>(null);
  const [loading, setLoading] = React.useState(true);
  const loadedRef = React.useRef(false);

  const loadDashboard = React.useCallback(async () => {
    if (!loadedRef.current) setLoading(true);
    const options = { eq: { station_id: user?.policeStationId } };
    
    // Fetch system health without crashing
    const healthPromise = fetch('http://127.0.0.1:8000/api/v1/system/health')
      .then(r => r.ok ? r.json() : null)
      .catch(() => null);

    try {
      const [alertsRes, camerasRes, detRes, mpRes, healthRes, accessRes, resolvedRes] = await Promise.all([
        api.alerts.get(),
        api.cameras.get(),
        api.detectionRecords.get(),
        api.missingPersons.get(),
        healthPromise,
        api.cameraAccess.getByStation(user?.policeStationId || ''),
        api.resolvedCases.get()
      ]);
      if (alertsRes?.data) setAlerts(alertsRes.data);
      if (camerasRes?.data) setCameras(camerasRes.data);
      if (detRes?.data) setDetections(detRes.data);
      if (mpRes?.data) setMissingPersons(mpRes.data);
      if (healthRes) setSystemHealth(healthRes);
      if (accessRes?.data) setCameraAccess(accessRes.data);
      if (resolvedRes?.data) setResolvedCases(resolvedRes.data);
    } catch (err) {
      console.error('Failed to load dashboard:', err);
    } finally {
      loadedRef.current = true;
      setLoading(false);
    }
  }, [user]);

  React.useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  // Realtime subscription — only listen to tables that affect dashboard counters
  useMultiTableRealtime(['alerts', 'cameras', 'detection_records', 'missing_persons', 'resolved_cases', 'camera_station_access'], () => {
    loadDashboard();
  });

  const isMyStation = React.useCallback((sid?: string | null) => {
    if (user?.role === 'admin') return true;
    const uStation = String((user as any)?.policeStationId || '').toLowerCase().trim();
    const rStation = String(sid || '').toLowerCase().trim();
    return !!uStation && uStation === rStation;
  }, [user]);

  const stationAlerts = React.useMemo(() => 
    alerts
      .filter(a => isMyStation(a.station_id))
      .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()),
    [alerts, isMyStation]
  );
  const recentAlerts = React.useMemo(() => 
    stationAlerts
      .filter(a => ['new', 'active', 'investigating', 'under_review'].includes(a.status))
      .slice(0, 5), 
    [stationAlerts]
  );
  const stationCameras = React.useMemo(() => 
    cameras.filter(c => isMyStation(c.station_id) || cameraAccess.some(acc => acc.camera_id === c.id)),
    [cameras, cameraAccess, isMyStation]
  );
  const displayCameras = React.useMemo(() => stationCameras.slice(0, 4), [stationCameras]);

  // Analytics — memoized
  const { onlineCams, offlineCams, activeAlerts, investigatingAlerts, solvedAlerts } = React.useMemo(() => ({
    onlineCams: stationCameras.filter(c => c.status === 'online').length,
    offlineCams: stationCameras.filter(c => c.status === 'offline').length,
    activeAlerts: stationAlerts.filter(a => a.status === 'active' || a.status === 'new').length,
    investigatingAlerts: stationAlerts.filter(a => a.status === 'investigating' || a.status === 'under_review').length,
    solvedAlerts: stationAlerts.filter(a => a.status === 'solved' || a.status === 'resolved').length,
  }), [stationCameras, stationAlerts]);

  const { totalDetections, matchedDetections, unmatchedDetections, mostActiveCamera, aiAccuracy } = React.useMemo(() => {
    const stationDets = detections.filter(d => isMyStation(d.station_id));
    const matched = stationDets.filter(d => ['matched', 'confirmed'].includes(d.status));
    
    const acc = matched.length > 0 
      ? matched.reduce((sum, d) => sum + (d.confidence || 0), 0) / matched.length 
      : 0;

    const getMostFrequent = (arr: string[]) => {
      if (arr.length === 0) return 'N/A';
      const counts = arr.reduce((acc, val) => { acc[val] = (acc[val] || 0) + 1; return acc; }, {} as Record<string, number>);
      return Object.keys(counts).reduce((a, b) => counts[a] > counts[b] ? a : b);
    };

    let hotCamId = getMostFrequent(stationDets.map(d => d.camera_id).filter(Boolean) as string[]);
    let hotCamName = hotCamId;
    if (hotCamId !== 'N/A') {
      const c = cameras.find(cam => cam.id === hotCamId);
      if (c && c.camera_name) hotCamName = c.camera_name;
    }

    return {
      totalDetections: stationDets.length,
      matchedDetections: matched.length,
      unmatchedDetections: stationDets.filter(d => d.status === 'unmatched').length,
      mostActiveCamera: hotCamName,
      aiAccuracy: acc
    };
  }, [detections, cameras, isMyStation]);

  const { activeCases, recoveredCases } = React.useMemo(() => {
    const stationMp = missingPersons.filter(mp => isMyStation(mp.police_station_id));
    return {
      activeCases: stationMp.filter(mp => mp.status === 'missing').length,
      recoveredCases: resolvedCases.length,
    };
  }, [missingPersons, resolvedCases, isMyStation]);

  return (
    <PoliceDashboardLayout>
      <div className="space-y-6">
        {/* Page Header */}
        <div className="flex items-center justify-between flex-wrap gap-3">
          <div>
            <h1 className="text-2xl font-bold text-white tracking-tight truncate max-w-full capitalize" title={user?.policeStationName ? `${user.policeStationName} Station Dashboard` : 'Station Dashboard'}>
              {user?.policeStationName ? `${user.policeStationName} Station Dashboard` : 'Station Dashboard'}
            </h1>
            <p className="text-sm text-slate-400 mt-1">Real-time surveillance overview for your jurisdiction</p>
          </div>
          <div className="flex items-center gap-3">
            <ConnectionHealthBadge />
            <div className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-blue-500/10 border border-blue-500/20">
              <div className="w-2 h-2 rounded-full bg-blue-400 animate-pulse" />
              <span className="text-xs font-medium text-blue-400">Secure Uplink Active</span>
            </div>
          </div>
        </div>

        {/* Stats Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
          <StatCard icon={Camera} label="Cameras" value={`${onlineCams}/${stationCameras.length}`} subtitle="Online / Total" accentClass="stat-card-blue" delay={1} />
          <StatCard icon={Bell} label="Active Alerts" value={activeAlerts} subtitle="Current matches" trend={{ value: `Live`, positive: false }} accentClass="stat-card-red" delay={2} />
          <StatCard icon={Users} label="Active Cases" value={activeCases} subtitle="Being searched" accentClass="stat-card-amber" delay={3} />
          <StatCard icon={UserCheck} label="Recovered" value={recoveredCases} subtitle="By this station" accentClass="stat-card-green" delay={4} />
          <StatCard icon={Activity} label="AI Status" value={systemHealth?.ai_online ? 'Online' : 'Offline'} subtitle={systemHealth?.ai_online ? `${systemHealth.processing_fps?.toFixed(0) || 15} FPS` : 'System down'} accentClass={systemHealth?.ai_online ? "stat-card-green" : "stat-card-red"} delay={5} />
        </div>

        {loading ? (
          <div className="flex flex-col items-center justify-center py-20 text-blue-500">
            <Loader2 className="w-10 h-10 animate-spin mb-4" />
            <p className="text-slate-400 font-medium">Loading live dashboard feeds...</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            
            {/* Recent Alerts Section (Main Focus) */}
            <div className="lg:col-span-2">
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-lg font-semibold text-white flex items-center gap-2 tracking-tight">
                  <Bell className="w-5 h-5 text-red-400" />
                  Recent AI Matches
                </h2>
                <Link href="/police/alerts" className="text-sm text-blue-400 hover:text-blue-300 transition-colors">
                  View All Alerts →
                </Link>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {recentAlerts.length > 0 ? (
                  recentAlerts.map((alert, i) => (
                    <div key={alert.id} onClick={() => { window.location.href=`/police/alerts/${alert.id}`; }} className="cursor-pointer">
                      <AlertCard alert={alert} delay={i} />
                    </div>
                  ))
                ) : (
                   <div className="col-span-full text-center py-10 bg-[#111827]/50 rounded-2xl border border-white/5">
                     <p className="text-slate-500">No recent alerts in your jurisdiction.</p>
                   </div>
                )}
              </div>
            </div>

            {/* Camera Health Summary */}
            <div>
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-lg font-semibold text-white flex items-center gap-2 tracking-tight">
                  <Camera className="w-5 h-5 text-blue-400" />
                  Camera Health
                </h2>
                <Link href="/police/cameras" className="text-sm text-blue-400 hover:text-blue-300 transition-colors">
                  Manage →
                </Link>
              </div>
              <div className="bg-[#111827]/50 rounded-2xl border border-white/5 overflow-hidden flex flex-col gap-[1px]">
                {stationCameras.length > 0 ? (
                  stationCameras.map(camera => (
                    <div key={camera.id} className="bg-[#1a2340]/40 p-4 flex items-center justify-between hover:bg-[#1a2340]/60 transition-colors">
                      <div>
                         <p className="text-sm font-semibold text-white">{camera.camera_name || camera.id}</p>
                         <p className="text-xs text-slate-400 flex items-center gap-1 mt-1">
                           <Clock className="w-3 h-3" />
                           {new Date(camera.last_active_at || camera.created_at || Date.now()).toLocaleTimeString()}
                         </p>
                      </div>
                      <div className="flex items-center gap-2">
                        {camera.status === 'online' ? (
                          <div className="flex items-center gap-1.5 px-2 py-1 rounded-full bg-green-500/10 border border-green-500/20 text-green-400 text-xs font-medium">
                            <Wifi className="w-3 h-3" /> Online
                          </div>
                        ) : (
                           <div className="flex items-center gap-1.5 px-2 py-1 rounded-full bg-red-500/10 border border-red-500/20 text-red-400 text-xs font-medium">
                            <WifiOff className="w-3 h-3" /> Offline
                          </div>
                        )}
                      </div>
                    </div>
                  ))
                ) : (
                   <div className="p-6 text-center text-slate-500 text-sm">
                     No cameras assigned.
                   </div>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </PoliceDashboardLayout>
  );
}
