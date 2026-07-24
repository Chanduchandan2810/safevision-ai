'use client';

// ============================================================
// SafeVision AI — Admin Camera Management Page
// ============================================================

import React, { useState, useMemo, useEffect, useCallback } from 'react';
import AdminDashboardLayout from '@/components/layout/AdminDashboardLayout';
import CameraCard from '@/components/dashboard/CameraCard';
import { WebRTCPlayer } from '@/components/dashboard/WebRTCPlayer';
import { CanvasOverlay } from '@/components/dashboard/CanvasOverlay';
import { api } from '@/services/dbOperations';
import { Camera, X, Users, Video, Maximize2, Clock, Loader2, Plus, Search, Trash2, MapPin } from 'lucide-react';
import { cn, formatTime } from '@/lib/utils';
import type { Camera as CameraType, PoliceStation } from '@/types/database.types';
import CameraForm from '@/components/forms/CameraForm';
import CameraMap from '@/components/maps/CameraMap';
import { submitSurveillanceDetection } from '@/services/workflows/surveillanceDetectionFlow';
import { useToast } from '@/components/shared/Toast';
import { useRealtimeSubscription } from '@/hooks/useRealtimeSubscription';
import { useFastAPIRealtime } from '@/hooks/useFastAPIRealtime';
import SearchableSelect from '@/components/shared/SearchableSelect';
import { getStates, getDistricts, getCities } from '@/data/indiaLocations';
import { useAuth } from '@/context/AuthContext';

