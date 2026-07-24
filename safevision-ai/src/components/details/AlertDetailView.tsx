'use client';

// ============================================================
// SafeVision AI — Alert Detail View Component
// ============================================================

import React, { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import { api } from '@/services/dbOperations';
import { Alert, MissingPerson, Camera } from '@/types/database.types';
import StatusBadge from '@/components/shared/StatusBadge';
import ResolveAlertModal from '@/components/forms/ResolveAlertModal';
import { useToast } from '@/components/shared/Toast';
import { 
  ArrowLeft, MapPin, Calendar, Camera as CameraIcon, Shield, 
  Map, User, Target, CheckCircle, XCircle, Search, AlertTriangle, Loader2 
} from 'lucide-react';
import { formatDate, formatTime, cn } from '@/lib/utils';

interface AlertDetailViewProps {
  id: string;
  viewContext: 'admin' | 'police';
}

export default function AlertDetailView({ id, viewContext }: AlertDetailViewProps) {
  const [alert, setAlert] = useState<Alert | null>(null);
  const [person, setPerson] = useState<MissingPerson | null>(null);
  const [camera, setCamera] = useState<Camera | null>(null);
  const [loading, setLoading] = useState(true);
  const [showResolveModal, setShowResolveModal] = useState(false);
  const { addToast } = useToast();

  const fetchAlert = useCallback(async () => {
    setLoading(true);
    const res = await api.alerts.getById(id);
    if (res.error || !res.data) {
      setAlert(null);
      setLoading(false);
      return;
    }
    setAlert(res.data);
    const [personRes, cameraRes] = await Promise.all([
      api.missingPersons.getById(res.data.person_id),
      api.cameras.getById(res.data.camera_id)
    ]);
    if (personRes.data) setPerson(personRes.data);
    if (cameraRes.data) setCamera(cameraRes.data);
    setLoading(false);
  }, [id]);

  useEffect(() => { fetchAlert(); }, [fetchAlert]);

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center py-32 text-cyan-500">
        <Loader2 className="w-12 h-12 animate-spin mb-4" />
        <p className="text-slate-400 font-medium">Resolving alert cross-references...</p>
      </div>
    );
  }

  if (!alert) {
    return (
      <div className="text-center py-32">
        <h2 className="text-2xl font-bold text-white mb-2">Alert Not Found</h2>
        <p className="text-slate-400">The alert you are looking for does not exist in the database.</p>
      </div>
    );
  }

  const backLink = viewContext === 'admin' ? '/admin/alerts' : '/police/alerts';
  const isHighConfidence = alert.confidence >= 90;

  return (
    <div className="animate-fade-in space-y-8">
      {/* Header Actions */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <Link 
          href={backLink} 
          className="inline-flex items-center gap-2 text-sm text-slate-400 hover:text-cyan-400 transition-colors group"
        >
          <ArrowLeft className="w-4 h-4 transform group-hover:-translate-x-1 transition-transform" />
          Back to Alerts
        </Link>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        
        {/* Left Col: Alert Snapshots & AI Analysis */}
        <div className="lg:col-span-2 space-y-6">
          <div className="bg-[#1a2340]/60 border border-white/10 rounded-3xl p-6 lg:p-8 shadow-2xl backdrop-blur-md">
            <h2 className="text-2xl font-bold text-white mb-6 flex items-center gap-3">
              <AlertTriangle className={cn("w-6 h-6", isHighConfidence ? "text-red-500" : "text-amber-500")} />
              Surveillance Incident Report
            </h2>
            
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              
              {/* Snapshot block */}
              <div className="space-y-3">
                <div className="text-xs font-semibold uppercase tracking-wider text-slate-500">Captured Frame</div>
                <div className="relative aspect-video bg-slate-900 rounded-xl overflow-hidden border border-white/10 group">
                  <img src={alert.image_url} alt="Alert Capture" className="w-full h-full object-cover opacity-90 group-hover:opacity-100 transition-opacity" />
                  {/* Simulated bounding box */}
                  <div className={cn(
                    "absolute top-1/4 left-1/4 w-1/3 h-1/2 border-2 shadow-[0_0_15px_rgba(34,211,238,0.5)]",
                    isHighConfidence ? "border-red-500 shadow-[0_0_15px_rgba(239,68,68,0.5)]" : "border-cyan-400"
                  )}>
                    <div className="absolute -top-6 left-0 bg-black/80 px-2 py-0.5 text-[10px] font-mono whitespace-nowrap text-white border border-white/10">
                      ID: {alert.person_id}
                    </div>
                  </div>
                  <div className="absolute bottom-2 left-2 bg-black/60 px-2 py-1 rounded text-[10px] font-mono text-cyan-400 flex items-center gap-1.5 backdrop-blur-md border border-white/10">
                    <Target className="w-3 h-3" /> CONFIDENCE: {alert.confidence}%
                  </div>
                </div>
              </div>

              {/* Match Details block */}
              <div className="space-y-6 pt-6">
                <div>
                  <div className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-1">Detected Individual</div>
                  <Link href={`/${viewContext}/missing-persons/${alert.person_id}`} className="text-lg font-bold text-cyan-400 hover:text-cyan-300 transition-colors">
                    {alert.person_name}
                  </Link>
                </div>
                
                <div>
                  <div className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-1">Time of Detection</div>
                  <div className="text-white font-medium bg-black/20 p-2 rounded-lg border border-white/5 inline-block">
                    {formatDate(alert.created_at)} at {formatTime(alert.created_at)}
                  </div>
                </div>

                <div>
                  <div className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-1">Status</div>
                  <StatusBadge status={alert.status} size="md" />
                </div>
              </div>
            </div>
          </div>
          
          {/* Action Panel */}
          {alert.status === 'active' || alert.status === 'investigating' ? (
             <div className="bg-[#1a2340]/40 border border-t-cyan-500/50 border-white/5 rounded-2xl p-6 backdrop-blur-md shadow-[0_-5px_20px_rgba(6,182,212,0.05)]">
               <h3 className="text-lg font-semibold text-white mb-4">Investigative Actions</h3>
               <div className="flex flex-col sm:flex-row gap-4">
                 <button onClick={() => setShowResolveModal(true)} className="flex-1 bg-green-600 hover:bg-green-500 text-white font-medium py-3 rounded-xl flex items-center justify-center gap-2 transition-colors">
                   <CheckCircle className="w-5 h-5" /> Resolve Alert
                 </button>
                 <button onClick={async () => { await api.alerts.update(alert.id, { status: 'investigating' }); addToast('Officers dispatched', 'success'); fetchAlert(); }} className="flex-1 bg-amber-600 hover:bg-amber-500 text-white font-medium py-3 rounded-xl flex items-center justify-center gap-2 transition-colors">
                   <Search className="w-5 h-5" /> Dispatch Officers
                 </button>
                 <button onClick={async () => { await api.alerts.update(alert.id, { status: 'false_alarm' }); addToast('Alert marked as false alarm', 'warning'); fetchAlert(); }} className="flex-1 bg-black/40 hover:bg-black/60 border border-white/10 text-slate-300 font-medium py-3 rounded-xl flex items-center justify-center gap-2 transition-colors">
                   <XCircle className="w-5 h-5" /> False Alarm
                 </button>
               </div>
             </div>
          ) : (
            <div className="bg-black/30 border border-green-500/20 rounded-2xl p-6 text-center">
               <CheckCircle className="w-8 h-8 text-green-500 mx-auto mb-2" />
               <p className="text-white font-medium">This alert has been resolved.</p>
            </div>
          )}

        </div>

        {/* Right Col: Metadata Nodes */}
        <div className="space-y-6">
          
          {/* Camera Info */}
          {camera ? (
            <div className="bg-[#111827]/80 border border-white/10 rounded-2xl p-6">
              <h3 className="text-sm font-semibold uppercase tracking-wider text-slate-500 flex items-center gap-2 mb-4 pb-3 border-b border-white/5">
                <CameraIcon className="w-4 h-4 text-purple-400" /> Source Node
              </h3>
              <div className="space-y-4">
                <div>
                  <div className="text-xs text-slate-400 mb-1">Camera ID</div>
                  <Link href={`/${viewContext}/cameras/${camera.id}`} className="text-sm font-mono text-cyan-400 hover:text-cyan-300 transition-colors">
                    {camera.id}
                  </Link>
                </div>
                <div>
                  <div className="text-xs text-slate-400 mb-1">Name</div>
                  <div className="text-sm text-white font-medium">{camera.camera_name}</div>
                </div>
                <div>
                  <div className="text-xs text-slate-400 mb-1">Physical Location</div>
                  <div className="text-sm text-white flex items-center gap-1.5 bg-black/20 p-2 rounded-md">
                    <MapPin className="w-3.5 h-3.5 text-blue-400 hidden sm:block" />
                    {alert.location}
                  </div>
                </div>
                <div>
                   <StatusBadge status={camera.status} size="sm" />
                </div>
              </div>
            </div>
          ) : null}

          {/* Missing Person Quick Info */}
          {person && (
             <div className="bg-[#111827]/80 border border-white/10 rounded-2xl p-6">
               <h3 className="text-sm font-semibold uppercase tracking-wider text-slate-500 flex items-center gap-2 mb-4 pb-3 border-b border-white/5">
                 <User className="w-4 h-4 text-emerald-400" /> Database Match
               </h3>
               <div className="flex items-center gap-4 mb-4">
                 <img src={person.images?.[0] || ''} className="w-12 h-12 rounded-full object-cover border border-white/10" alt="" />
                 <div>
                   <div className="text-sm font-bold text-white">{person.full_name}</div>
                   <div className="text-xs text-slate-400">{person.age}y • {person.gender}</div>
                 </div>
               </div>
               <Link href={`/${viewContext}/missing-persons/${person.id}`} className="w-full block text-center py-2 rounded-lg bg-white/5 hover:bg-white/10 text-cyan-400 text-sm font-medium transition-colors border border-white/5">
                 View Full Dossier
               </Link>
             </div>
          )}
          
        </div>
      </div>

      {/* Resolve Modal */}
      <ResolveAlertModal
        isOpen={showResolveModal}
        onClose={() => setShowResolveModal(false)}
        onSuccess={fetchAlert}
        alert={alert}
      />
    </div>
  );
}
