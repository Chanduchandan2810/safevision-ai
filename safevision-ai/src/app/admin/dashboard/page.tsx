'use client';

// ============================================================
// SafeVision AI — Admin Dashboard (Enhanced with Analytics)
// ============================================================

import React from 'react';
import AdminDashboardLayout from '@/components/layout/AdminDashboardLayout';
import StatCard from '@/components/dashboard/StatCard';
import CameraCard from '@/components/dashboard/CameraCard';
import AlertCard from '@/components/dashboard/AlertCard';
import { BarChart, DonutChart, MiniStat } from '@/components/dashboard/AnalyticsCharts';
import PipelineStatusCard from '@/components/pipeline/PipelineStatusCard';
import CameraFeedStatus from '@/components/pipeline/CameraFeedStatus';
import ConnectionHealthBadge from '@/components/pipeline/ConnectionHealthBadge';
const mockStats = { activeCameras: 0, missingPersons: 0, alerts: 0, activeOfficers: 0 };
const mockSystemHealth: any[] = [];
import { api } from '@/services/dbOperations';
import { useMultiTableRealtime } from '@/hooks/useRealtimeSubscription';
import type { Alert, Camera as CameraType, DetectionRecord } from '@/types/database.types';
import {
  Camera,
  Users,
  Bell,
  Activity,
  Gauge,
  Wifi,
  HeartPulse,
  Database,
  Cpu,
  Server,
  Loader2,
  Shield,
  FileText,
  Upload,
  AlertTriangle,
  Target,
  Building,
  Trophy,
  Clock,
} from 'lucide-react';
import Link from 'next/link';

