'use client';

// ============================================================
// SafeVision AI — Camera Detail View Component
// ============================================================

import React, { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { api } from '@/services/dbOperations';
import { Camera, Alert, PoliceStation } from '@/types/database.types';
import StatusBadge from '@/components/shared/StatusBadge';
import CameraForm from '@/components/forms/CameraForm';
import { WebRTCPlayer } from '@/components/dashboard/WebRTCPlayer';
import { useToast } from '@/components/shared/Toast';
import { 
  ArrowLeft, MapPin, Camera as CameraIcon, Shield, 
  Activity, Video, Database, Loader2, Edit, Trash2, CheckCircle, Navigation
} from 'lucide-react';
import { formatDate, formatTime, cn } from '@/lib/utils';
import { useFastAPIRealtime } from '@/hooks/useFastAPIRealtime';

interface CameraDetailViewProps {
  id: string;
  viewContext: 'admin' | 'police';
}

export default function CameraDetailView({ id, viewContext }: CameraDetailViewProps) {
  const [camera, setCamera] = useState<Camera | null>(null);
  const [station, setStation] = useState<PoliceStation | null>(null);
  const [recentAlerts, setRecentAlerts] = useState<Alert[]>([]);
  const [loading, setLoading] = useState(true);
  const [showEditModal, setShowEditModal] = useState(false);
  const { addToast } = useToast();
  const router = useRouter();

  const fetchData = useCallback(async () => {
    setLoading(true);
    const res = await api.cameras.getById(id);
    if (res.error || !res.data) {
      setCamera(null);
      setLoading(false);
      return;
    }
    setCamera(res.data);

    const [stationRes, alertsRes] = await Promise.all([
      api.stations.getById(res.data.station_id),
      api.alerts.get({ eq: { camera_id: id } })
    ]);
    
    if (stationRes.data) setStation(stationRes.data);
    if (alertsRes.data) {
      setRecentAlerts(alertsRes.data.sort((a: any, b: any) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()).slice(0, 5));
    }
    
    setLoading(false);
  }, [id]);

  useEffect(() => { fetchData(); }, [fetchData]);

  // FastAPI Realtime: refresh camera on status changes
  useFastAPIRealtime('cameras', (payload: any) => {
    if (payload?.new?._status_update) {
      if (camera && camera.id === payload.new.camera_id) {
        setCamera(prev => prev ? { ...prev, status: payload.new.status } : prev);
      }
    } else if (payload?.new?.id === id || payload?.old?.id === id) {
      fetchData();
    }
  });

  async function handleDelete() {
    if (!camera) return;
    if (!confirm('Are you sure you want to completely decommission this node?')) return;
    await api.cameras.delete(camera.id);
    addToast('Camera node decommissioned successfully', 'success');
    router.push(viewContext === 'admin' ? '/admin/cameras' : '/police/cameras');
  }

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center py-32 text-cyan-500">
        <Loader2 className="w-12 h-12 animate-spin mb-4" />
        <p className="text-slate-400 font-medium">Connecting to node feed...</p>
      </div>
    );
  }

  if (!camera) {
    return (
      <div className="text-center py-32">
        <h2 className="text-2xl font-bold text-white mb-2">Node Offline</h2>
        <p className="text-slate-400">The requested camera node could not be located on the network.</p>
      </div>
    );
  }

  const backLink = viewContext === 'admin' ? '/admin/cameras' : '/police/cameras';

  return (
    <div className="animate-fade-in space-y-8">
      {/* Header Actions */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <Link 
          href={backLink} 
          className="inline-flex items-center gap-2 text-sm text-slate-400 hover:text-cyan-400 transition-colors group"
        >
          <ArrowLeft className="w-4 h-4 transform group-hover:-translate-x-1 transition-transform" />
          Back to Grid
        </Link>

        {viewContext === 'admin' && (
          <div className="flex items-center gap-3 w-full sm:w-auto">
            <button onClick={() => setShowEditModal(true)} className="flex-1 sm:flex-none px-4 py-2 rounded-xl bg-[#1a2340] border border-blue-500/30 text-blue-400 hover:bg-blue-500/10 font-medium flex justify-center items-center gap-2 transition-colors text-sm shadow-lg shadow-blue-500/5">
              <Edit className="w-4 h-4" /> Configure Node
            </button>
            <button onClick={handleDelete} className="px-4 py-2 rounded-xl bg-red-500/10 border border-red-500/30 text-red-400 hover:bg-red-500/20 font-medium flex justify-center items-center gap-2 transition-colors text-sm">
              <Trash2 className="w-4 h-4" /> Decommission
            </button>
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        
        {/* Left Col: Live Stream UI */}
        <div className="lg:col-span-2 space-y-6">
          <div className="bg-[#111827]/80 backdrop-blur-xl border border-white/5 rounded-2xl overflow-hidden shadow-2xl">
            {/* Player Header */}
            <div className="px-4 py-3 bg-black/40 border-b border-white/5 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <Video className="w-4 h-4 text-cyan-400" />
                <span className="font-mono text-xs text-white tracking-widest">{camera.id} / LIVE</span>
              </div>
              <StatusBadge status={camera.status} size="sm" />
            </div>

            {/* Video Feed */}
            <div className="aspect-video relative bg-slate-900 group">
              {(() => {
                const isOnline = camera.status === 'LIVE' || camera.status === 'online';
                const isConnecting = camera.status === 'CONNECTING' || camera.status === 'connecting';
                
                if (isOnline) {
                  return (
                    <>
                      <div className="absolute inset-0 bg-[linear-gradient(rgba(255,255,255,0.03)_1px,transparent_1px),linear-gradient(90deg,rgba(255,255,255,0.03)_1px,transparent_1px)] bg-[size:30px_30px] opacity-20 z-10 pointer-events-none" />
                      <div className="absolute inset-0 z-0">
                        <WebRTCPlayer cameraId={camera.id} streamUrl={camera.stream_url} className="w-full h-full opacity-60" />
                      </div>
                      
                      {/* Tracking Overlay */}
                      <div className="absolute top-1/2 left-1/3 w-20 h-32 border border-cyan-500/50 outline outline-1 outline-cyan-500/20 animate-pulse bg-cyan-500/10 z-10">
                        <div className="absolute -top-5 left-0 text-[9px] font-mono text-cyan-400 bg-black/80 px-1 border border-cyan-500/50">TRACKING</div>
                      </div>

                      <div className="absolute bottom-4 left-4 flex gap-2 z-10">
                        <div className="bg-black/60 backdrop-blur-md px-2 py-1 rounded text-[10px] font-mono text-red-400 border border-red-500/30 flex items-center gap-1">
                          <div className="w-1.5 h-1.5 rounded-full bg-red-500 animate-pulse" /> REC
                        </div>
                        <div className="bg-black/60 backdrop-blur-md px-2 py-1 rounded text-[10px] font-mono text-cyan-400 border border-cyan-500/30">
                          FPS: 28.5
                        </div>
                      </div>
                    </>
                  );
                }
                return (
                  <div className="absolute inset-0 flex flex-col items-center justify-center z-20">
                    <Video className="w-12 h-12 text-slate-700 mb-2" />
                    <p className="text-slate-500 font-mono text-sm">{isConnecting ? 'CONNECTING...' : 'NO SIGNAL DETECTED'}</p>
                  </div>
                );
              })()}
            </div>
            
            {/* Player Footer */}
            <div className="px-4 py-4 bg-black/40 border-t border-white/5 grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
              <div>
                <div className="text-xs text-slate-500 tracking-wider">NAME</div>
                <div className="text-white font-medium truncate">{camera.camera_name}</div>
              </div>
              <div>
                <div className="text-xs text-slate-500 tracking-wider">LOCATION</div>
                <div className="text-white font-medium truncate flex items-center gap-1"><MapPin className="w-3.5 h-3.5" />{camera.location}</div>
              </div>
              <div>
                <div className="text-xs text-slate-500 tracking-wider">LAST ACTIVE</div>
                <div className="text-white font-medium">{formatDate(camera.last_active)}</div>
              </div>
              <div>
                <div className="text-xs text-slate-500 tracking-wider">CONNECTIVITY</div>
                <div className="text-green-400 font-medium flex items-center gap-1"><CheckCircle className="w-3.5 h-3.5" /> STABLE</div>
              </div>
            </div>
          </div>
        </div>

        {/* Right Col: Assignments & Recent Alerts */}
        <div className="space-y-6">
          
          {/* Station Assignment */}
          <div className="bg-[#1a2340]/40 border border-white/5 rounded-2xl p-6 backdrop-blur-md">
            <h3 className="text-sm font-semibold uppercase tracking-wider text-slate-500 flex items-center gap-2 mb-4 pb-3 border-b border-white/10">
              <Shield className="w-4 h-4 text-blue-400" /> Supervised By
            </h3>
            {station ? (
              <div className="space-y-3">
                <div className="text-base font-bold text-white">{station.station_name}</div>
                <div className="text-sm text-slate-400 flex items-center gap-2">
                  <Navigation className="w-4 h-4 text-slate-500" /> {station.district}, {station.state}
                </div>
                {viewContext === 'admin' && (
                  <Link href={`/admin/stations/${station.id}`} className="mt-2 text-cyan-400 hover:text-cyan-300 text-xs font-semibold inline-flex items-center gap-1">
                    View Station Details &rarr;
                  </Link>
                )}
              </div>
            ) : (
              <p className="text-sm text-slate-400">Node currently unassigned to any station grid.</p>
            )}
          </div>

          {/* Recent Detections/Alerts */}
          <div className="bg-[#1a2340]/40 border border-white/5 rounded-2xl p-6 backdrop-blur-md">
             <h3 className="text-sm font-semibold uppercase tracking-wider text-slate-500 flex items-center gap-2 mb-4 pb-3 border-b border-white/10">
               <Activity className="w-4 h-4 text-red-400" /> Recent Node Activity
             </h3>
             {recentAlerts.length > 0 ? (
               <div className="space-y-4">
                 {recentAlerts.map(alert => (
                   <Link key={alert.id} href={`/${viewContext}/alerts/${alert.id}`} className="block bg-black/20 p-3 rounded-lg border border-white/5 hover:border-cyan-500/30 transition-colors group">
                     <div className="flex justify-between items-start mb-1">
                       <span className="text-sm tracking-wide font-bold text-white group-hover:text-cyan-400 transition-colors">{alert.person_name}</span>
                       <StatusBadge status={alert.status} size="sm" />
                     </div>
                     <div className="flex justify-between items-center mt-2">
                       <span className="text-xs text-slate-500">{formatDate(alert.created_at)}</span>
                       <span className="text-xs font-mono text-cyan-400">{alert.confidence}% match</span>
                     </div>
                   </Link>
                 ))}
               </div>
             ) : (
               <div className="text-center py-6">
                 <Database className="w-8 h-8 text-slate-600 mx-auto mb-2" />
                 <p className="text-slate-400 text-sm">No recent incidents detected on this node.</p>
               </div>
             )}
          </div>

        </div>
      </div>

      {/* Edit Modal */}
      <CameraForm
        isOpen={showEditModal}
        onClose={() => setShowEditModal(false)}
        onSuccess={fetchData}
        editData={camera}
      />
    </div>
  );
}
