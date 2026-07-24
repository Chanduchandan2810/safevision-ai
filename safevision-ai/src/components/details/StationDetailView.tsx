'use client';

// ============================================================
// SafeVision AI — Police Station Detail View Component
// ============================================================

import React, { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { api } from '@/services/dbOperations';
import { PoliceStation, Camera } from '@/types/database.types';
import StatusBadge from '@/components/shared/StatusBadge';
import StationForm from '@/components/forms/StationForm';
import { useToast } from '@/components/shared/Toast';
import { useAuth } from '@/context/AuthContext';
import { logActivity } from '@/services/activityLogger';
import { notifyStationRejected } from '@/services/notificationService';
import { 
  ArrowLeft, MapPin, Shield, Building, Mail, Phone, User,
  Map, Activity, Camera as CameraIcon, CheckCircle, XCircle, Edit, Trash2, Loader2, Database, Plus, CheckSquare, Square, X
} from 'lucide-react';
import { formatDate, cn } from '@/lib/utils';
import AssignCameraModal from '@/components/forms/AssignCameraModal';

interface StationDetailViewProps {
  id: string;
  viewContext: 'admin' | 'police';
}

export default function StationDetailView({ id, viewContext }: StationDetailViewProps) {
  const [station, setStation] = useState<PoliceStation | null>(null);
  const [cameras, setCameras] = useState<Camera[]>([]);
  const [loading, setLoading] = useState(true);
  const [formMode, setFormMode] = useState<'edit' | 'approve' | null>(null);
  const [showAssignCamera, setShowAssignCamera] = useState(false);
  const [selectMode, setSelectMode] = useState(false);
  const [selectedCameraIds, setSelectedCameraIds] = useState<Set<string>>(new Set());
  const [removingCameras, setRemovingCameras] = useState(false);
  const { addToast } = useToast();
  const { user } = useAuth();
  const router = useRouter();

  const fetchData = useCallback(async () => {
    setLoading(true);
    const res = await api.stations.getById(id);
    if (res.error || !res.data) {
      setStation(null);
      setLoading(false);
      return;
    }
    setStation(res.data);

    const camsRes = await api.cameraAccess.getCamerasForStation(id);
    if (camsRes.data) {
      setCameras(camsRes.data as any);
    }
    
    setLoading(false);
  }, [id]);

  useEffect(() => { fetchData(); }, [fetchData]);

  async function handleReject() {
    if (!station) return;
    if (!confirm('Are you sure you want to reject this station request?')) return;
    
    try {
      const { auth } = await import('@/lib/firebase');
      const token = await auth?.currentUser?.getIdToken();
      
      const apiUrl = process.env.NEXT_PUBLIC_API_BASE_URL || 'http://localhost:8000';
      const res = await fetch(`${apiUrl}/api/v1/admin/stations/${station.id}/status`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({ approval_status: 'rejected' })
      });
      
      if (!res.ok) throw new Error('Failed to reject station');
      
      await logActivity({
        action: 'station_rejected',
        userId: user?.uid,
        targetType: 'station',
        targetId: station.id,
        details: `Rejected registration for ${station.station_name}`,
      });
      await notifyStationRejected(station.station_name);

      addToast('Station request rejected', 'success');
      router.push('/admin/station-requests');
    } catch (e) {
      console.error(e);
      addToast('Failed to reject station', 'error');
    }
  }

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center py-32 text-cyan-500">
        <Loader2 className="w-12 h-12 animate-spin mb-4" />
        <p className="text-slate-400 font-medium">Retrieving station metrics...</p>
      </div>
    );
  }

  if (!station) {
    return (
      <div className="text-center py-32">
        <h2 className="text-2xl font-bold text-white mb-2">Station Not Found</h2>
        <p className="text-slate-400">This station identifier could not be located in the central registry.</p>
      </div>
    );
  }

  const backLink = viewContext === 'admin' ? '/admin/stations' : '/police/dashboard';

  return (
    <div className="animate-fade-in space-y-8">
      {/* Header Actions */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <Link 
          href={backLink} 
          className="inline-flex items-center gap-2 text-sm text-slate-400 hover:text-cyan-400 transition-colors group"
        >
          <ArrowLeft className="w-4 h-4 transform group-hover:-translate-x-1 transition-transform" />
          {viewContext === 'admin' ? 'Back to Registry' : 'Back to Dashboard'}
        </Link>

        {viewContext === 'admin' && (
          <div className="flex items-center gap-3 w-full sm:w-auto">
            <button onClick={() => setFormMode('edit')} className="flex-1 sm:flex-none px-4 py-2 rounded-xl bg-[#1a2340] border border-blue-500/30 text-blue-400 hover:bg-blue-500/10 font-medium flex justify-center items-center gap-2 transition-colors text-sm shadow-lg shadow-blue-500/5">
              <Edit className="w-4 h-4" /> Edit Profile
            </button>
            {station.approval_status === 'pending' && (
              <>
                <button onClick={() => setFormMode('approve')} className="px-4 py-2 rounded-xl bg-green-500/10 border border-green-500/30 text-green-400 hover:bg-green-500/20 font-medium flex justify-center items-center gap-2 transition-colors text-sm">
                  <CheckCircle className="w-4 h-4" /> Approve
                </button>
                <button onClick={handleReject} className="px-4 py-2 rounded-xl bg-red-500/10 border border-red-500/30 text-red-400 hover:bg-red-500/20 font-medium flex justify-center items-center gap-2 transition-colors text-sm">
                  <XCircle className="w-4 h-4" /> Reject
                </button>
              </>
            )}
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        
        {/* Left Col: Station Details */}
        <div className="lg:col-span-2 space-y-6">
          <div className="bg-[#1a2340]/60 border border-white/10 rounded-3xl p-6 lg:p-8 shadow-2xl backdrop-blur-md">
            <div className="flex flex-col md:flex-row gap-6 mb-8 pb-8 border-b border-white/10">
              <div className="w-24 h-24 bg-blue-500/10 rounded-2xl border border-blue-500/30 flex items-center justify-center shrink-0">
                <Building className="w-10 h-10 text-cyan-400" />
              </div>
              <div className="flex-1">
                <div className="flex items-center justify-between mb-2">
                  <h1 className="text-3xl font-extrabold text-white tracking-tight">{station.station_name}</h1>
                  <StatusBadge status={station.approval_status} />
                </div>
                <p className="text-slate-400 text-sm mb-4">Official Central Registry ID: <span className="font-mono text-cyan-500">{station.id}</span></p>
                <div className="flex flex-wrap items-center gap-4 text-sm text-slate-300">
                  <span className="flex items-center gap-1.5"><MapPin className="w-4 h-4 text-blue-400" /> {station.address}, {station.district}, {station.state}</span>
                </div>
              </div>
            </div>

            <h3 className="text-lg font-semibold text-white mb-6 flex items-center gap-2">
              <Shield className="w-5 h-5 text-emerald-400" /> Contact & Performance
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              
              <div className="space-y-4">
                <div className="bg-black/20 p-4 rounded-xl border border-white/5">
                  <div className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-1">Commanding Officer</div>
                  <div className="text-white font-medium flex items-center gap-2">
                    <User className="w-4 h-4 text-slate-400" /> {station.officer_name}
                  </div>
                </div>
                <div className="bg-black/20 p-4 rounded-xl border border-white/5">
                  <div className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-1">Emergency Contact</div>
                  <div className="text-white font-medium flex items-center gap-2">
                    <Phone className="w-4 h-4 text-amber-500" /> {station.phone}
                  </div>
                </div>
                <div className="bg-black/20 p-4 rounded-xl border border-white/5">
                  <div className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-1">Official Email</div>
                  <div className="text-white font-medium flex items-center gap-2">
                    <Mail className="w-4 h-4 text-cyan-400" /> {station.email}
                  </div>
                </div>
              </div>

              <div className="space-y-6">
                 <div>
                   <div className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-2 flex justify-between">
                     <span>Performance Score</span>
                     <span className="text-cyan-400 font-bold">{station.performance_score}/100</span>
                   </div>
                   <div className="w-full bg-slate-800 rounded-full h-2">
                     <div className="bg-gradient-to-r from-cyan-500 to-blue-500 h-2 rounded-full shadow-[0_0_10px_rgba(34,211,238,0.5)]" style={{ width: `${station.performance_score}%` }}></div>
                   </div>
                 </div>

                 <div className="grid grid-cols-2 gap-4">
                   <div className="bg-black/30 p-4 rounded-xl border border-white/5 text-center">
                     <div className="text-2xl font-bold text-white mb-1">{cameras.length}</div>
                     <div className="text-xs text-slate-500 uppercase tracking-wider">Active Nodes</div>
                   </div>
                   <div className="bg-black/30 p-4 rounded-xl border border-white/5 text-center">
                     <div className="text-2xl font-bold text-white mb-1">{formatDate(station.created_at).split(' ')[0]}</div>
                     <div className="text-xs text-slate-500 uppercase tracking-wider">Joined Grid</div>
                   </div>
                 </div>
              </div>

            </div>
          </div>
        </div>

        {/* Right Col: Associated Cameras */}
        <div className="space-y-6">
          <div className="bg-[#1a2340]/40 border border-white/5 rounded-2xl p-6 backdrop-blur-md">
             {/* Header */}
             <div className="flex items-center justify-between mb-4 pb-3 border-b border-white/10">
               <h3 className="text-sm font-semibold uppercase tracking-wider text-slate-500 flex items-center gap-2">
                 <CameraIcon className="w-4 h-4 text-cyan-400" /> Assigned Nodes ({cameras.length})
               </h3>
               {viewContext === 'admin' && station.approval_status === 'approved' && cameras.length > 0 && (
                 <div className="flex items-center gap-1.5">
                   {!selectMode ? (
                     <button
                       onClick={() => { setSelectMode(true); setSelectedCameraIds(new Set()); }}
                       className="px-2.5 py-1 rounded-lg bg-red-500/10 border border-red-500/20 text-red-400 hover:bg-red-500/20 text-[10px] font-semibold flex items-center gap-1 transition-colors"
                     >
                       <Trash2 className="w-3 h-3" /> Remove
                     </button>
                   ) : (
                     <button
                       onClick={() => { setSelectMode(false); setSelectedCameraIds(new Set()); }}
                       className="px-2.5 py-1 rounded-lg bg-slate-500/10 border border-slate-500/20 text-slate-400 hover:bg-slate-500/20 text-[10px] font-semibold flex items-center gap-1 transition-colors"
                     >
                       <X className="w-3 h-3" /> Cancel
                     </button>
                   )}
                 </div>
               )}
             </div>

             {/* Select mode toolbar */}
             {selectMode && cameras.length > 0 && (
               <div className="flex items-center justify-between mb-3 px-1">
                 <div className="flex items-center gap-2">
                   <button
                     onClick={() => setSelectedCameraIds(new Set(cameras.map(c => c.id)))}
                     className="text-[10px] text-cyan-400 hover:text-cyan-300 transition-colors font-semibold"
                   >
                     Select All
                   </button>
                   <span className="text-slate-600 text-[10px]">|</span>
                   <button
                     onClick={() => setSelectedCameraIds(new Set())}
                     className="text-[10px] text-slate-400 hover:text-white transition-colors"
                   >
                     Clear
                   </button>
                 </div>
                 <span className="text-[10px] text-slate-500">
                   {selectedCameraIds.size > 0 ? <span className="text-red-400 font-semibold">{selectedCameraIds.size} selected</span> : 'Tap cameras to select'}
                 </span>
               </div>
             )}

             {cameras.length > 0 ? (
               <div className="space-y-2">
                 {cameras.map(camera => {
                   const isSelected = selectedCameraIds.has(camera.id);
                   if (selectMode) {
                     return (
                       <button
                         key={camera.id}
                         type="button"
                         onClick={() => {
                           setSelectedCameraIds(prev => {
                             const next = new Set(prev);
                             if (next.has(camera.id)) next.delete(camera.id);
                             else next.add(camera.id);
                             return next;
                           });
                         }}
                         className={cn(
                           "w-full flex items-center gap-3 p-3 rounded-lg border text-left transition-all",
                           isSelected
                             ? "bg-red-500/10 border-red-500/30"
                             : "bg-black/20 border-white/5 hover:border-white/15"
                         )}
                       >
                         {isSelected
                           ? <CheckSquare className="w-4 h-4 text-red-400 shrink-0" />
                           : <Square className="w-4 h-4 text-slate-600 shrink-0" />}
                         <div className="flex-1 min-w-0">
                           <div className="flex justify-between items-center">
                             <span className={cn("text-sm font-bold truncate", isSelected ? "text-red-300" : "text-white")}>{camera.camera_name}</span>
                             <StatusBadge status={camera.status} size="sm" />
                           </div>
                           <div className="text-xs text-slate-500 truncate flex items-center gap-1 mt-1">
                             <MapPin className="w-3 h-3 text-slate-600" /> {camera.location}
                           </div>
                         </div>
                       </button>
                     );
                   }
                   return (
                     <Link key={camera.id} href={`/${viewContext}/cameras/${camera.id}`} className="block bg-black/20 p-3 rounded-lg border border-white/5 hover:border-cyan-500/30 transition-colors group">
                       <div className="flex justify-between items-center mb-1">
                         <span className="text-sm tracking-wide font-bold text-white group-hover:text-cyan-400 transition-colors truncate max-w-[120px]">{camera.camera_name}</span>
                         <StatusBadge status={camera.status} size="sm" />
                       </div>
                       <div className="text-xs text-slate-500 truncate flex items-center gap-1 mt-2">
                         <MapPin className="w-3 h-3 text-slate-600" /> {camera.location}
                       </div>
                     </Link>
                   );
                 })}
               </div>
             ) : (
               <div className="text-center py-6">
                 <Database className="w-8 h-8 text-slate-600 mx-auto mb-2" />
                 <p className="text-slate-400 text-sm">No cameras currently assigned to this station.</p>
               </div>
             )}

             {/* Delete selected action bar */}
             {selectMode && selectedCameraIds.size > 0 && (
               <div className="mt-4 pt-3 border-t border-white/10 flex items-center justify-between">
                 <p className="text-xs text-red-400">{selectedCameraIds.size} camera{selectedCameraIds.size !== 1 ? 's' : ''} will be unassigned</p>
                 <button
                   onClick={async () => {
                     if (!confirm(`Unassign ${selectedCameraIds.size} camera${selectedCameraIds.size !== 1 ? 's' : ''} from ${station.station_name}? They will remain in the system.`)) return;
                     setRemovingCameras(true);
                     try {
                       await api.cameraAccess.bulkRevoke(Array.from(selectedCameraIds), station.id);
                       addToast(`${selectedCameraIds.size} camera${selectedCameraIds.size !== 1 ? 's' : ''} unassigned from station`, 'success');
                       setSelectMode(false);
                       setSelectedCameraIds(new Set());
                       fetchData();
                     } catch (err) {
                       addToast('Failed to remove cameras', 'error');
                     } finally {
                       setRemovingCameras(false);
                     }
                   }}
                   disabled={removingCameras}
                   className="px-4 py-2 rounded-lg bg-red-600 hover:bg-red-500 text-white text-xs font-semibold flex items-center gap-1.5 transition-colors disabled:opacity-50"
                 >
                   {removingCameras ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Trash2 className="w-3.5 h-3.5" />}
                   {removingCameras ? 'Unassigning...' : 'Confirm Unassign'}
                 </button>
               </div>
             )}

             {/* Assign Camera Button */}
             {viewContext === 'admin' && station.approval_status === 'approved' && !selectMode && (
               <button
                 onClick={() => setShowAssignCamera(true)}
                 className="w-full mt-4 py-2.5 rounded-xl bg-cyan-500/10 border border-cyan-500/20 text-cyan-400 hover:bg-cyan-500/20 text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors"
               >
                 <Plus className="w-3.5 h-3.5" /> Assign Camera
               </button>
             )}
          </div>
        </div>
      </div>

      {/* Forms */}
      {formMode && (
        <StationForm
          isOpen={true}
          mode={formMode as 'edit' | 'approve'}
          onClose={() => setFormMode(null)}
          onSuccess={fetchData}
          editData={station}
        />
      )}

      {/* Assign Camera Modal */}
      <AssignCameraModal
        isOpen={showAssignCamera}
        onClose={() => setShowAssignCamera(false)}
        onSuccess={fetchData}
        stationId={station.id}
        stationName={station.station_name}
        alreadyAssignedIds={cameras.map(c => c.id)}
      />
    </div>
  );
}
