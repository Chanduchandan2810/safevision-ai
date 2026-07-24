'use client';

// ============================================================
// SafeVision AI — Resolve Alert Modal
// ============================================================

import React, { useState } from 'react';
import Modal, { FormField, FormTextarea, FormSelect } from '@/components/shared/Modal';
import { useToast } from '@/components/shared/Toast';
import { api } from '@/services/dbOperations';
import { Alert, AlertStatus } from '@/types/database.types';
import { Loader2, CheckCircle, XCircle, Search, AlertTriangle } from 'lucide-react';
import { cn } from '@/lib/utils';

interface ResolveAlertModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess?: () => void;
  alert: Alert | null;
}

const resolutions: { value: AlertStatus; label: string; icon: React.ReactNode; color: string; desc: string }[] = [
  { value: 'solved', label: 'Mark as Found', icon: <CheckCircle className="w-5 h-5" />, color: 'border-green-500/30 text-green-400 hover:bg-green-500/10', desc: 'The person has been positively identified and located.' },
  { value: 'investigating', label: 'Under Investigation', icon: <Search className="w-5 h-5" />, color: 'border-amber-500/30 text-amber-400 hover:bg-amber-500/10', desc: 'Officers have been dispatched. Awaiting field confirmation.' },
  { value: 'false_alarm', label: 'False Alarm', icon: <XCircle className="w-5 h-5" />, color: 'border-red-500/30 text-red-400 hover:bg-red-500/10', desc: 'AI match was incorrect. No valid identification.' },
];

export default function ResolveAlertModal({ isOpen, onClose, onSuccess, alert }: ResolveAlertModalProps) {
  const { addToast } = useToast();
  const [selectedResolution, setSelectedResolution] = useState<AlertStatus | ''>('');
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);

  async function handleSubmit() {
    if (!selectedResolution || !alert) return;

    setSaving(true);
    try {
      await api.alerts.update(alert.id, { status: selectedResolution });
      addToast(`Alert resolved as "${selectedResolution.replace('_', ' ')}"`, 'success');
      onSuccess?.();
      onClose();
      setSelectedResolution('');
      setNotes('');
    } catch {
      addToast('Failed to resolve alert', 'error');
    } finally {
      setSaving(false);
    }
  }

  if (!alert) return null;

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Resolve Alert" subtitle={`${alert.person_name} — ${alert.confidence}% confidence`} maxWidth="lg">
      <div className="space-y-5">
        {/* Alert Summary */}
        <div className="bg-black/20 rounded-xl p-4 border border-white/5 flex items-center gap-4">
          <img src={alert.image_url} alt="" className="w-16 h-16 rounded-lg object-cover border border-white/10" />
          <div className="flex-1 min-w-0">
            <div className="text-sm font-bold text-white">{alert.person_name}</div>
            <div className="text-xs text-slate-400">{alert.location}</div>
            <div className="text-xs font-mono text-cyan-400 mt-1">{alert.confidence}% AI confidence</div>
          </div>
          <AlertTriangle className={cn("w-6 h-6 shrink-0", alert.confidence >= 90 ? "text-red-500" : "text-amber-500")} />
        </div>

        {/* Resolution Options */}
        <div>
          <div className="text-xs font-semibold uppercase tracking-wider text-slate-400 mb-3">Select Resolution</div>
          <div className="space-y-3">
            {resolutions.map(res => (
              <button
                key={res.value}
                type="button"
                onClick={() => setSelectedResolution(res.value)}
                className={cn(
                  "w-full flex items-start gap-4 p-4 rounded-xl border transition-all text-left",
                  selectedResolution === res.value
                    ? "bg-cyan-500/10 border-cyan-500/40 shadow-[0_0_12px_rgba(34,211,238,0.1)]"
                    : `bg-black/20 ${res.color} border-white/5`
                )}
              >
                <div className={cn("mt-0.5", selectedResolution === res.value ? "text-cyan-400" : "")}>{res.icon}</div>
                <div>
                  <div className={cn("text-sm font-bold", selectedResolution === res.value ? "text-cyan-400" : "text-white")}>{res.label}</div>
                  <div className="text-xs text-slate-400 mt-0.5">{res.desc}</div>
                </div>
              </button>
            ))}
          </div>
        </div>

        {/* Investigation Notes */}
        <FormField label="Notes (optional)">
          <FormTextarea value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Add investigation notes..." />
        </FormField>

        {/* Actions */}
        <div className="flex items-center justify-end gap-3 pt-4 border-t border-white/10">
          <button type="button" onClick={onClose} className="px-5 py-2.5 rounded-xl text-sm font-medium text-slate-400 hover:text-white transition-colors">
            Cancel
          </button>
          <button
            onClick={handleSubmit}
            disabled={saving || !selectedResolution}
            className="px-6 py-2.5 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-white text-sm font-semibold flex items-center gap-2 transition-colors shadow-lg shadow-cyan-500/20 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <CheckCircle className="w-4 h-4" />}
            {saving ? 'Processing...' : 'Confirm Resolution'}
          </button>
        </div>
      </div>
    </Modal>
  );
}