export default function AdminDashboardPage() {
  const [alerts, setAlerts] = React.useState<Alert[]>([]);
  const [cameras, setCameras] = React.useState<CameraType[]>([]);
  const [detections, setDetections] = React.useState<DetectionRecord[]>([]);
  const [stations, setStations] = React.useState<any[]>([]);
  const [missingPersons, setMissingPersons] = React.useState<any[]>([]);
  const [resolvedCases, setResolvedCases] = React.useState<any[]>([]);
  const [systemHealth, setSystemHealth] = React.useState<any>(null);
  const [loading, setLoading] = React.useState(true);
  const loadedRef = React.useRef(false);

  const loadDashboard = React.useCallback(async () => {
    if (!loadedRef.current) setLoading(true);
    const healthPromise = fetch(`${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000'}/api/v1/system/health`)
      .then(res => res.json())
      .catch(() => null);
      
    const [alertsRes, camerasRes, detRes, stationsRes, mpRes, rcRes, healthRes] = await Promise.all([
      api.alerts.get(),
      api.cameras.get(),
      api.detectionRecords.get(),
      api.stations.get(),
      api.missingPersons.get(),
      api.resolvedCases.get(),
      healthPromise
    ]);
    if (alertsRes.data) setAlerts(alertsRes.data);
    if (camerasRes.data) setCameras(camerasRes.data);
    if (detRes.data) setDetections(detRes.data);
    if (stationsRes.data) setStations(stationsRes.data);
    if (mpRes.data) setMissingPersons(mpRes.data);
    if (rcRes.data) setResolvedCases(rcRes.data);
    if (healthRes) setSystemHealth(healthRes);
    loadedRef.current = true;
    setLoading(false);
  }, []);

  React.useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  // Realtime subscription to auto-refresh dashboard data
  useMultiTableRealtime(['alerts', 'cameras', 'detection_records', 'missing_persons', 'resolved_cases'], () => {
    loadDashboard();
  });

  // Memoize computed values to prevent recalculation on every render
  const recentAlerts = React.useMemo(() => 
    [...alerts].sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()).slice(0, 5),
    [alerts]
  );
  const displayCameras = React.useMemo(() => cameras.slice(0, 4), [cameras]);

  const { onlineCams, offlineCams, maintenanceCams } = React.useMemo(() => ({
    onlineCams: cameras.filter(c => c.status === 'online').length,
    offlineCams: cameras.filter(c => c.status === 'offline').length,
    maintenanceCams: cameras.filter(c => c.status === 'maintenance').length,
  }), [cameras]);

  const { activeAlerts, investigatingAlerts, solvedAlerts, falseAlarms } = React.useMemo(() => ({
    activeAlerts: alerts.filter(a => a.status === 'active').length,
    investigatingAlerts: alerts.filter(a => a.status === 'investigating' || a.status === 'under_review').length,
    solvedAlerts: alerts.filter(a => a.status === 'solved' || a.status === 'resolved').length,
    falseAlarms: alerts.filter(a => a.status === 'false_alarm' || a.status === 'false_positive').length,
  }), [alerts]);

  const { totalDetections, matchedDetections, unmatchedDetections } = React.useMemo(() => ({
    totalDetections: detections.length,
    matchedDetections: detections.filter(d => ['matched', 'confirmed'].includes(d.status)).length,
    unmatchedDetections: detections.filter(d => d.status === 'unmatched').length,
  }), [detections]);
  
  const { mostActiveStation, mostActiveDistrict, mostActiveCamera } = React.useMemo(() => {
    const getMostFrequent = (arr: string[]) => {
      if (arr.length === 0) return 'N/A';
      const counts = arr.reduce((acc, val) => { acc[val] = (acc[val] || 0) + 1; return acc; }, {} as Record<string, number>);
      return Object.keys(counts).reduce((a, b) => counts[a] > counts[b] ? a : b);
    };
    return {
      mostActiveStation: getMostFrequent(detections.map(d => d.station_id).filter(Boolean) as string[]),
      mostActiveDistrict: getMostFrequent(detections.map(d => d.district || '').filter(Boolean) as string[]),
      mostActiveCamera: getMostFrequent(detections.map(d => d.camera_id).filter(Boolean) as string[]),
    };
  }, [detections]);

  const missingPersonsByDistrict = React.useMemo(() => {
    const districtCounts: Record<string, number> = {};
    
    missingPersons.forEach(mp => {
      const station = stations.find(s => s.id === mp.police_station_id);
      const location = station?.district || station?.city || station?.state || 'Unknown';
      districtCounts[location] = (districtCounts[location] || 0) + 1;
    });

    const colors = ['#06b6d4', '#8b5cf6', '#ec4899', '#f59e0b'];
    return Object.entries(districtCounts)
      .sort((a, b) => b[1] - a[1]) // Sort by count descending
      .slice(0, 4)
      .map(([label, value], index) => ({
        label,
        value,
        color: colors[index % colors.length]
      }));
  }, [missingPersons, stations]);

  const stationLeaderboard = React.useMemo(() => {
    return stations.map(st => {
      const activeHandled = missingPersons.filter(mp => mp.police_station_id === st.id).length;
      const resolvedHandled = resolvedCases.filter(rc => rc.reported_station_id === st.id).length;
      const totalHandled = activeHandled + resolvedHandled;
      
      const foundCount = resolvedCases.filter(rc => rc.found_by_station_id === st.id).length;
      const successPct = totalHandled > 0 ? ((foundCount / totalHandled) * 100) : 0;
      
      const formatHours = (hours: number) => {
        if (!hours || isNaN(hours)) return '0.0h';
        if (hours < 0.016) return '< 1m';
        const h = Math.floor(hours);
        const m = Math.round((hours - h) * 60);
        if (h === 0) return `${m}m`;
        if (m === 0) return `${h}h`;
        return `${h}h ${m}m`;
      };
      
      // Avg time for cases *found* by this station
      const foundCases = resolvedCases.filter(rc => rc.found_by_station_id === st.id);
      const avgTime = foundCases.length > 0 
        ? foundCases.reduce((sum, rc) => sum + (Number(rc.resolution_time_hours) || 0), 0) / foundCases.length 
        : 0;

      return {
        ...st,
        totalHandled,
        foundCount,
        successPct: successPct.toFixed(1),
        avgTimeHours: avgTime,
        avgTimeFormatted: formatHours(avgTime)
      };
    }).sort((a, b) => {
      const aSuccess = Number(a.successPct);
      const bSuccess = Number(b.successPct);
      if (bSuccess !== aSuccess) return bSuccess - aSuccess;
      if (b.foundCount !== a.foundCount) return b.foundCount - a.foundCount;
      return Number(a.avgTimeHours) - Number(b.avgTimeHours);
    }).slice(0, 5);
  }, [stations, missingPersons, resolvedCases]);

  const dashboardStats = React.useMemo(() => {
    const tCases = missingPersons.length + resolvedCases.length;
    const recCases = resolvedCases.length;
    
    const aiFound = resolvedCases.filter(rc => rc.found_method === 'AI_DETECTION').length;
    const manualFound = resolvedCases.filter(rc => rc.found_method === 'MANUAL').length;
    
    const avgResTime = recCases > 0 
      ? resolvedCases.reduce((sum, rc) => sum + (Number(rc.resolution_time_hours) || 0), 0) / recCases 
      : 0;

    const formatHours = (hours: number) => {
      if (!hours || isNaN(hours)) return '0.0h';
      if (hours < 0.016) return '< 1m';
      const h = Math.floor(hours);
      const m = Math.round((hours - h) * 60);
      if (h === 0) return `${m}m`;
      if (m === 0) return `${h}h`;
      return `${h}h ${m}m`;
    };

    const bestStation = stationLeaderboard[0]?.station_name || 'N/A';
    
    let mostReportsStation = 'N/A';
    let maxHandled = 0;
    stations.forEach(st => {
        const handled = missingPersons.filter(mp => mp.police_station_id === st.id).length + 
                        resolvedCases.filter(rc => rc.reported_station_id === st.id).length;
        if (handled > maxHandled) {
            maxHandled = handled;
            mostReportsStation = st.station_name;
        }
    });

    return {
      totalCases: tCases,
      activeCases: missingPersons.length,
      recoveredCases: recCases,
      recoveryRate: tCases > 0 ? ((recCases / tCases) * 100).toFixed(1) : '0.0',
      aiFound,
      manualFound,
      avgResTime: avgResTime.toFixed(1),
      bestStation,
      mostReportsStation,
      avgResTimeFormatted: formatHours(avgResTime),
    };
  }, [missingPersons, resolvedCases, stations, stationLeaderboard]);

  return (
    <AdminDashboardLayout>
      <div className="space-y-6">
        {/* Page Header */}
        <div className="flex items-center justify-between flex-wrap gap-3">
          <div>
            <h1 className="text-2xl font-bold text-white tracking-tight">System Admin Console</h1>
            <p className="text-sm text-slate-400 mt-1">Superuser access to global surveillance grid</p>
          </div>
          <div className="flex items-center gap-3">
            <ConnectionHealthBadge />
            <div className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-purple-500/10 border border-purple-500/20">
              <div className="w-2 h-2 rounded-full bg-purple-400 animate-pulse" />
              <span className="text-xs font-medium text-purple-400">Root Session Active</span>
            </div>
          </div>
        </div>

        {/* Global Network Stats */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-4 gap-4">
          <StatCard icon={Server} label="Total Cameras" value={cameras.length} subtitle={`${onlineCams} online, ${offlineCams} offline`} accentClass="stat-card-cyan" delay={1} />
          <StatCard icon={Building} label="Police Stations" value={stations.length} subtitle="Active on grid" accentClass="stat-card-blue" delay={2} />
          <StatCard icon={Bell} label="Alerts Today" value={activeAlerts + investigatingAlerts + solvedAlerts + falseAlarms} subtitle={`${activeAlerts} currently active`} trend={{ value: 'Live', positive: false }} accentClass="stat-card-red" delay={3} />
          <StatCard icon={Cpu} label="AI Pipeline" value={systemHealth?.ai_online ? 'Online' : 'Offline'} subtitle={systemHealth?.ai_online ? `${(systemHealth.processing_fps || 15).toFixed(0)} FPS` : 'System down'} accentClass={systemHealth?.ai_online ? "stat-card-green" : "stat-card-red"} delay={4} />
        </div>

        {/* Platform Success Analytics */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-4 gap-4">
          <StatCard icon={Target} label="Total Cases" value={dashboardStats.totalCases} subtitle="Reported lifetime" accentClass="stat-card-purple" delay={5} />
          <StatCard icon={Users} label="Active Search" value={dashboardStats.activeCases} subtitle="Currently missing" accentClass="stat-card-amber" delay={6} />
          <StatCard icon={Trophy} label="People Found" value={dashboardStats.recoveredCases} subtitle="Total recovered" accentClass="stat-card-green" delay={7} />
          <StatCard icon={Activity} label="Recovery Rate" value={`${dashboardStats.recoveryRate}%`} subtitle="Platform success" accentClass="stat-card-blue" delay={8} />
        </div>

        {/* Analytics Section */}
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
          <MiniStat label="Active Alerts" value={activeAlerts} icon={<AlertTriangle className="w-5 h-5" />} accentColor="#ef4444" trend={{ value: `+${activeAlerts}`, positive: false }} />
          <MiniStat label="Cases Investigating" value={investigatingAlerts} icon={<Shield className="w-5 h-5" />} accentColor="#f59e0b" />
          <MiniStat label="Resolved Today" value={solvedAlerts} icon={<Users className="w-5 h-5" />} accentColor="#22c55e" trend={{ value: '+3', positive: true }} />
          <MiniStat label="Upload Queue" value={0} icon={<Upload className="w-5 h-5" />} accentColor="#8b5cf6" />
        </div>

        {/* Secondary Analytics Section (Detections Breakdown) */}
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-6 gap-2">
          <MiniStat label="Total Tracks" value={totalDetections} icon={<Activity className="w-4 h-4" />} accentColor="#3b82f6" />
          <MiniStat label="Matches" value={matchedDetections} icon={<Target className="w-4 h-4" />} accentColor="#ef4444" />
          <MiniStat label="Routine" value={unmatchedDetections} icon={<Users className="w-4 h-4" />} accentColor="#64748b" />
          <div className="bg-[#1a2340]/40 p-4 flex flex-col justify-between border border-cyan-500/20 rounded-xl relative overflow-hidden">
             <p className="text-[10px] uppercase font-bold tracking-widest text-slate-500 mb-1 z-10">Top Station</p>
             <p className="text-lg font-bold text-white z-10 truncate">{mostActiveStation}</p>
          </div>
          <div className="bg-[#1a2340]/40 p-4 flex flex-col justify-between border border-purple-500/20 rounded-xl relative overflow-hidden">
             <p className="text-[10px] uppercase font-bold tracking-widest text-slate-500 mb-1 z-10">Top District</p>
             <p className="text-lg font-bold text-white z-10 truncate">{mostActiveDistrict}</p>
          </div>
          <div className="bg-[#1a2340]/40 p-4 flex flex-col justify-between border border-emerald-500/20 rounded-xl relative overflow-hidden">
             <p className="text-[10px] uppercase font-bold tracking-widest text-slate-500 mb-1 z-10">Hot Camera</p>
             <p className="text-lg font-bold text-white z-10 truncate">{mostActiveCamera}</p>
          </div>
        </div>

        {loading ? (
          <div className="flex flex-col items-center justify-center py-20 text-purple-500">
            <Loader2 className="w-10 h-10 animate-spin mb-4" />
            <p className="text-slate-400 font-medium">Loading live dashboard feeds...</p>
          </div>
        ) : (
          <>
            {/* Charts Row */}
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
              <DonutChart
                title="Camera Status Distribution"
                data={[
                  { label: 'Online', value: onlineCams, color: '#22c55e' },
                  { label: 'Offline', value: offlineCams, color: '#ef4444' },
                  { label: 'Maintenance', value: maintenanceCams, color: '#f59e0b' },
                ]}
              />
              <BarChart
                title="Alerts by Status"
                data={[
                  { label: 'Active', value: activeAlerts, color: '#ef4444' },
                  { label: 'Investigating', value: investigatingAlerts, color: '#f59e0b' },
                  { label: 'Solved', value: solvedAlerts, color: '#22c55e' },
                  { label: 'False Alarm', value: falseAlarms, color: '#6b7280' },
                ]}
              />
              <BarChart
                title="Missing Persons by District"
                data={missingPersonsByDistrict.length > 0 ? missingPersonsByDistrict : [{ label: 'No Data', value: 0, color: '#4b5563' }]}
              />
            </div>

            <div className="mt-8 border-t border-white/5 pt-8">

              {/* Station Leaderboard */}
              <div className="mt-6 flex items-center justify-between mb-4">
                <h2 className="text-lg font-semibold text-white flex items-center gap-2 tracking-tight">
                  <Trophy className="w-5 h-5 text-yellow-400" />
                  Station Performance Leaderboard
                </h2>
              </div>
              <div className="bg-[#111827]/50 rounded-2xl border border-white/5 overflow-hidden">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-white/5 text-xs font-semibold text-slate-400 uppercase tracking-wider">
                      <th className="p-4">Station</th>
                      <th className="p-4">Handled</th>
                      <th className="p-4">Found</th>
                      <th className="p-4">Avg Time</th>
                      <th className="p-4">Success</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/5">
                    {stationLeaderboard.map((st, i) => (
                      <tr key={st.id} className="hover:bg-white/[0.02] transition-colors">
                        <td className="p-4">
                          <div className="flex items-center gap-3">
                            <div className={`flex items-center justify-center w-6 h-6 rounded-full font-bold text-xs ${i === 0 ? 'bg-yellow-500/20 text-yellow-400' : i === 1 ? 'bg-slate-300/20 text-slate-300' : i === 2 ? 'bg-amber-700/20 text-amber-500' : 'bg-white/5 text-slate-500'}`}>
                              {i + 1}
                            </div>
                            <span className="font-medium text-slate-200">{st.station_name}</span>
                          </div>
                        </td>
                        <td className="p-4 text-slate-400 font-medium">{st.totalHandled}</td>
                        <td className="p-4 text-green-400 font-medium">{st.foundCount}</td>
                        <td className="p-4 text-slate-400 text-sm flex items-center gap-1"><Clock className="w-3.5 h-3.5" /> {st.avgTimeFormatted}</td>
                        <td className="p-4">
                          <div className="flex items-center gap-2">
                            <span className="text-sm font-medium text-slate-200">{st.successPct}%</span>
                            <div className="w-16 h-1.5 bg-slate-800 rounded-full overflow-hidden">
                              <div className="h-full bg-blue-500 rounded-full" style={{ width: `${Math.min(100, Number(st.successPct))}%` }} />
                            </div>
                          </div>
                        </td>
                      </tr>
                    ))}
                    {stationLeaderboard.length === 0 && (
                      <tr>
                        <td colSpan={5} className="p-8 text-center text-slate-500">No stations found</td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </>
        )}
      </div>
    </AdminDashboardLayout>
  );
}
