'use client';

// ============================================================
// SafeVision AI — Live Surveillance Detections (Admin)
// ============================================================

import React, { useState, useEffect, useCallback } from 'react';
import AdminDashboardLayout from '@/components/layout/AdminDashboardLayout';
import { api } from '@/services/dbOperations';
import { Target, Search, Filter, MonitorPlay, AlertTriangle, CheckCircle, Clock, RefreshCcw } from 'lucide-react';
import { cn, formatTime, formatDate } from '@/lib/utils';
import type { DetectionRecord, Camera, DetectionStatus } from '@/types/database.types';
import { useMultiTableRealtime } from '@/hooks/useRealtimeSubscription';
import DetectionDetailModal from '@/components/shared/DetectionDetailModal';

export default function AdminDetectionsPage() {
  const [records, setRecords] = useState<DetectionRecord[]>([]);
  const [cameras, setCameras] = useState<Record<string, Camera>>({});
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<'all' | DetectionStatus>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedRecord, setSelectedRecord] = useState<DetectionRecord | null>(null);
  
  // Advanced filters
  const [filterConfidence, setFilterConfidence] = useState<'all' | 'high' | 'medium' | 'low'>('all');
  const [filterCameraType, setFilterCameraType] = useState('all');
  const [filterStation, setFilterStation] = useState('all');
  const [filterDistrict, setFilterDistrict] = useState('all');
  const [filterState, setFilterState] = useState('all');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [showFilters, setShowFilters] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    const [detRes, camRes] = await Promise.all([
      api.detectionRecords.get(),
      api.cameras.get()
    ]);
    
    // Create camera lookup dictionary
    const camDict: Record<string, Camera> = {};
    if (camRes.data) {
      camRes.data.forEach((c: Camera) => { camDict[c.id] = c; });
    }
    setCameras(camDict);

    // Sort detections newest first
    const sorted = (detRes.data || []).sort((a, b) => 
      new Date(b.detected_at).getTime() - new Date(a.detected_at).getTime()
    );
    setRecords(sorted);
    setLoading(false);
  }, []);

  useEffect(() => { loadData(); }, [loadData]);

  // Realtime: auto-refresh when detection_records, alerts, or cameras change
  useMultiTableRealtime(['detection_records', 'alerts', 'cameras'], () => {
    loadData();
  });

  const updateDetectionStatus = async (id: string, newStatus: DetectionStatus, notes?: string) => {
    try {
      const updates: Partial<DetectionRecord> = { status: newStatus };
      if (notes !== undefined) updates.notes = notes;
      await api.detectionRecords.update(id, updates);
      
      // Update local state if modal is open to reflect changes instantly without waiting for re-fetch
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
    const cam = cameras[r.camera_id];
    const camName = cam?.location?.toLowerCase() || '';
    const q = searchQuery.toLowerCase();
    
    // Base search & tab
    const matchesSearch = s.includes(q) || camName.includes(q) || r.camera_id.toLowerCase().includes(q);
    const matchesTab = tab === 'all' ? true : r.status === tab;
    
    // Advanced Filters
    const matchesConfidence = filterConfidence === 'all' 
       ? true 
       : filterConfidence === 'high' ? r.confidence >= 80 
       : filterConfidence === 'medium' ? r.confidence >= 50 && r.confidence < 80 
       : r.confidence < 50;
       
    const matchesCameraType = filterCameraType === 'all' ? true : cam?.camera_type === filterCameraType;
    const matchesStation = filterStation === 'all' ? true : r.station_id === filterStation;
    const matchesDistrict = filterDistrict === 'all' ? true : r.district === filterDistrict;
    const matchesState = filterState === 'all' ? true : r.state === filterState;
    
    // Date Filters
    const dTime = new Date(r.detected_at).getTime();
    const matchesStart = startDate ? dTime >= new Date(startDate).getTime() : true;
    // For end date, we add a full day (86400000 ms) to include the entire endDate day
    const matchesEnd = endDate ? dTime <= new Date(endDate).getTime() + 86400000 : true;
    
    return matchesSearch && matchesTab && matchesConfidence && matchesCameraType && matchesStation && matchesDistrict && matchesState && matchesStart && matchesEnd;
  });

  // Extract unique values for filter dropdowns
  const uniqueStations = Array.from(new Set(records.map(r => r.station_id).filter(Boolean) as string[]));
  const uniqueDistricts = Array.from(new Set(records.map(r => r.district).filter(Boolean) as string[]));
  const uniqueStates = Array.from(new Set(records.map(r => r.state).filter(Boolean) as string[]));
  const uniqueCameraTypes = Array.from(new Set(Object.values(cameras).map(c => c.camera_type).filter(Boolean) as string[]));

  return (
    <AdminDashboardLayout>
      <div className="space-y-6 max-w-7xl mx-auto">
        {/* Header */}
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
          <div>
            <h1 className="text-2xl font-bold text-white flex items-center gap-3">
              <MonitorPlay className="w-6 h-6 text-cyan-400" />
              Surveillance Grid Detections
            </h1>
            <p className="text-slate-400 text-sm mt-1">Realtime AI facial recognition tracking logs from the camera network.</p>
          </div>
          
          <div className="flex bg-[#111827] shadow-inner p-1 rounded-lg border border-slate-700/50 flex-wrap gap-1">
            <button
              onClick={() => setTab('all')}
              className={cn("px-4 py-1.5 rounded text-sm font-medium transition-colors", tab === 'all' ? 'bg-cyan-500/20 text-cyan-400' : 'text-slate-400 hover:text-white')}
            >
              All Detections
            </button>
            <button
              onClick={() => setTab('matched')}
              className={cn("px-4 py-1.5 rounded text-sm font-medium transition-colors", tab === 'matched' ? 'bg-red-500/20 text-red-400' : 'text-slate-400 hover:text-white')}
            >
              Matched AI
            </button>
            <button
              onClick={() => setTab('unmatched')}
              className={cn("px-4 py-1.5 rounded text-sm font-medium transition-colors", tab === 'unmatched' ? 'bg-slate-700/50 text-slate-300' : 'text-slate-400 hover:text-white')}
            >
              Routine Tracking
            </button>
            <button
              onClick={() => setTab('false_positive')}
              className={cn("px-4 py-1.5 rounded text-sm font-medium transition-colors", tab === 'false_positive' ? 'bg-amber-500/20 text-amber-500' : 'text-slate-400 hover:text-white')}
            >
              False Positives
            </button>
            <button
              onClick={() => setTab('resolved')}
              className={cn("px-4 py-1.5 rounded text-sm font-medium transition-colors", tab === 'resolved' ? 'bg-emerald-500/20 text-emerald-400' : 'text-slate-400 hover:text-white')}
            >
              Resolved
            </button>
          </div>
        </div>

        {/* Global Toolbar */}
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
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-5 gap-3 pt-3 border-t border-slate-700/30">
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
                  <label className="text-[10px] text-slate-500 uppercase tracking-widest font-bold mb-1 block">Station ID</label>
                  <select value={filterStation} onChange={e => setFilterStation(e.target.value)} className="w-full bg-[#0a0f18] border border-slate-700/50 rounded-lg px-3 py-1.5 text-white outline-none focus:border-cyan-500/50 text-xs">
                     <option value="all">All Stations</option>
                     {uniqueStations.map(s => <option key={s} value={s}>{s}</option>)}
                  </select>
               </div>
               <div>
                  <label className="text-[10px] text-slate-500 uppercase tracking-widest font-bold mb-1 block">District</label>
                  <select value={filterDistrict} onChange={e => setFilterDistrict(e.target.value)} className="w-full bg-[#0a0f18] border border-slate-700/50 rounded-lg px-3 py-1.5 text-white outline-none focus:border-cyan-500/50 text-xs">
                     <option value="all">All Districts</option>
                     {uniqueDistricts.map(d => <option key={d} value={d}>{d}</option>)}
                  </select>
               </div>
               <div>
                  <label className="text-[10px] text-slate-500 uppercase tracking-widest font-bold mb-1 block">State</label>
                  <select value={filterState} onChange={e => setFilterState(e.target.value)} className="w-full bg-[#0a0f18] border border-slate-700/50 rounded-lg px-3 py-1.5 text-white outline-none focus:border-cyan-500/50 text-xs">
                     <option value="all">All States</option>
                     {uniqueStates.map(s => <option key={s} value={s}>{s}</option>)}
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

        {/* Detections List */}
        <div className="space-y-4">
          {loading ? (
             <div className="text-center py-12 text-slate-500 animate-pulse">Loading Surveillance Detections...</div>
          ) : filtered.length === 0 ? (
             <div className="text-center py-12 bg-[#1a2340]/20 border border-slate-800 rounded-xl">
               <Target className="w-12 h-12 text-slate-600 mx-auto mb-3" />
               <p className="text-slate-400">No AI Detections match your criteria.</p>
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
                   {/* Background warning gradient if matched */}
                   {record.status === 'matched' && (
                     <div className="absolute top-0 right-0 w-64 h-full bg-gradient-to-l from-red-500/5 to-transparent pointer-events-none" />
                   )}
                   
                   {/* Snapshot */}
                   <div className="w-full lg:w-48 h-32 rounded-lg bg-black/50 border border-slate-700 overflow-hidden relative shrink-0">
                      {record.image_url ? (
                        <img src={record.image_url} alt="Snapshot Frame" className="w-full h-full object-cover" />
                      ) : (
                        <div className="w-full h-full flex flex-col items-center justify-center text-slate-600">
                          <MonitorPlay className="w-8 h-8 mb-2" />
                          <span className="text-[10px] font-mono uppercase tracking-widest">NO FRAME</span>
                        </div>
                      )}
                      
                      {/* AI Bounding Box overlay logic (mocked visually) */}
                      {record.image_url && (
                        <div className="absolute inset-0 flex items-center justify-center">
                          <div className={cn("w-24 h-24 border-2 rounded-sm", isMatched ? 'border-red-500/80 shadow-[0_0_8px_rgba(239,68,68,0.5)]' : 'border-cyan-400/50 shadow-[0_0_8px_rgba(34,211,238,0.3)]')} />
                        </div>
                      )}
                   </div>

                   {/* Main details */}
                   <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-3 mb-2">
                         <span className="text-white font-bold text-lg truncate">
                           {record.person_name || 'Needs Review Civilian Tracked'}
                         </span>
                         {record.status === 'matched' && <span className="bg-red-500/20 border border-red-500 text-red-400 text-[10px] uppercase font-bold px-2 py-0.5 rounded tracking-wider shadow-[0_0_8px_rgba(239,68,68,0.2)]">AI MATCH</span>}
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
                         <div>
                           <p className="text-xs font-mono text-slate-500 uppercase tracking-widest">Detection ID</p>
                           <p className="text-xs font-mono text-slate-400 mt-1.5">{record.id}</p>
                         </div>
                      </div>
                   </div>

                   {/* Action Matrix */}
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
                            href="/admin/alerts" 
                            onClick={(e) => e.stopPropagation()}
                            className="flex-1 lg:flex-none bg-red-600 hover:bg-red-500 text-white text-center px-4 py-2 rounded text-xs font-bold uppercase tracking-wider transition-colors shadow-lg shadow-red-500/20"
                          >
                            View Escalation Alert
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
    </AdminDashboardLayout>
  );
}
