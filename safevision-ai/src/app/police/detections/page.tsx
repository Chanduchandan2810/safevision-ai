'use client';

// ============================================================
// SafeVision AI — Live Surveillance Detections (Police)
// ============================================================

import React, { useState, useEffect, useCallback } from 'react';
import PoliceDashboardLayout from '@/components/layout/PoliceDashboardLayout';
import { api } from '@/services/dbOperations';
import { Target, Search, Filter, MonitorPlay, AlertTriangle, CheckCircle, Clock } from 'lucide-react';
import { cn, formatTime, formatDate } from '@/lib/utils';
import type { DetectionRecord, Camera, DetectionStatus } from '@/types/database.types';
import { useAuth } from '@/context/AuthContext';
import { useMultiTableRealtime } from '@/hooks/useRealtimeSubscription';
import DetectionDetailModal from '@/components/shared/DetectionDetailModal';

export default function PoliceDetectionsPage() {
  const { user } = useAuth();
  const [records, setRecords] = useState<DetectionRecord[]>([]);
  const [cameras, setCameras] = useState<Record<string, Camera>>({});
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<'all' | DetectionStatus>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedRecord, setSelectedRecord] = useState<DetectionRecord | null>(null);
  
  // Advanced filters
  const [scope, setScope] = useState<'station' | 'district' | 'state' | 'all'>('station');
  const [filterConfidence, setFilterConfidence] = useState<'all' | 'high' | 'medium' | 'low'>('all');
  const [filterCameraType, setFilterCameraType] = useState('all');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [showFilters, setShowFilters] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    const [detRes, camRes] = await Promise.all([
      api.detectionRecords.get(),
      api.cameras.get() // Fetch all cameras so we can filter later based on scope
    ]);
    
    const camDict: Record<string, Camera> = {};
    if (camRes.data) {
      camRes.data.forEach((c: any) => { camDict[c.id] = c; });
    }
    setCameras(camDict);

    // Filter by scope
    const stationId = user?.policeStationId;
    // We don't have the user's district/state directly on the user object, 
    // but we can infer it from their station if they own a camera, or just use the station filtering.
    // For now, let's assume if scope='station', we match station_id.
    // If scope='all', we show everything.
    
    // In a real app we'd fetch the station details to get district/state. For this mock:
    // Let's find a camera belonging to this station to infer district/state
    const userStationCam = Object.values(camDict).find(c => c.station_id === stationId);
    const userDistrict = userStationCam?.district;
    const userState = userStationCam?.state;

    const scopedDetections = (detRes.data || []).filter(d => {
       const dDistrict = d.district || camDict[d.camera_id]?.district;
       const dState = d.state || camDict[d.camera_id]?.state;
       const dStation = String(d.station_id || camDict[d.camera_id]?.station_id || '').toLowerCase().trim();
       const uStationId = String(stationId || '').toLowerCase().trim();

       if (scope === 'station') return !!uStationId && dStation === uStationId;
       if (scope === 'district') return dDistrict === userDistrict;
       if (scope === 'state') return dState === userState;
       return true; // all
    });

    const sorted = scopedDetections.sort((a, b) => 
      new Date(b.detected_at).getTime() - new Date(a.detected_at).getTime()
    );
    setRecords(sorted);
    setLoading(false);
  }, [user?.policeStationId, scope]);

  useEffect(() => { loadData(); }, [loadData]);

  // Realtime: auto-refresh when detection_records or alerts change
  useMultiTableRealtime(['detection_records', 'alerts', 'cameras'], () => {
    loadData();
  });

  const updateDetectionStatus = async (id: string, newStatus: DetectionStatus, notes?: string) => {
    try {
      const updates: Partial<DetectionRecord> = { status: newStatus };
      if (notes !== undefined) updates.notes = notes;
      await api.detectionRecords.update(id, updates);
      
      if (selectedRecord && selectedRecord.id === id) {
         setSelectedRecord({ ...selectedRecord, ...updates } as DetectionRecord);
      }
      
      await loadData();
    } catch(e) {
      console.error(e);
      alert('Failed to update status');
    }
  };

  const filtered = records.filter(r => {
    const s = r.person_name?.toLowerCase() || '';
    const camName = cameras[r.camera_id]?.location?.toLowerCase() || '';
    const q = searchQuery.toLowerCase();
    
    const matchesSearch = s.includes(q) || camName.includes(q) || r.camera_id.toLowerCase().includes(q);
    const matchesTab = tab === 'all' ? true : r.status === tab;

    // Advanced Filters
    const matchesConfidence = filterConfidence === 'all' 
       ? true 
       : filterConfidence === 'high' ? r.confidence >= 80 
       : filterConfidence === 'medium' ? r.confidence >= 50 && r.confidence < 80 
       : r.confidence < 50;
       
    const matchesCameraType = filterCameraType === 'all' ? true : cameras[r.camera_id]?.camera_type === filterCameraType;
    
    // Date Filters
    const dTime = new Date(r.detected_at).getTime();
    const matchesStart = startDate ? dTime >= new Date(startDate).getTime() : true;
    const matchesEnd = endDate ? dTime <= new Date(endDate).getTime() + 86400000 : true;
    
    return matchesSearch && matchesTab && matchesConfidence && matchesCameraType && matchesStart && matchesEnd;
  });

  const uniqueCameraTypes = Array.from(new Set(Object.values(cameras).map(c => c.camera_type).filter(Boolean) as string[]));

  return (
    <PoliceDashboardLayout>
      <div className="space-y-6 max-w-7xl mx-auto">
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
          <div>
            <h1 className="text-2xl font-bold text-white flex items-center gap-3">
              <MonitorPlay className="w-6 h-6 text-cyan-400" />
              Surveillance Grid Detections
            </h1>
            <p className="text-slate-400 text-sm mt-1">Realtime AI facial recognition tracking logs from your jurisdiction.</p>
          </div>
          
          <div className="flex bg-[#111827] shadow-inner p-1 rounded-lg border border-slate-700/50 flex-wrap gap-1">
            <button onClick={() => setTab('all')} className={cn("px-4 py-1.5 rounded text-sm font-medium transition-colors", tab === 'all' ? 'bg-cyan-500/20 text-cyan-400' : 'text-slate-400 hover:text-white')}>
              All Records
            </button>
            <button onClick={() => setTab('matched')} className={cn("px-4 py-1.5 rounded text-sm font-medium transition-colors", tab === 'matched' ? 'bg-red-500/20 text-red-400' : 'text-slate-400 hover:text-white')}>
              Matched AI
            </button>
            <button onClick={() => setTab('unmatched')} className={cn("px-4 py-1.5 rounded text-sm font-medium transition-colors", tab === 'unmatched' ? 'bg-slate-700/50 text-slate-300' : 'text-slate-400 hover:text-white')}>
              Routine Track
            </button>
            <button onClick={() => setTab('false_positive')} className={cn("px-4 py-1.5 rounded text-sm font-medium transition-colors", tab === 'false_positive' ? 'bg-amber-500/20 text-amber-500' : 'text-slate-400 hover:text-white')}>
              False Positives
            </button>
            <button onClick={() => setTab('resolved')} className={cn("px-4 py-1.5 rounded text-sm font-medium transition-colors", tab === 'resolved' ? 'bg-emerald-500/20 text-emerald-400' : 'text-slate-400 hover:text-white')}>
              Resolved
            </button>
          </div>
        </div>

        <div className="flex flex-col border-b border-slate-700/50 pb-2 mb-2">
           <p className="text-xs font-mono text-slate-500 uppercase tracking-widest mb-3">Monitoring Jurisdiction</p>
           <div className="flex gap-4">
              <label className="flex items-center gap-2 text-sm text-slate-300 hover:text-white cursor-pointer">
                 <input type="radio" checked={scope==='station'} onChange={() => setScope('station')} className="accent-cyan-500" />
                 My Station Node
              </label>
              <label className="flex items-center gap-2 text-sm text-slate-300 hover:text-white cursor-pointer">
                 <input type="radio" checked={scope==='district'} onChange={() => setScope('district')} className="accent-cyan-500" />
                 District-wide
              </label>
              <label className="flex items-center gap-2 text-sm text-slate-300 hover:text-white cursor-pointer">
                 <input type="radio" checked={scope==='state'} onChange={() => setScope('state')} className="accent-cyan-500" />
                 State-wide
              </label>
              <label className="flex items-center gap-2 text-sm text-slate-300 hover:text-white cursor-pointer">
                 <input type="radio" checked={scope==='all'} onChange={() => setScope('all')} className="accent-cyan-500" />
                 Global Feed
              </label>
           </div>
        </div>

        <div className="flex flex-col gap-4 bg-[#1a2340]/40 border border-white/5 p-4 rounded-xl backdrop-blur-md">
          <div className="flex flex-col sm:flex-row gap-4">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
              <input 
                type="text" 
                placeholder="Search by target name, camera node, or ID..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full bg-[#0a0f18] border border-slate-700/50 rounded-lg pl-9 pr-4 py-2 text-white outline-none focus:border-cyan-500/50 text-sm"
              />
            </div>
            <button 
              onClick={() => setShowFilters(!showFilters)}
              className={cn("flex items-center gap-2 px-4 py-2 border rounded-lg transition-colors text-sm", showFilters ? "bg-cyan-500/20 border-cyan-500/50 text-cyan-400" : "bg-[#0a0f18] border-slate-700/50 text-slate-300 hover:text-white")}
            >
              <Filter className="w-4 h-4" /> Advanced Filter
            </button>
          </div>
          
          {showFilters && (
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3 pt-3 border-t border-slate-700/30">
               <div>
                  <label className="text-[10px] text-slate-500 uppercase tracking-widest font-bold mb-1 block">Confidence</label>
                  <select value={filterConfidence} onChange={e => setFilterConfidence(e.target.value as any)} className="w-full bg-[#0a0f18] border border-slate-700/50 rounded-lg px-3 py-1.5 text-white outline-none focus:border-cyan-500/50 text-xs">
                     <option value="all">All Confidence</option>
                     <option value="high">&ge; 80% (High)</option>
                     <option value="medium">50% - 79% (Med)</option>
                     <option value="low">&lt; 50% (Low)</option>
                  </select>
               </div>
               <div>
                  <label className="text-[10px] text-slate-500 uppercase tracking-widest font-bold mb-1 block">Camera Type</label>
                  <select value={filterCameraType} onChange={e => setFilterCameraType(e.target.value)} className="w-full bg-[#0a0f18] border border-slate-700/50 rounded-lg px-3 py-1.5 text-white outline-none focus:border-cyan-500/50 text-xs">
                     <option value="all">All Types</option>
                     {uniqueCameraTypes.map(t => <option key={t} value={t}>{t}</option>)}
                  </select>
               </div>
               <div>
                  <label className="text-[10px] text-slate-500 uppercase tracking-widest font-bold mb-1 block">Date Range</label>
                  <div className="flex gap-2">
                    <input type="date" value={startDate} onChange={e => setStartDate(e.target.value)} className="w-1/2 bg-[#0a0f18] border border-slate-700/50 rounded-lg px-2 py-1.5 text-white outline-none focus:border-cyan-500/50 text-[10px] uppercase font-mono" />
                    <input type="date" value={endDate} onChange={e => setEndDate(e.target.value)} className="w-1/2 bg-[#0a0f18] border border-slate-700/50 rounded-lg px-2 py-1.5 text-white outline-none focus:border-cyan-500/50 text-[10px] uppercase font-mono" />
                  </div>
               </div>
            </div>
          )}
        </div>

        <div className="space-y-4">
          {loading ? (
             <div className="text-center py-12 text-slate-500 animate-pulse">Scanning Grid Operations...</div>
          ) : filtered.length === 0 ? (
             <div className="text-center py-12 bg-[#1a2340]/20 border border-slate-800 rounded-xl">
               <Target className="w-12 h-12 text-slate-600 mx-auto mb-3" />
               <p className="text-slate-400">No telemetry matches your criteria.</p>
             </div>
          ) : (
             filtered.map((record) => {
               const camera = cameras[record.camera_id];
               const isMatched = ['matched', 'false_positive'].includes(record.status);
               
               return (
                 <div 
                   key={record.id} 
                   className="bg-[#1a2340]/40 border border-white/5 rounded-xl p-5 hover:border-cyan-500/20 transition-all flex flex-col lg:flex-row gap-6 items-start lg:items-center relative overflow-hidden cursor-pointer"
                   onClick={() => setSelectedRecord(record)}
                 >
                   {record.status === 'matched' && (
                     <div className="absolute top-0 right-0 w-64 h-full bg-gradient-to-l from-red-500/5 to-transparent pointer-events-none" />
                   )}
                   
                   <div className="w-full lg:w-48 h-32 rounded-lg bg-black/50 border border-slate-700 overflow-hidden relative shrink-0">
                      {record.image_url ? (
                        <img src={record.image_url} alt="Snapshot Frame" className="w-full h-full object-cover" />
                      ) : (
                        <div className="w-full h-full flex flex-col items-center justify-center text-slate-600">
                          <MonitorPlay className="w-8 h-8 mb-2" />
                          <span className="text-[10px] font-mono tracking-widest">NO FRAME</span>
                        </div>
                      )}
                      
                      {record.image_url && (
                        <div className="absolute inset-0 flex items-center justify-center">
                          <div className={cn("w-24 h-24 border-2 rounded-sm", isMatched ? 'border-red-500/80 shadow-[0_0_8px_rgba(239,68,68,0.5)]' : 'border-cyan-400/50')} />
                        </div>
                      )}
                   </div>

                   <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-3 mb-2">
                         <span className="text-white font-bold text-lg truncate">
                           {record.person_name || 'Needs Review Civilian Tracked'}
                         </span>
                         {record.status === 'matched' && <span className="bg-red-500/20 border border-red-500 text-red-400 text-[10px] uppercase font-bold px-2 py-0.5 rounded tracking-wider shadow">AI MATCH</span>}
                         {record.status === 'false_positive' && <span className="bg-amber-500/20 border border-amber-500 text-amber-500 text-[10px] uppercase font-bold px-2 py-0.5 rounded tracking-wider">FALSE POSITIVE</span>}
                         {record.status === 'unmatched' && <span className="bg-slate-700 text-slate-300 text-[10px] uppercase font-bold px-2 py-0.5 rounded tracking-wider">ROUTINE TRACK</span>}
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-2 gap-x-8 gap-y-3 mt-4">
                         <div>
                            <p className="text-xs font-mono text-slate-500 uppercase tracking-widest">Confidence Index</p>
                            <p className="text-sm font-semibold mt-1">
                               <span className={cn(record.confidence >= 80 ? 'text-red-400' : 'text-cyan-400')}>{record.confidence.toFixed(1)}%</span>
                            </p>
                         </div>
                         <div>
                            <p className="text-xs font-mono text-slate-500 uppercase tracking-widest">Surveillance Node</p>
                            <p className="text-sm text-white mt-1 truncate">{camera ? `${camera.id} • ${camera.location}` : record.camera_id}</p>
                         </div>
                         <div>
                            <p className="text-xs font-mono text-slate-500 uppercase tracking-widest">Time Registered</p>
                            <p className="text-sm text-slate-300 mt-1 flex items-center gap-1.5">
                              <Clock className="w-3.5 h-3.5" />
                              {formatDate(record.detected_at)} at {formatTime(record.detected_at)}
                            </p>
                         </div>
                      </div>
                   </div>

                   <div className="flex flex-row lg:flex-col lg:justify-center items-stretch gap-2 lg:border-l lg:border-slate-700/50 lg:pl-6 w-full lg:w-48 shrink-0">
                      {record.status === 'matched' ? (
                        <>
                          <button 
                            onClick={(e) => { e.stopPropagation(); updateDetectionStatus(record.id, 'false_positive'); }}
                            className="flex-1 lg:flex-none border border-amber-500/50 text-amber-500 hover:bg-amber-500/10 px-4 py-2 rounded text-xs font-bold uppercase tracking-wider transition-colors"
                          >
                            Mark False Positive
                          </button>
                          <a 
                            href="/police/alerts" 
                            onClick={(e) => e.stopPropagation()}
                            className="flex-1 lg:flex-none bg-red-600 hover:bg-red-500 text-white text-center px-4 py-2 rounded text-xs font-bold uppercase tracking-wider transition-colors shadow-lg shadow-red-500/20"
                          >
                            View Alert
                          </a>
                        </>
                      ) : record.status === 'false_positive' ? (
                        <button 
                          onClick={(e) => { e.stopPropagation(); updateDetectionStatus(record.id, 'matched'); }}
                          className="flex-[2] lg:flex-none border border-cyan-500/50 text-cyan-400 hover:bg-cyan-500/10 px-4 py-2 rounded text-xs font-bold uppercase tracking-wider transition-colors"
                        >
                          Revert to Match
                        </button>
                      ) : (
                         <div className="text-center w-full">
                           <CheckCircle className="w-6 h-6 text-emerald-500/50 mx-auto mb-1" />
                           <span className="text-[10px] text-slate-500 uppercase tracking-widest font-bold">Standard Track</span>
                         </div>
                      )}
                   </div>
                 </div>
               )
             })
          )}
        </div>
      </div>
      
      {/* Modal */}
      {selectedRecord && (
        <DetectionDetailModal
          isOpen={!!selectedRecord}
          record={selectedRecord}
          camera={cameras[selectedRecord.camera_id]}
          onClose={() => setSelectedRecord(null)}
          onUpdateStatus={updateDetectionStatus}
        />
      )}
    </PoliceDashboardLayout>
  );
}
