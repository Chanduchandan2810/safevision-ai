'use client';

// ============================================================
// SafeVision AI — Police Cameras Page (Station-Scoped)
// ============================================================

import React, { useState, useMemo, useCallback } from 'react';
import PoliceDashboardLayout from '@/components/layout/PoliceDashboardLayout';
import CameraCard from '@/components/dashboard/CameraCard';
import { WebRTCPlayer } from '@/components/dashboard/WebRTCPlayer';
import { CanvasOverlay } from '@/components/dashboard/CanvasOverlay';
import { api } from '@/services/dbOperations';
import { Camera, X, Users, Video, Maximize2, Clock, Loader2, Search, AlertTriangle, Star, History, Bell, MapPin, Globe, Building } from 'lucide-react';
import { cn, formatTime } from '@/lib/utils';
import type { Camera as CameraType, Alert, PoliceStation } from '@/types/database.types';
import { useAuth } from '@/context/AuthContext';
import { submitSurveillanceDetection } from '@/services/workflows/surveillanceDetectionFlow';
import { useToast } from '@/components/shared/Toast';
import { useMultiTableRealtime } from '@/hooks/useRealtimeSubscription';
import { useFastAPIRealtime } from '@/hooks/useFastAPIRealtime';
import SearchableSelect from '@/components/shared/SearchableSelect';
import { getStates, getDistricts, getCities } from '@/data/indiaLocations';

type ScopeFilter = 'my-station' | 'all';