export default function CamerasPage() {
  const { user } = useAuth();
  const [statusFilter, setStatusFilter] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [districtFilter, setDistrictFilter] = useState('all');
  const [stateFilter, setStateFilter] = useState('all');
  const [cityFilter, setCityFilter] = useState('all');
  const [stationFilter, setStationFilter] = useState('all');
  const [fullscreenCamera, setFullscreenCamera] = useState<CameraType | null>(null);

  const [cameras, setCameras] = useState<CameraType[]>([]);
  const [stations, setStations] = useState<PoliceStation[]>([]);
  const [loading, setLoading] = useState(true);
  const [showAddModal, setShowAddModal] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const { addToast } = useToast();

  const handleSnapshotUpload = async (file: File, cameraId: string) => {
    try {
      const camera = cameras.find(c => c.id === cameraId);
      if (!camera) throw new Error('Camera not found');
      
      await submitSurveillanceDetection({
        camera_id: camera.id,
        camera_name: camera.camera_name,
        files: [file],
        station_id: camera.station_id,
        location: camera.location,
        district: camera.district,
        state: camera.state
      });
      addToast('Snapshot processed successfully. AI engine dispatched.', 'success');
      loadData();
    } catch (err: any) {
      addToast(`Error processing snapshot: ${err.message}`, 'error');
    }
  };

  const handleDeleteCamera = async (id: string) => {
    if (!confirm('Delete this camera node? All linked detections will also be removed.')) return;
    setDeletingId(id);
    try {
      const res = await api.cameras.delete(id);
      if (res.error) throw res.error;
      addToast('Camera node removed from grid.', 'success');
      loadData();
    } catch (err: any) {
      addToast(`Delete failed: ${err.message || 'Unknown error'}`, 'error');
    } finally {
      setDeletingId(null);
    }
  };

  const loadData = React.useCallback(async (quiet = false) => {
    if (!user) return;
    if (!quiet) setLoading(true);
    const [camRes, stationRes] = await Promise.all([
      api.cameras.get(),
      api.stations.get(),
    ]);
    setCameras(camRes.data || []);
    setStations(stationRes.data || []);
    if (!quiet) setLoading(false);
  }, [user]);

  React.useEffect(() => { 
    if (user) loadData(); 
  }, [loadData, user]);

  // FastAPI Realtime: Handle all CRUD and status updates via websocket
  useFastAPIRealtime('cameras', (payload: any) => {
    const eventType = payload.eventType;
    if (eventType === 'INSERT' && payload.new) {
      setCameras(prev => {
        if (prev.some(c => c.id === payload.new.id)) return prev;
        return [...prev, payload.new];
      });
    } else if (eventType === 'UPDATE' && payload.new) {
      if (payload.new._status_update) {
        setCameras(prev => prev.map(c => 
          c.id === payload.new.camera_id ? { ...c, status: payload.new.status } : c
        ));
      } else {
        setCameras(prev => prev.map(c => c.id === payload.new.id ? { ...c, ...payload.new } : c));
      }
    } else if (eventType === 'DELETE' && payload.old) {
      setCameras(prev => prev.filter(c => c.id !== payload.old.id));
    }
  });

  // Location filter options from indiaLocations master data
  const allStates = getStates();
  const filteredDistricts = stateFilter !== 'all' ? getDistricts(stateFilter) : [];
  const filteredCities = stateFilter !== 'all' && districtFilter !== 'all' ? getCities(stateFilter, districtFilter) : [];

  // Cascading filter handlers
  const handleStateFilterChange = (val: string) => {
    setStateFilter(val);
    setDistrictFilter('all');
    setCityFilter('all');
  };
  const handleDistrictFilterChange = (val: string) => {
    setDistrictFilter(val);
    setCityFilter('all');
  };

  // Station options from live data
  const stationOptions = Array.from(new Set(cameras.map(c => c.station_id).filter(Boolean)));

  // Map station IDs to names for display
  const stationMap = new Map(stations.map(s => [s.id, s]));

  const filteredCameras = cameras.filter((c) => {
    const lowerQ = searchQuery.toLowerCase();
    const station = stationMap.get(c.station_id);
    const stationName = station?.station_name || '';
    const matchesSearch = !searchQuery || 
      (c.id || '').toLowerCase().includes(lowerQ) || 
      (c.location || '').toLowerCase().includes(lowerQ) || 
      (c.camera_name || '').toLowerCase().includes(lowerQ) ||
      (c.district || '').toLowerCase().includes(lowerQ) ||
      (c.state || '').toLowerCase().includes(lowerQ) ||
      stationName.toLowerCase().includes(lowerQ);
    const matchesStatus = statusFilter === 'all' || c.status === statusFilter;
    const matchesState = stateFilter === 'all' || c.state === stateFilter;
    const matchesDistrict = districtFilter === 'all' || c.district === districtFilter;
    const matchesCity = cityFilter === 'all' || (station?.city || '').toLowerCase() === cityFilter.toLowerCase();
    const matchesStation = stationFilter === 'all' || c.station_id === stationFilter;
    return matchesSearch && matchesStatus && matchesState && matchesDistrict && matchesCity && matchesStation;
  });

  const simulatedPersons = cameras.filter(c => c.status === 'online').length * 2;

  return (
    <>
    <AdminDashboardLayout>
      <div className="space-y-6">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-white flex items-center gap-3">
              <Camera className="w-6 h-6 text-cyan-400" />
              Camera Management
            </h1>
            <p className="text-sm text-slate-400 mt-1">
              {cameras.length} total nodes — {filteredCameras.length} shown
            </p>
          </div>

          <button 
            onClick={() => setShowAddModal(true)}
            className="px-5 py-2.5 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-white font-semibold flex items-center gap-2 transition-colors shadow-lg shadow-cyan-500/20 whitespace-nowrap text-sm"
          >
            <Plus className="w-4 h-4" /> Deploy New Camera
          </button>
        </div>

        {/* Search + Filters */}
        <div className="bg-[#111827]/60 border border-white/5 rounded-2xl p-4 space-y-3">
          {/* Row 1: Search */}
          <div className="relative group">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500 group-focus-within:text-cyan-400 transition-colors z-10" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search by name, ID, location, district, station..."
              className="w-full bg-[#0c1222] border border-white/5 rounded-xl pl-9 pr-4 py-2.5 text-white placeholder:text-slate-500 focus:outline-none focus:border-cyan-500/50 focus:ring-1 focus:ring-cyan-500/50 transition-all text-sm"
            />
          </div>

          {/* Row 2: Status + Station */}
          <div className="flex flex-wrap items-center gap-2">
            <SearchableSelect
              label="Status"
              value={statusFilter}
              onChange={setStatusFilter}
              options={['LIVE', 'CONNECTING', 'OFFLINE', 'online', 'offline', 'maintenance']}
              allLabel="All Status"
              placeholder="Status"
              className="w-36"
            />
            <SearchableSelect
              label="Station"
              value={stationFilter}
              onChange={setStationFilter}
              options={stationOptions}
              allLabel="All Stations"
              placeholder="Station"
              className="w-48"
            />
          </div>

          {/* Row 3: State / District / City */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            <SearchableSelect
              label="State"
              value={stateFilter}
              onChange={handleStateFilterChange}
              options={allStates}
              allLabel="All States"
              placeholder="Filter by State"
            />
            <SearchableSelect
              label="District"
              value={districtFilter}
              onChange={handleDistrictFilterChange}
              options={filteredDistricts}
              allLabel="All Districts"
              placeholder={stateFilter !== 'all' ? 'Select District' : 'Select state first'}
              disabled={stateFilter === 'all'}
            />
            <SearchableSelect
              label="City"
              value={cityFilter}
              onChange={setCityFilter}
              options={filteredCities}
              allLabel="All Cities"
              placeholder={districtFilter !== 'all' ? 'Select City' : 'Select district first'}
              disabled={districtFilter === 'all'}
            />
          </div>
        </div>

        {/* Stats strip */}
        <div className="flex items-center gap-6">
          <div className="flex items-center gap-2">
            <div className="w-2 h-2 rounded-full bg-emerald-400 shadow-[0_0_6px_rgba(16,185,129,0.5)]" />
            <span className="text-sm text-slate-400">
               <span className="text-white font-semibold">{cameras.filter((c) => c.status === 'online').length}</span> Online
            </span>
          </div>
          <div className="flex items-center gap-2">
            <div className="w-2 h-2 rounded-full bg-red-400 shadow-[0_0_6px_rgba(239,68,68,0.5)]" />
            <span className="text-sm text-slate-400">
              <span className="text-white font-semibold">{cameras.filter((c) => c.status !== 'online').length}</span> Offline
             </span>
          </div>
          <div className="flex items-center gap-2">
            <Users className="w-4 h-4 text-cyan-400" />
            <span className="text-sm text-slate-400">
              <span className="text-white font-semibold">{simulatedPersons}</span> Persons Detected
             </span>
          </div>
        </div>

        {/* Tactical Map View */}
        <div className="bg-[#1a2340]/40 border border-white/5 rounded-2xl p-6 backdrop-blur-md">
          <h2 className="text-lg font-bold text-white mb-4 flex items-center gap-2">
            <Camera className="w-5 h-5 text-cyan-400" /> Sensor Topology
          </h2>
          <div className="w-full h-[400px]">
             {filteredCameras.length > 0 ? (
                <CameraMap 
                  cameras={filteredCameras.map((c, i) => {
                    if (c.latitude && c.longitude) return c;
                    const st = stationMap.get(c.station_id);
                    const baseLat = st?.latitude || 12.9716; // default to Bangalore
                    const baseLng = st?.longitude || 77.5946;
                    return {
                      ...c,
                      latitude: baseLat + (i * 0.002), // offset slightly so they don't perfectly overlap
                      longitude: baseLng + (i * 0.002)
                    };
                  })}
                  className="w-full h-full" 
                />
             ) : (
                <div className="w-full h-full bg-[#0a0f18] flex items-center justify-center border border-slate-800 rounded-xl">
                    <p className="text-slate-500 font-mono text-xs uppercase">Adjust filters to reveal camera nodes</p>
                </div>
             )}
          </div>
        </div>

        {/* Camera Grid */}
        {loading ? (
          <div className="flex flex-col items-center justify-center py-20 text-cyan-500">
            <Loader2 className="w-10 h-10 animate-spin mb-4" />
            <p className="text-slate-400 font-medium">Loading live feeds...</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4 gap-4">
            {filteredCameras.map((camera, i) => (
              <div key={camera.id} className="relative group">
                <CameraCard
                  camera={camera}
                  delay={i}
                  onClick={() => setFullscreenCamera(camera)}
                  onUploadSnapshot={handleSnapshotUpload}
                />

                {/* Delete button */}
                <button
                  onClick={(e) => { e.stopPropagation(); handleDeleteCamera(camera.id); }}
                  disabled={deletingId === camera.id}
                  className="absolute top-3 right-3 z-10 p-1.5 rounded-lg bg-black/50 text-slate-400 hover:bg-red-500/20 hover:text-red-400 opacity-0 group-hover:opacity-100 transition-all backdrop-blur-sm"
                  title="Delete camera"
                >
                  {deletingId === camera.id ? <Loader2 className="w-4 h-4 animate-spin" /> : <Trash2 className="w-4 h-4" />}
                </button>
              </div>
            ))}
          </div>
        )}

        {!loading && filteredCameras.length === 0 && (
          <div className="text-center py-16">
            <Video className="w-12 h-12 text-slate-600 mx-auto mb-3" />
            <p className="text-slate-400">No cameras found matching your filters.</p>
          </div>
        )}
      </div>

      {/* Fullscreen Camera Modal */}
      {fullscreenCamera && (
        <div className="modal-backdrop" onClick={() => setFullscreenCamera(null)}>
          {(() => {
            // Find the most up-to-date camera object from the state
            const currentCamera = cameras.find(c => c.id === fullscreenCamera.id) || fullscreenCamera;
            
            return (
              <div
                className="glass-card w-full max-w-4xl mx-4 overflow-hidden animate-fade-in"
                onClick={(e) => e.stopPropagation()}
              >
                <div className="flex items-center justify-between p-4 border-b border-slate-700/30">
                  <div className="flex items-center gap-3">
                    <div className={cn('status-dot', currentCamera.status === 'LIVE' || currentCamera.status === 'online' ? 'online' : 'offline')} />
                    <div>
                      <h2 className="text-lg font-semibold text-white">{currentCamera.camera_name}</h2>
                      <p className="text-xs text-slate-400">{currentCamera.location} — {stationMap.get(currentCamera.station_id)?.station_name || currentCamera.station_id}</p>
                    </div>
                  </div>
              <button
                onClick={() => setFullscreenCamera(null)}
                className="p-1.5 rounded-lg hover:bg-slate-800 text-slate-400 hover:text-white transition-all"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="camera-feed aspect-video relative">
              <div className="camera-grid-overlay absolute inset-0" />
              <div className="absolute inset-0 flex items-center justify-center">
                {(() => {
                  const isOnline = currentCamera.status === 'LIVE' || currentCamera.status === 'online';
                  const isConnecting = currentCamera.status === 'CONNECTING' || currentCamera.status === 'connecting';
                  
                  if (isOnline) {
                    return (
                      <>
                        <WebRTCPlayer cameraId={currentCamera.id} streamUrl={currentCamera.stream_url} className="absolute inset-0 w-full h-full z-0" />
                        <CanvasOverlay cameraId={currentCamera.id} className="absolute inset-0 w-full h-full z-10" />
                      </>
                    );
                  }
                  return (
                    <div className="text-center z-20">
                      <Video className="w-12 h-12 text-slate-600 mx-auto mb-2" />
                      <p className="text-sm text-slate-500">{isConnecting ? 'Connecting...' : 'Camera Offline'}</p>
                    </div>
                  );
                })()}
              </div>
              {(currentCamera.status === 'LIVE' || currentCamera.status === 'online') && (
                <div className="absolute inset-0 overflow-hidden pointer-events-none">
                  <div className="absolute left-0 right-0 h-px bg-gradient-to-r from-transparent via-cyan-400/40 to-transparent animate-scan-line" />
                </div>
              )}
            </div>

            <div className="p-4 flex items-center justify-between">
              <div className="flex items-center gap-4">
                <div className="flex items-center gap-1.5 text-sm text-slate-400">
                  <Clock className="w-4 h-4" />
                  <span>Last: {formatTime(currentCamera.last_active)}</span>
                </div>
                {currentCamera.district && (
                  <span className="text-xs bg-cyan-500/10 text-cyan-400 px-2 py-0.5 rounded">{currentCamera.district}, {currentCamera.state}</span>
                )}
              </div>
              <div className="flex items-center gap-3">
                <a href={`/admin/cameras/${currentCamera.id}`} className="text-xs text-cyan-400 hover:text-cyan-300 font-semibold underline decoration-transparent hover:decoration-cyan-400 transition-all">
                  Manage Node &rarr;
                </a>
                <div className={cn(
                  'sv-badge',
                  (currentCamera.status === 'LIVE' || currentCamera.status === 'online') ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20' : 'bg-red-500/10 text-red-400 border border-red-500/20'
                )}>
                  {currentCamera.status}
                </div>
              </div>
            </div>
          </div>
            );
          })()}
        </div>
      )}
    </AdminDashboardLayout>

    <CameraForm
      isOpen={showAddModal}
      onClose={() => setShowAddModal(false)}
      onSuccess={loadData}
    />
    </>
  );
}
