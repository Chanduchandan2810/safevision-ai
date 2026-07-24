'use client';

// ============================================================
// SafeVision AI — Alerts Page
// ============================================================

import React, { useState, useMemo } from 'react';
import PoliceDashboardLayout from '@/components/layout/PoliceDashboardLayout';
import AlertCard from '@/components/dashboard/AlertCard';
import { api } from '@/services/dbOperations';
import { Alert } from '@/types/database.types';
import {
  Bell, Search, Filter, LayoutGrid, List, Download, Camera,
  AlertCircle, AlertTriangle, CheckCircle, Clock, MapPin, Loader2, Target
} from 'lucide-react';
import { cn, formatTimestamp, formatConfidence, getSeverityColor, exportToCSV } from '@/lib/utils';
import AlertMap from '@/components/maps/AlertMap';
import { useFastAPIRealtime } from '@/hooks/useFastAPIRealtime';
import { useToast } from '@/components/shared/Toast';
import AlertDetailModal from '@/components/shared/AlertDetailModal';
import { useAuth } from '@/context/AuthContext';

export default function AlertsPage() {
  const [viewMode, setViewMode] = useState<'cards' | 'table'>('cards');
  const [search, setSearch] = useState('');
  const [cameraFilter, setCameraFilter] = useState('all');
  const [severityFilter, setSeverityFilter] = useState('all');

  const [alerts, setAlerts] = useState<Alert[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedAlert, setSelectedAlert] = useState<Alert | null>(null);

  const { addToast } = useToast();

  const { user } = useAuth();

  const loadAlerts = React.useCallback(async () => {
    setLoading(true);
    const options = { eq: { station_id: user?.policeStationId }, neq: { status: 'resolved' } };
    const res = await api.alerts.get(options);
    setAlerts((res.data || []).sort((a: any, b: any) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()));
    setLoading(false);
  }, [user?.policeStationId]);

  React.useEffect(() => {
    loadAlerts();
  }, [loadAlerts]);

  // Realtime: refresh when a new alert is created from AI match
  useFastAPIRealtime('alerts', (event) => {
    if (event.eventType === 'INSERT') {
      addToast(`🚨 New alert: ${(event.new as any)?.person_name || 'Unknown'}`, 'error');
    }
    loadAlerts();
  }, { event: '*' });

  const cameras = ['all', ...Array.from(new Set(alerts.map((a) => a.camera_id)))];

  const filteredAlerts = useMemo(() => {
    return alerts.filter((alert) => {
      const matchSearch = !search || alert.person_name.toLowerCase().includes(search.toLowerCase());
      const matchCamera = cameraFilter === 'all' || alert.camera_id === cameraFilter;
      const matchSeverity = severityFilter === 'all' || alert.status === severityFilter;
      return matchSearch && matchCamera && matchSeverity;
    });
  }, [alerts, search, cameraFilter, severityFilter]);

  const handleExportCSV = () => {
    exportToCSV(
      filteredAlerts.map((a) => ({
        Person: a.person_name,
        GlobalID: a.person_id,
        Camera: a.camera_id,
        Location: a.location,
        Confidence: formatConfidence(a.confidence / 100),
        Status: a.status,
        Timestamp: a.created_at,
      })),
      'safevision_alerts'
    );
  };

  const SeverityIcon = ({ status }: { status: string }) => {
    if (status === 'active') return <AlertCircle className="w-4 h-4" />;
    if (status === 'investigating') return <AlertTriangle className="w-4 h-4" />;
    return <CheckCircle className="w-4 h-4" />;
  };

  const handleUpdateAlert = async (id: string, updates: Partial<Alert>) => {
    await api.alerts.update(id, updates);
    loadAlerts(); // refresh the local list
  };

  return (
    <PoliceDashboardLayout>
      <div className="space-y-6">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-white flex items-center gap-3">
              <Bell className="w-6 h-6 text-red-400" />
              Alerts
            </h1>
            <p className="text-sm text-slate-400 mt-1">
              {filteredAlerts.length} alert{filteredAlerts.length !== 1 ? 's' : ''} found
            </p>
          </div>

          <div className="flex items-center gap-2">
            {/* View Toggle */}
            <div className="flex items-center bg-slate-800/50 rounded-lg border border-slate-700/30 p-1">
              <button
                onClick={() => setViewMode('cards')}
                className={cn(
                  'p-1.5 rounded-md transition-all',
                  viewMode === 'cards' ? 'bg-cyan-500/10 text-cyan-400' : 'text-slate-500 hover:text-slate-300'
                )}
              >
                <LayoutGrid className="w-4 h-4" />
              </button>
              <button
                onClick={() => setViewMode('table')}
                className={cn(
                  'p-1.5 rounded-md transition-all',
                  viewMode === 'table' ? 'bg-cyan-500/10 text-cyan-400' : 'text-slate-500 hover:text-slate-300'
                )}
              >
                <List className="w-4 h-4" />
              </button>
            </div>
            {/* Export */}
            <button onClick={handleExportCSV} className="sv-btn-secondary" id="export-alerts-btn">
              <Download className="w-4 h-4" />
              Export CSV
            </button>
          </div>
        </div>

        {/* Filters */}
        <div className="glass-card p-4">
          <div className="flex flex-col md:flex-row items-start md:items-center gap-4">
            <div className="relative flex-1 w-full">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search by person name..."
                className="sv-input pl-10"
                id="alert-search"
              />
            </div>
            <div className="flex items-center gap-3">
              <Filter className="w-4 h-4 text-slate-400 shrink-0" />
              <select value={cameraFilter} onChange={(e) => setCameraFilter(e.target.value)} className="sv-select" id="alert-camera-filter">
                {cameras.map((cam) => (
                  <option key={cam} value={cam}>{cam === 'all' ? 'All Cameras' : cam}</option>
                ))}
              </select>
              <select value={severityFilter} onChange={(e) => setSeverityFilter(e.target.value)} className="sv-select" id="alert-severity-filter">
                <option value="all">All Statuses</option>
                <option value="active">Active</option>
                <option value="investigating">Investigating</option>
                <option value="solved">Solved</option>
                <option value="false_alarm">False Alarm</option>
              </select>
            </div>
          </div>
        </div>

        {loading ? (
          <div className="flex flex-col items-center justify-center py-20 text-cyan-500">
            <Loader2 className="w-10 h-10 animate-spin mb-4" />
            <p className="text-slate-400 font-medium">Loading alerts...</p>
          </div>
        ) : (
          <>
            {/* Tactical Map View */}
            <div className="bg-[#1a2340]/40 border border-white/5 rounded-2xl p-6 backdrop-blur-md">
              <h2 className="text-lg font-bold text-white mb-4 flex items-center gap-2">
                <Target className="w-5 h-5 text-red-400" /> Active Alert Topology
              </h2>
              <div className="w-full h-[400px]">
                 {filteredAlerts.length > 0 ? (
                    <AlertMap alerts={filteredAlerts} className="w-full h-full" />
                 ) : (
                    <div className="w-full h-full bg-[#0a0f18] flex items-center justify-center border border-slate-800 rounded-xl">
                        <p className="text-slate-500 font-mono text-xs uppercase">No active alerts to map</p>
                    </div>
                 )}
              </div>
            </div>

            {viewMode === 'cards' ? (
              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
                {filteredAlerts.map((alert, i) => (
                  <div key={alert.id} onClick={() => setSelectedAlert(alert)} className="cursor-pointer">
                    <AlertCard alert={alert} delay={i} />
                  </div>
                ))}
              </div>
            ) : (
          /* Table View */
          <div className="glass-card overflow-hidden">
            <div className="overflow-x-auto">
              <table className="sv-table">
                <thead>
                  <tr>
                    <th>Person</th>
                    <th>Global ID</th>
                    <th>Camera</th>
                    <th>Location</th>
                    <th>Confidence</th>
                    <th>Status</th>
                    <th>Timestamp</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredAlerts.map((alert) => {
                    const legacySeverity = alert.status === 'active' ? 'critical' : alert.status === 'investigating' ? 'warning' : 'resolved';
                    const sev = getSeverityColor(legacySeverity);
                    return (
                      <tr key={alert.id} onClick={() => setSelectedAlert(alert)} className="cursor-pointer hover:bg-white/5 transition-colors">
                        <td className="text-white font-medium">{alert.person_name}</td>
                        <td><span className="font-mono text-cyan-400/80 text-xs">{alert.person_id}</span></td>
                        <td>
                          <span className="flex items-center gap-1.5">
                            <Camera className="w-3.5 h-3.5 text-slate-500" />
                            {alert.camera_id}
                          </span>
                        </td>
                        <td>
                          <span className="flex items-center gap-1.5">
                            <MapPin className="w-3.5 h-3.5 text-slate-500" />
                            {alert.location}
                          </span>
                        </td>
                        <td>
                          <span className={cn(
                            'font-semibold',
                            (alert.confidence / 100) >= 0.85 ? 'text-emerald-400' : (alert.confidence / 100) >= 0.7 ? 'text-amber-400' : 'text-red-400'
                          )}>
                            {formatConfidence(alert.confidence / 100)}
                          </span>
                        </td>
                        <td>
                          <span className={cn('sv-badge', sev.bg, sev.text, `border ${sev.border}`)}>
                            <SeverityIcon status={alert.status} />
                            {alert.status}
                          </span>
                        </td>
                        <td>
                          <span className="flex items-center gap-1.5 text-xs">
                            <Clock className="w-3.5 h-3.5 text-slate-500" />
                            {formatTimestamp(alert.created_at)}
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}
        </>
        )}

        {!loading && filteredAlerts.length === 0 && (
          <div className="text-center py-16">
            <Bell className="w-12 h-12 text-slate-600 mx-auto mb-3" />
            <p className="text-slate-400">No alerts match your filters.</p>
          </div>
        )}
      </div>
      
      <AlertDetailModal
        isOpen={!!selectedAlert}
        alert={selectedAlert}
        onClose={() => setSelectedAlert(null)}
        onUpdate={handleUpdateAlert}
      />
    </PoliceDashboardLayout>
  );
}
