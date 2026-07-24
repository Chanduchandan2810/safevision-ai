import React from 'react';
import { Target, MonitorPlay, CheckCircle, AlertTriangle, FileText, Clock, X, MapPin } from 'lucide-react';
import type { DetectionRecord, Camera, DetectionStatus } from '@/types/database.types';
import { cn, formatTime, formatDate } from '@/lib/utils';
import { api } from '@/services/dbOperations';
import type { Alert } from '@/types/database.types';

interface DetectionDetailModalProps {
  record: DetectionRecord;
  camera: Camera | undefined;
  onClose: () => void;
  onUpdateStatus: (id: string, status: DetectionStatus, notes?: string) => Promise<void>;
  onDelete?: (id: string) => Promise<void>;
  isOpen: boolean;
}

export default function DetectionDetailModal({ record, camera, onClose, onUpdateStatus, onDelete, isOpen }: DetectionDetailModalProps) {
  const [notes, setNotes] = React.useState(record.notes || '');
  const [isUpdating, setIsUpdating] = React.useState(false);
  const [linkedAlert, setLinkedAlert] = React.useState<Alert | null>(null);

  React.useEffect(() => {
    // Attempt to quickly find an alert linked to this detection if there is one
    api.alerts.get().then(res => {
      const match = (res.data || []).find((a: any) => a.detection_record_id === record.id);
      if (match) setLinkedAlert(match);
    });
  }, [record.id]);

  if (!isOpen) return null;

  const handleUpdate = async (status: DetectionStatus) => {
    setIsUpdating(true);
    await onUpdateStatus(record.id, status, notes);
    setIsUpdating(false);
  };

  const handleDelete = async () => {
    if (!onDelete) return;
    if (confirm('Are you sure you want to permanently delete this detection record? This action will cascade to all related notifications and logs.')) {
       setIsUpdating(true);
       await onDelete(record.id);
       setIsUpdating(false);
       onClose();
    }
  };

  const isMatched = ['matched', 'confirmed', 'false_positive'].includes(record.status);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
      <div className="bg-[#0f1524] border border-slate-700/50 rounded-2xl w-full max-w-3xl overflow-hidden shadow-2xl flex flex-col max-h-[90vh]">
        {/* Header */}
        <div className="flex justify-between items-center p-4 border-b border-white/10 bg-[#1a2340]/50 shrink-0">
          <h2 className="text-xl font-bold text-white flex items-center gap-3">
            <MonitorPlay className="w-5 h-5 text-cyan-400" />
            Detection Logistics Report
          </h2>
          <button onClick={onClose} className="p-1 hover:bg-white/10 rounded-md transition-colors text-slate-400 hover:text-white">
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content */}
        <div className="p-6 overflow-y-auto space-y-6 flex-1">
          {/* Top block */}
          <div className="flex flex-col md:flex-row gap-6">
            <div className="w-full md:w-1/2 rounded-lg bg-black/50 border border-slate-800 overflow-hidden relative shrink-0">
               {record.image_url ? (
                 <img src={record.image_url} alt="Snapshot Frame" className="w-full object-cover" />
               ) : (
                 <div className="w-full aspect-[4/3] flex flex-col items-center justify-center text-slate-600">
                   <MonitorPlay className="w-10 h-10 mb-2 text-slate-700" />
                   <span className="text-xs font-mono uppercase tracking-widest text-slate-500">NO FRAME</span>
                 </div>
               )}
               {record.image_url && (
                 <div className="absolute inset-0 flex items-center justify-center">
                   <div className={cn("w-32 h-32 border-2 rounded-sm", isMatched ? 'border-red-500/80 shadow-[0_0_8px_rgba(239,68,68,0.5)]' : 'border-cyan-400/50 shadow-[0_0_8px_rgba(34,211,238,0.3)]')} />
                 </div>
               )}
            </div>

            <div className="flex-1 space-y-4">
              <div>
                <h3 className="text-sm font-mono text-slate-500 uppercase tracking-widest mb-1">Target Identified</h3>
                <p className="text-2xl font-bold text-white">{record.person_name || 'Needs Review Civilian Tracked'}</p>
                <div className="flex items-center gap-2 mt-2">
                   {record.status === 'matched' && <span className="bg-red-500/20 text-red-400 border border-red-500/50 px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-widest">AI Match</span>}
                   {record.status === 'false_positive' && <span className="bg-amber-500/20 text-amber-500 border border-amber-500/50 px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-widest">False Positive</span>}
                   {record.status === 'resolved' && <span className="bg-emerald-500/20 text-emerald-400 border border-emerald-500/50 px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-widest">Resolved</span>}
                   {record.status === 'unmatched' && <span className="bg-slate-700 text-slate-300 border border-slate-600 px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-widest">Routine Track</span>}
                   
                   <span className={cn('text-xs font-bold px-2 py-0.5 rounded', record.confidence >= 80 ? 'bg-red-500/10 text-red-400' : 'bg-cyan-500/10 text-cyan-400')}>
                      {record.confidence.toFixed(1)}% Confidence
                   </span>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="bg-[#1a2340]/40 p-3 rounded-lg border border-white/5">
                  <p className="text-[10px] font-mono uppercase text-slate-500 tracking-wider mb-1">Camera Node</p>
                  <p className="text-sm text-white font-medium truncate">{camera?.camera_name || record.camera_name || record.camera_id}</p>
                  <p className="text-xs text-slate-400 mt-1 flex items-center gap-1 truncate"><MapPin className="w-3 h-3" />{camera?.location || 'Unknown'}</p>
                </div>
                
                <div className="bg-[#1a2340]/40 p-3 rounded-lg border border-white/5">
                  <p className="text-[10px] font-mono uppercase text-slate-500 tracking-wider mb-1">Timestamp</p>
                  <p className="text-sm text-white font-medium">{formatDate(record.detected_at)}</p>
                  <p className="text-xs text-slate-400 mt-1 flex items-center gap-1"><Clock className="w-3 h-3" />{formatTime(record.detected_at)}</p>
                </div>

                <div className="bg-[#1a2340]/40 p-3 rounded-lg border border-white/5 col-span-2">
                  <p className="text-[10px] font-mono uppercase text-slate-500 tracking-wider mb-1">Jurisdiction</p>
                  <p className="text-sm text-white">{record.district}, {record.state}</p>
                  <p className="text-xs text-slate-400 mt-1">Station ID: {record.station_id}</p>
                </div>
                
                {linkedAlert && (
                   <div className="bg-[#1a2340]/40 p-3 rounded-lg border border-red-500/20 col-span-2 flex justify-between items-center">
                     <div>
                       <p className="text-[10px] font-mono uppercase text-red-500 tracking-wider mb-1 flex items-center gap-1">
                         <AlertTriangle className="w-3 h-3" /> Escalation Tracking
                       </p>
                       <p className="text-sm text-white font-semibold flex items-baseline gap-2">
                         Alert State: <span className="uppercase text-amber-400 font-mono tracking-wide">{linkedAlert.status.replace('_', ' ')}</span>
                       </p>
                     </div>
                     <span className="text-[10px] font-mono uppercase text-slate-500 bg-black/50 px-2 py-1 rounded">ID: {linkedAlert.id}</span>
                   </div>
                )}
              </div>
            </div>
          </div>

          <div className="border-t border-slate-700/50 pt-4">
            <h3 className="text-sm font-mono text-slate-500 uppercase tracking-widest mb-3 flex items-center gap-2">
              <FileText className="w-4 h-4" /> Operational Notes
            </h3>
            <textarea
              className="w-full bg-[#0a0f18] border border-slate-700/50 rounded-lg p-3 text-sm text-white outline-none focus:border-cyan-500/50 resize-none h-24 font-mono placeholder-slate-600"
              placeholder="Enter specific deployment logs, confirmation notes, or reasons for false positive..."
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              disabled={isUpdating}
            />
          </div>
        </div>

        {/* Footer Actions */}
        <div className="p-4 border-t border-white/10 bg-[#1a2340]/50 flex gap-3 justify-between items-center shrink-0">
          <div className="flex gap-2">
             {onDelete && (
                <button
                  disabled={isUpdating}
                  onClick={handleDelete}
                  className="px-3 py-2 text-red-500 hover:bg-red-500/10 rounded-md text-xs font-bold uppercase tracking-wider transition-colors disabled:opacity-50"
                  title="Permamently delete detection"
                >
                  Purge Record
                </button>
             )}
             
             {record.status === 'unmatched' && (
                <button
                  disabled={isUpdating}
                  onClick={() => alert('Link Missing Person workflow will open the manual ID match screen.')}
                  className="px-3 py-2 border border-slate-600 text-slate-400 hover:text-white hover:bg-slate-700/50 rounded-md text-xs font-bold uppercase tracking-wider transition-colors disabled:opacity-50"
                >
                  Link Manual ID
                </button>
             )}
          </div>
          
          <div className="flex flex-wrap gap-2">
             {record.status !== 'unmatched' && (
               <button
                  disabled={isUpdating}
                  onClick={() => handleUpdate('false_positive')}
                  className="px-4 py-2 border border-amber-500/50 text-amber-500 hover:bg-amber-500/10 rounded-md text-sm font-bold uppercase tracking-wider transition-colors disabled:opacity-50"
               >
                  Mark False Positive
               </button>
             )}
             
             <button
                disabled={isUpdating}
                onClick={() => handleUpdate('resolved')}
                className="px-4 py-2 border border-emerald-500/50 text-emerald-400 hover:bg-emerald-500/10 rounded-md text-sm font-bold uppercase tracking-wider transition-colors disabled:opacity-50 flex items-center gap-2"
             >
                <CheckCircle className="w-4 h-4" /> Resolve Detection
             </button>
             
             <button
                disabled={isUpdating}
                onClick={() => handleUpdate(record.status)}
                className="px-4 py-2 bg-cyan-600 hover:bg-cyan-500 text-white rounded-md text-sm font-bold uppercase tracking-wider transition-colors disabled:opacity-50 shadow-lg shadow-cyan-500/20"
             >
                Update Log
             </button>
          </div>
        </div>
      </div>
    </div>
  );
}
