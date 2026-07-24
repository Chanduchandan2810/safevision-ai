import React from 'react';
import { ShieldAlert, UserPlus, FileText, CheckCircle, X, MapPin, Target, MonitorPlay, AlertTriangle, User } from 'lucide-react';
import type { Alert, AlertStatus } from '@/types/database.types';
import { cn, formatTimestamp, formatConfidence } from '@/lib/utils';

interface AlertDetailModalProps {
  isOpen: boolean;
  alert: Alert | null;
  onClose: () => void;
  onUpdate: (id: string, updates: Partial<Alert>) => Promise<void>;
}

export default function AlertDetailModal({ isOpen, alert, onClose, onUpdate }: AlertDetailModalProps) {
  const [status, setStatus] = React.useState<AlertStatus>('new');
  const [officerAssigned, setOfficerAssigned] = React.useState('');
  const [notes, setNotes] = React.useState('');
  const [isUpdating, setIsUpdating] = React.useState(false);

  React.useEffect(() => {
    if (alert) {
      setStatus(alert.status);
      setOfficerAssigned(alert.officer_assigned || '');
      setNotes(alert.notes || '');
    }
  }, [alert]);

  if (!isOpen || !alert) return null;

  const handleSave = async () => {
    setIsUpdating(true);
    await onUpdate(alert.id, {
      status,
      officer_assigned: officerAssigned,
      notes
    });
    setIsUpdating(false);
    onClose();
  };

  const statusOptions: AlertStatus[] = ['new', 'under_review', 'confirmed', 'false_positive', 'resolved', 'active', 'investigating', 'solved', 'false_alarm'];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
      <div className="bg-[#0f1524] border border-red-500/30 rounded-2xl w-full max-w-3xl overflow-hidden shadow-2xl flex flex-col max-h-[90vh]">
        
        {/* Header */}
        <div className="flex justify-between items-center p-4 border-b border-red-500/20 bg-red-500/10 shrink-0">
          <h2 className="text-xl font-bold text-white flex items-center gap-3">
            <ShieldAlert className="w-5 h-5 text-red-500" />
            Alert Escalation Control
          </h2>
          <button onClick={onClose} className="p-1 hover:bg-white/10 rounded-md transition-colors text-slate-400 hover:text-white">
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content */}
        <div className="p-6 overflow-y-auto space-y-6 flex-1">
          <div className="flex flex-col md:flex-row gap-6">
            {/* Image Preview */}
            <div className="w-full md:w-5/12 rounded-lg bg-black/50 border border-slate-800 overflow-hidden relative shrink-0 aspect-[4/3]">
               {alert.image_url ? (
                 <img src={alert.image_url} alt="Alert Frame" className="w-full h-full object-cover" />
               ) : (
                 <div className="w-full h-full flex flex-col items-center justify-center text-slate-600">
                   <User className="w-10 h-10 mb-2 text-slate-700" />
                   <span className="text-xs font-mono uppercase tracking-widest text-slate-500">NO FRAME AVAILABLE</span>
                 </div>
               )}
            </div>

            {/* Target Data */}
            <div className="flex-1 space-y-4">
              <div>
                <h3 className="text-sm font-mono text-slate-500 uppercase tracking-widest mb-1">Target Profile</h3>
                <p className="text-2xl font-bold text-white">{alert.person_name}</p>
                <div className="flex items-center gap-2 mt-2">
                   <span className={cn('text-xs font-bold px-2 py-0.5 rounded uppercase tracking-widest border', 
                      (alert.confidence / 100) >= 0.85 ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/30' : 
                      (alert.confidence / 100) >= 0.7 ? 'bg-amber-500/10 text-amber-400 border-amber-500/30' : 
                      'bg-red-500/10 text-red-400 border-red-500/30')}>
                      {formatConfidence(alert.confidence / 100)} Confidence
                   </span>
                   <span className="text-[10px] font-mono bg-slate-800 text-slate-400 px-2 py-0.5 rounded truncate max-w-[150px]">
                      ID: {alert.person_id}
                   </span>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="bg-[#1a2340]/40 p-2.5 rounded-lg border border-white/5">
                  <p className="text-[10px] font-mono uppercase text-slate-500 tracking-wider mb-0.5">Location</p>
                  <p className="text-sm text-white font-medium flex items-center gap-1.5 truncate"><MapPin className="w-3.5 h-3.5 text-cyan-400" />{alert.location}</p>
                </div>
                <div className="bg-[#1a2340]/40 p-2.5 rounded-lg border border-white/5">
                  <p className="text-[10px] font-mono uppercase text-slate-500 tracking-wider mb-0.5">Camera Node</p>
                  <p className="text-sm text-white font-medium flex items-center gap-1.5 truncate"><MonitorPlay className="w-3.5 h-3.5 text-cyan-400" />{alert.camera_id}</p>
                </div>
                <div className="bg-[#1a2340]/40 p-2.5 rounded-lg border border-white/5 col-span-2 flex justify-between items-center">
                  <div>
                    <p className="text-[10px] font-mono uppercase text-slate-500 tracking-wider mb-0.5">Trigger Timeline</p>
                    <p className="text-sm text-white">{formatTimestamp(alert.created_at)}</p>
                  </div>
                  {alert.detection_record_id && (
                     <div className="text-right">
                       <p className="text-[10px] font-mono uppercase text-cyan-500 tracking-wider mb-0.5">Base Detection ID</p>
                       <p className="text-xs text-slate-400 font-mono">{alert.detection_record_id.slice(0, 16)}...</p>
                     </div>
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* Edit Controls */}
          <div className="space-y-4 border-t border-slate-700/50 pt-4">
            <h3 className="text-sm font-mono text-slate-500 uppercase tracking-widest flex items-center gap-2">
              <Target className="w-4 h-4" /> Escalation Workflow
            </h3>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="text-[11px] font-bold uppercase tracking-widest text-slate-400 mb-1.5 block">Update Status</label>
                <select value={status} onChange={(e) => setStatus(e.target.value as AlertStatus)} className="w-full bg-[#0a0f18] border border-slate-700/50 rounded-lg px-3 py-2.5 text-sm text-white outline-none focus:border-cyan-500/50 uppercase">
                  {statusOptions.map(opt => (
                    <option key={opt} value={opt}>{opt.replace('_', ' ')}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="text-[11px] font-bold uppercase tracking-widest text-slate-400 mb-1.5 block flex items-center gap-2">Assign Officer</label>
                <div className="relative">
                  <UserPlus className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
                  <input type="text" value={officerAssigned} onChange={(e) => setOfficerAssigned(e.target.value)} placeholder="E.g. Officer JD, Badge #912" className="w-full bg-[#0a0f18] border border-slate-700/50 rounded-lg pl-10 pr-3 py-2.5 text-sm text-white outline-none focus:border-cyan-500/50 placeholder-slate-600" />
                </div>
              </div>
            </div>

            <div>
              <label className="text-[11px] font-bold uppercase tracking-widest text-slate-400 mb-1.5 block flex items-center gap-2"><FileText className="w-3.5 h-3.5" /> Investigation Notes</label>
              <textarea
                className="w-full bg-[#0a0f18] border border-slate-700/50 rounded-lg p-3 text-sm text-white outline-none focus:border-cyan-500/50 resize-none h-24 font-mono placeholder-slate-600"
                placeholder="Details regarding deployment, response, or intelligence gathered..."
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
              />
            </div>
          </div>
        </div>

        {/* Footer Actions */}
        <div className="p-4 border-t border-red-500/20 bg-red-500/5 flex gap-3 justify-end shrink-0">
           <button
              disabled={isUpdating}
              onClick={handleSave}
              className="px-6 py-2 bg-red-600 hover:bg-red-500 text-white rounded-md text-sm font-bold uppercase tracking-wider transition-colors disabled:opacity-50 shadow-lg shadow-red-500/20 flex items-center gap-2"
           >
              <CheckCircle className="w-4 h-4" /> Save Target Dossier
           </button>
        </div>
      </div>
    </div>
  );
}