export default function CamerasPage() {
  const { user } = useAuth();
  const [scopeFilter, setScopeFilter] = useState<ScopeFilter>('my-station');
  const [statusFilter, setStatusFilter] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [stateFilter, setStateFilter] = useState('all');
  const [districtFilter, setDistrictFilter] = useState('all');
  const [cityFilter, setCityFilter] = useState('all');
  const [fullscreenCamera, setFullscreenCamera] = useState<CameraType | null>(null);

  const [cameras, setCameras] = useState<CameraType[]>([]);
  const [stations, setStations] = useState<PoliceStation[]>([]);
  const [activeAlerts, setActiveAlerts] = useState<Alert[]>([]);
  const [loading, setLoading] = useState(true);
  const [myAccessCameraIds, setMyAccessCameraIds] = useState<Set<string>>(new Set());

  // Emergency mode + favorites
  const [isEmergencyMode, setIsEmergencyMode] = useState(false);
  const [favorites, setFavorites] = useState<Set<string>>(new Set());
  const [recentViews, setRecentViews] = useState<string[]>([]);
  const [quickAccessTab, setQuickAccessTab] = useState<'none' | 'favorites' | 'recent' | 'alerted'>('none');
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
      addToast('Snapshot processed and sent to AI engine.', 'success');
      loadData();
    } catch (err: any) {
      addToast(`Error processing snapshot: ${err.message}`, 'error');
    }
  };

  const loadData = React.useCallback(async () => {
    if (!user) return;
    setLoading(true);
    const [camRes, alertRes, stationRes] = await Promise.all([
      api.cameras.get(),
      api.alerts.get(),
      api.stations.get(),
    ]);
    setCameras(camRes.data || []);
    setActiveAlerts((alertRes.data || []).filter((a: any) => a.status === 'active'));
    setStations(stationRes.data || []);

    // Fetch which cameras this station has access to (many-to-many)
    if (user?.policeStationId) {
      try {
        const accessRes = await api.cameraAccess.getByStation(user.policeStationId);
        const ids = new Set<string>((accessRes.data || []).map((r: any) => r.camera_id));
        // Also include cameras where this station is the primary owner
        if (camRes.data) {
          camRes.data.forEach((c: any) => {
            if (c.station_id === user.policeStationId) {
              ids.add(c.id);
            }
          });
        }
        setMyAccessCameraIds(ids);
      } catch {
        const fallbackIds = new Set<string>();
        if (camRes.data) {
          camRes.data.forEach((c: any) => {
            if (c.station_id === user?.policeStationId) fallbackIds.add(c.id);
          });
        }
        setMyAccessCameraIds(fallbackIds);
      }
    }

    setLoading(false);
  }, [user]);

  React.useEffect(() => { 
    if (user) loadData(); 
  }, [loadData, user]);

  // Realtime: handle database changes locally (Alerts only)
  useMultiTableRealtime(['alerts'], (payload: any) => {
    const table = payload.table;
    const eventType = payload.eventType;
    
    if (table === 'alerts') {
      if (eventType === 'INSERT' && payload.new.status === 'active') {
        setActiveAlerts(prev => [...prev, payload.new]);
      } else if (eventType === 'UPDATE') {
        setActiveAlerts(prev => {
          if (payload.new.status !== 'active') return prev.filter(a => a.id !== payload.new.id);
          return prev.some(a => a.id === payload.new.id)
            ? prev.map(a => a.id === payload.new.id ? payload.new : a)
            : [...prev, payload.new];
        });
      } else if (eventType === 'DELETE') {
        setActiveAlerts(prev => prev.filter(a => a.id !== payload.old.id));
      }
    }
  }, true, 0);

  // FastAPI Realtime: Handle cameras CRUD and status updates
  useFastAPIRealtime('cameras', (payload: any) => {
    const eventType = payload.eventType;
    if (eventType === 'INSERT' && payload.new) {
      setCameras(prev => prev.some(c => c.id === payload.new.id) ? prev : [...prev, payload.new]);
      if (payload.new.station_id === user?.policeStationId) {
        setMyAccessCameraIds(prev => new Set([...prev, payload.new.id]));
      }
    } else if (eventType === 'UPDATE' && payload.new) {
      if (payload.new._status_update) {
        setCameras(prev => prev.map(c => 
          c.id === payload.new.camera_id ? { ...c, status: payload.new.status } : c
        ));
      } else {
        setCameras(prev => prev.map(c => c.id === payload.new.id ? { ...c, ...payload.new } : c));
        if (payload.new.station_id === user?.policeStationId) {
          setMyAccessCameraIds(prev => new Set([...prev, payload.new.id]));
        } else if (payload.old?.station_id === user?.policeStationId && payload.new.station_id !== user?.policeStationId) {
           setMyAccessCameraIds(prev => {
             const next = new Set(prev);
             next.delete(payload.new.id);
             return next;
           });
        }
        setFullscreenCamera(prev => prev?.id === payload.new.id ? { ...prev, ...payload.new } : prev);
      }
    } else if (eventType === 'DELETE' && payload.old) {
      setCameras(prev => prev.filter(c => c.id !== payload.old.id));
      setMyAccessCameraIds(prev => {
        const next = new Set(prev);
        next.delete(payload.old.id);
        return next;
      });
      setFullscreenCamera(prev => prev?.id === payload.old.id ? null : prev);
    }
  });

  // FastAPI Realtime: Handle camera station access grants/revocations
  useFastAPIRealtime('camera_station_access', (payload: any) => {
    const eventType = payload.eventType;
    if (eventType === 'INSERT' && payload.new && payload.new.station_id === user?.policeStationId) {
      setMyAccessCameraIds(prev => new Set([...prev, payload.new.camera_id]));
    } else if (eventType === 'DELETE' && payload.old && payload.old.station_id === user?.policeStationId) {
      setMyAccessCameraIds(prev => {
        const next = new Set(prev);
        next.delete(payload.old.camera_id);
        return next;
      });
    }
  });

  // Station map for display
  const stationMap = useMemo(() => new Map(stations.map(s => [s.id, s])), [stations]);
  const myStation = user?.policeStationId ? stationMap.get(user.policeStationId) : null;

  // Location filter options from indiaLocations master data
  const allStates = useMemo(() => getStates(), []);
  const locationDistricts = useMemo(() => stateFilter !== 'all' ? getDistricts(stateFilter) : [], [stateFilter]);
  const locationCities = useMemo(() => stateFilter !== 'all' && districtFilter !== 'all' ? getCities(stateFilter, districtFilter) : [], [stateFilter, districtFilter]);

  // Cascading filter handlers
  const handleStateFilterChange = useCallback((val: string) => {
    setStateFilter(val);
    setDistrictFilter('all');
    setCityFilter('all');
  }, []);
  const handleDistrictFilterChange = useCallback((val: string) => {
    setDistrictFilter(val);
    setCityFilter('all');
  }, []);

  const isLocationFilterEnabled = scopeFilter === 'all';

  const activeCameraIds = useMemo(() => new Set(activeAlerts.map(a => a.camera_id)), [activeAlerts]);

  // Apply visibility rules based on scope — MEMOIZED
  const filteredCameras = useMemo(() => {
    const lowerQ = searchQuery.toLowerCase();
    return cameras.filter((c) => {
      if (quickAccessTab === 'favorites') return favorites.has(c.id);
      if (quickAccessTab === 'recent') return recentViews.includes(c.id);
      if (quickAccessTab === 'alerted') return activeCameraIds.has(c.id);

      const effectiveScope = isEmergencyMode ? 'all' : scopeFilter;
      if (effectiveScope === 'my-station' && !myAccessCameraIds.has(c.id)) return false;

      const matchesSearch = !searchQuery ||
        c.id.toLowerCase().includes(lowerQ) || 
        c.location.toLowerCase().includes(lowerQ) || 
        c.camera_name.toLowerCase().includes(lowerQ) ||
        (c.district || '').toLowerCase().includes(lowerQ) ||
        (c.state || '').toLowerCase().includes(lowerQ) ||
        (stationMap.get(c.station_id)?.station_name || '').toLowerCase().includes(lowerQ);

      const matchesStatus = statusFilter === 'all' || c.status === statusFilter;
      const matchesState = stateFilter === 'all' || c.state === stateFilter;
      const matchesDistrict = districtFilter === 'all' || c.district === districtFilter;
      const station = stationMap.get(c.station_id);
      const matchesCity = cityFilter === 'all' || (station?.city || '').toLowerCase() === cityFilter.toLowerCase();

      return matchesSearch && matchesStatus && matchesState && matchesDistrict && matchesCity;
    }).sort((a, b) => {
      if (!isEmergencyMode) return 0;
      const aAlert = activeCameraIds.has(a.id); const bAlert = activeCameraIds.has(b.id);
      if (aAlert && !bAlert) return -1; if (!aAlert && bAlert) return 1;
      const aStation = myAccessCameraIds.has(a.id); const bStation = myAccessCameraIds.has(b.id);
      if (aStation && !bStation) return -1; if (!aStation && bStation) return 1;
      const aOnline = a.status === 'online'; const bOnline = b.status === 'online';
      if (aOnline && !bOnline) return -1; if (!aOnline && bOnline) return 1;
      return 0;
    });
  }, [cameras, searchQuery, statusFilter, stateFilter, districtFilter, cityFilter, scopeFilter, quickAccessTab, favorites, recentViews, activeCameraIds, isEmergencyMode, myAccessCameraIds, stationMap]);

  // Stats — memoized
  const { onlineCamerasCount, offlineCamerasCount, lastAlertTime, closestHighPriority } = useMemo(() => ({
    onlineCamerasCount: cameras.filter(c => c.status === 'online').length,
    offlineCamerasCount: cameras.filter(c => c.status !== 'online').length,
    lastAlertTime: (() => {
      const sorted = [...activeAlerts].sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
      return sorted.length > 0 ? formatTime(sorted[0].created_at) : 'N/A';
    })(),
    closestHighPriority: cameras.find(c => activeCameraIds.has(c.id) && myAccessCameraIds.has(c.id)) || cameras.find(c => activeCameraIds.has(c.id)),
  }), [cameras, activeAlerts, activeCameraIds, myAccessCameraIds]);

  const handleCameraClick = useCallback((cam: CameraType) => {
    setFullscreenCamera(cam);
    setRecentViews(prev => [cam.id, ...prev.filter(id => id !== cam.id)].slice(0, 10));
  }, []);

  // Scope change handler - reset location filters when switching to My Station
  const handleScopeChange = useCallback((scope: ScopeFilter) => {
    setScopeFilter(scope);
    setQuickAccessTab('none');
    if (scope === 'my-station') {
      setStateFilter('all');
      setDistrictFilter('all');
      setCityFilter('all');
    }
  }, []);

  const myStationCameras = useMemo(() => cameras.filter(c => myAccessCameraIds.has(c.id)), [cameras, myAccessCameraIds]);
  const allCamerasCount = cameras.length;

  return (
    <PoliceDashboardLayout>
      <div className="space-y-6">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-white flex items-center gap-3">
              <Camera className="w-6 h-6 text-cyan-400" />
              Live Cameras
            </h1>
            <p className="text-sm text-slate-400 mt-1">
              {isEmergencyMode 
                ? <span className="text-red-400 font-semibold animate-pulse">EMERGENCY PROTOCOL ACTIVE — ALL CITY NODES UNLOCKED</span>
                : `Showing ${filteredCameras.length} of ${cameras.length} cameras`
              }
            </p>
          </div>

          <button
            onClick={() => {
              setIsEmergencyMode(!isEmergencyMode);
              if (!isEmergencyMode) setQuickAccessTab('none');
            }}
            className={cn(
              "px-4 py-2.5 rounded-xl font-bold text-sm tracking-wide transition-all duration-300 flex items-center gap-2 border shadow-lg",
              isEmergencyMode 
                ? "bg-red-600 border-red-500 text-white shadow-red-600/30 animate-pulse" 
                : "bg-black/40 border-red-500/30 text-red-500 hover:bg-red-500/10 hover:border-red-500/50"
            )}
          >
            <AlertTriangle className="w-4 h-4" />
            {isEmergencyMode ? 'DISABLE EMERGENCY MODE' : 'ACTIVATE EMERGENCY MODE'}
          </button>
        </div>

        {/* Emergency Panel */}
        {isEmergencyMode && (
          <div className="bg-red-950/20 border border-red-500/30 rounded-2xl p-6 shadow-2xl shadow-red-900/10 animate-fade-in relative overflow-hidden">
            <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-red-600 via-rose-500 to-red-600 animate-scan-line" />
            <div className="flex items-center gap-3 mb-4 pb-3 border-b border-red-500/20">
              <AlertTriangle className="w-5 h-5 text-red-500 animate-pulse" />
              <h2 className="text-lg font-bold font-mono text-red-50">TACTICAL EMERGENCY DASHBOARD</h2>
            </div>
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="bg-black/40 rounded-xl p-4 border border-red-500/10">
                <p className="text-xs text-slate-400 font-bold tracking-widest uppercase mb-1">Online</p>
                <p className="text-2xl text-white font-mono">{onlineCamerasCount} <span className="text-xs text-red-400">/{offlineCamerasCount} off</span></p>
              </div>
              <div className="bg-red-900/30 rounded-xl p-4 border border-red-500/40">
                <p className="text-xs text-red-300 font-bold tracking-widest uppercase mb-1">Active Alerts</p>
                <p className="text-2xl text-red-400 font-mono animate-pulse">{activeAlerts.length}</p>
              </div>
              <div className="bg-black/40 rounded-xl p-4 border border-red-500/10">
                <p className="text-xs text-slate-400 font-bold tracking-widest uppercase mb-1">Last Alert</p>
                <p className="text-lg text-white font-mono">{lastAlertTime}</p>
              </div>
              <div className="bg-black/40 rounded-xl p-4 border border-red-500/10">
                <p className="text-xs text-slate-400 font-bold tracking-widest uppercase mb-1">Closest Tgt</p>
                <p className="text-sm text-white font-mono truncate">{closestHighPriority?.camera_name || 'NONE'}</p>
              </div>
            </div>
          </div>
        )}

        {/* Filter Panel */}
        <div className="bg-[#111827]/60 border border-white/5 rounded-2xl p-4 space-y-3">
          {/* Row 1: Scope Toggle + Status */}
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center bg-[#0c1222] rounded-xl border border-white/5 p-1">
              <button
                onClick={() => handleScopeChange('my-station')}
                disabled={isEmergencyMode}
                className={cn(
                  "px-4 py-2 rounded-lg text-sm font-semibold transition-all flex items-center gap-2",
                  scopeFilter === 'my-station' && !isEmergencyMode
                    ? 'bg-cyan-500/20 text-cyan-400 shadow-sm'
                    : 'text-slate-400 hover:text-white',
                  isEmergencyMode && 'opacity-40 cursor-not-allowed'
                )}
              >
                <Building className="w-3.5 h-3.5" />
                My Station
                <span className={cn("text-xs px-1.5 py-0.5 rounded-full",
                  scopeFilter === 'my-station' ? 'bg-cyan-500/30 text-cyan-300' : 'bg-white/10 text-slate-400'
                )}>{myStationCameras.length}</span>
              </button>
              <button
                onClick={() => handleScopeChange('all')}
                disabled={isEmergencyMode}
                className={cn(
                  "px-4 py-2 rounded-lg text-sm font-semibold transition-all flex items-center gap-2",
                  scopeFilter === 'all' && !isEmergencyMode
                    ? 'bg-cyan-500/20 text-cyan-400 shadow-sm'
                    : 'text-slate-400 hover:text-white',
                  isEmergencyMode && 'opacity-40 cursor-not-allowed'
                )}
              >
                <Globe className="w-3.5 h-3.5" />
                All
                <span className={cn("text-xs px-1.5 py-0.5 rounded-full",
                  scopeFilter === 'all' ? 'bg-cyan-500/30 text-cyan-300' : 'bg-white/10 text-slate-400'
                )}>{allCamerasCount}</span>
              </button>
            </div>

            <SearchableSelect
              label="Status"
              value={statusFilter}
              onChange={setStatusFilter}
              options={['online', 'offline', 'maintenance']}
              allLabel="All Status"
              placeholder="Status"
              className="w-36"
            />

            <div className="flex-1" />

            {/* Quick Access */}
            <button onClick={() => setQuickAccessTab(quickAccessTab === 'alerted' ? 'none' : 'alerted')}
              className={cn("px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-colors",
                quickAccessTab === 'alerted' ? 'bg-red-500/20 text-red-400 border border-red-500/30' : 'text-slate-400 hover:text-red-400 border border-transparent')}>
              <Bell className="w-3.5 h-3.5" /> Alerted ({activeCameraIds.size})
            </button>
            <button onClick={() => setQuickAccessTab(quickAccessTab === 'favorites' ? 'none' : 'favorites')}
              className={cn("px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-colors",
                quickAccessTab === 'favorites' ? 'bg-amber-500/20 text-amber-400 border border-amber-500/30' : 'text-slate-400 hover:text-amber-400 border border-transparent')}>
              <Star className="w-3.5 h-3.5" /> Bookmarks
            </button>
            <button onClick={() => setQuickAccessTab(quickAccessTab === 'recent' ? 'none' : 'recent')}
              className={cn("px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-colors",
                quickAccessTab === 'recent' ? 'bg-purple-500/20 text-purple-400 border border-purple-500/30' : 'text-slate-400 hover:text-purple-400 border border-transparent')}>
              <History className="w-3.5 h-3.5" /> Recent
            </button>
          </div>

          {/* Row 2: State / District / City */}
          <div className={cn("grid grid-cols-1 sm:grid-cols-3 gap-2 transition-opacity", !isLocationFilterEnabled && 'opacity-50 pointer-events-none')}>
            <SearchableSelect
              label="State"
              value={stateFilter}
              onChange={handleStateFilterChange}
              options={allStates}
              allLabel="All States"
              placeholder="Filter by State"
              disabled={!isLocationFilterEnabled}
            />
            <SearchableSelect
              label="District"
              value={districtFilter}
              onChange={handleDistrictFilterChange}
              options={locationDistricts}
              allLabel="All Districts"
              placeholder={stateFilter !== 'all' ? 'Select District' : 'Select state first'}
              disabled={!isLocationFilterEnabled || stateFilter === 'all'}
            />
            <SearchableSelect
              label="City"
              value={cityFilter}
              onChange={setCityFilter}
              options={locationCities}
              allLabel="All Cities"
              placeholder={districtFilter !== 'all' ? 'Select City' : 'Select district first'}
              disabled={!isLocationFilterEnabled || districtFilter === 'all'}
            />
          </div>

          {/* Row 3: Search */}
          <div className="relative group">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500 group-focus-within:text-cyan-400 transition-colors z-10" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search by name, ID, station, location, description..."
              className="w-full bg-[#0c1222] border border-white/5 rounded-xl pl-9 pr-4 py-2.5 text-white placeholder:text-slate-500 focus:outline-none focus:border-cyan-500/50 focus:ring-1 focus:ring-cyan-500/50 transition-all text-sm"
            />
          </div>
        </div>

        {/* Stats */}
        <div className="flex items-center gap-6">
          <div className="flex items-center gap-2">
            <div className="w-2 h-2 rounded-full bg-emerald-400 shadow-[0_0_6px_rgba(16,185,129,0.5)]" />
            <span className="text-sm text-slate-400">
               <span className="text-white font-semibold">{filteredCameras.filter(c => c.status === 'online').length}</span> Online
            </span>
          </div>
          <div className="flex items-center gap-2">
            <div className="w-2 h-2 rounded-full bg-red-400 shadow-[0_0_6px_rgba(239,68,68,0.5)]" />
            <span className="text-sm text-slate-400">
              <span className="text-white font-semibold">{filteredCameras.filter(c => c.status !== 'online').length}</span> Offline
             </span>
          </div>
          <div className="flex items-center gap-2">
            <Camera className="w-4 h-4 text-cyan-400" />
            <span className="text-sm text-slate-400">
              <span className="text-white font-semibold">{filteredCameras.length}</span> Visible
             </span>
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
                  onClick={() => handleCameraClick(camera)}
                  onUploadSnapshot={handleSnapshotUpload}
                />
                

                {/* Alert indicator */}
                <div className="absolute top-3 left-3 flex flex-col gap-1.5 pointer-events-none z-10">
                  {activeCameraIds.has(camera.id) && (
                    <div className="bg-red-500 text-white text-[10px] font-bold px-2 py-0.5 rounded shadow-[0_0_10px_rgba(239,68,68,0.8)] animate-pulse flex items-center gap-1">
                      <AlertTriangle className="w-3 h-3" /> ACTIVE ALERT
                    </div>
                  )}
                  {myAccessCameraIds.has(camera.id) && scopeFilter !== 'my-station' && (
                    <div className="bg-blue-500/90 backdrop-blur-sm text-white text-[9px] font-bold px-1.5 py-0.5 rounded shadow whitespace-nowrap">
                      YOUR STATION
                    </div>
                  )}
                </div>

                {/* Favorite Toggle */}
                <button 
                  onClick={(e) => {
                    e.stopPropagation();
                    setFavorites(prev => {
                      const next = new Set(prev);
                      if (next.has(camera.id)) next.delete(camera.id); else next.add(camera.id);
                      return next;
                    });
                  }}
                  className={cn(
                    "absolute top-3 right-3 p-1.5 rounded-lg opacity-0 group-hover:opacity-100 transition-all z-10",
                    favorites.has(camera.id) ? "opacity-100 bg-amber-500/20 text-amber-500" : "bg-black/50 text-slate-300 hover:text-white backdrop-blur-sm"
                  )}
                >
                  <Star className={cn("w-4 h-4", favorites.has(camera.id) && "fill-amber-500")} />
                </button>
              </div>
            ))}
          </div>
        )}

        {!loading && filteredCameras.length === 0 && (
          <div className="text-center py-16">
            <Video className="w-12 h-12 text-slate-600 mx-auto mb-3" />
            <p className="text-slate-400">
              {scopeFilter === 'my-station' 
                ? 'No cameras assigned to your station. Contact your admin to deploy camera nodes.'
                : 'No cameras found matching your filters.'}
            </p>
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
              <div className="glass-card w-full max-w-4xl mx-4 overflow-hidden animate-fade-in" onClick={(e) => e.stopPropagation()}>
                <div className="flex items-center justify-between p-4 border-b border-slate-700/30">
                  <div className="flex items-center gap-3">
                    <div className={cn('status-dot', (currentCamera.status === 'LIVE' || currentCamera.status === 'online') ? 'online' : 'offline')} />
                    <div>
                      <h2 className="text-lg font-semibold text-white">{currentCamera.camera_name}</h2>
                      <p className="text-xs text-slate-400">{currentCamera.location} — {stationMap.get(currentCamera.station_id)?.station_name || currentCamera.station_id}</p>
                    </div>
                  </div>
                  <button onClick={() => setFullscreenCamera(null)} className="p-1.5 rounded-lg hover:bg-slate-800 text-slate-400 hover:text-white transition-all">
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
                <a href={`/police/cameras/${currentCamera.id}`} className="text-xs text-cyan-400 hover:text-cyan-300 font-semibold underline decoration-transparent hover:decoration-cyan-400 transition-all">
                  View Full Details &rarr;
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
    </PoliceDashboardLayout>
  );
}
