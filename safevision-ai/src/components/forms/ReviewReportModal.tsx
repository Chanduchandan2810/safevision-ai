'use client';

// ============================================================
// SafeVision AI — Review Public Report Modal (Enhanced)
// ============================================================

import React, { useState } from 'react';
import Modal, { FormField, FormTextarea } from '@/components/shared/Modal';
import { useToast } from '@/components/shared/Toast';
import { api } from '@/services/dbOperations';
import { logActivity } from '@/services/activityLogger';
import { notifyReportReviewed } from '@/services/notificationService';
import { deletePublicReportImage } from '@/services/storage/uploadPublicReportImage';
import { useAuth } from '@/context/AuthContext';
import type { PublicReport, MissingPerson } from '@/types/database.types';
import { Loader2, CheckCircle, XCircle, Image as ImageIcon, Target, MapPin, Eye, Link2, AlertTriangle, UserX, Trash2 } from 'lucide-react';
import { formatDate, formatTime, cn, getReportImages } from '@/lib/utils';

interface ReviewReportModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess?: () => void;
  report: PublicReport | null;
  persons?: MissingPerson[];
}

export default function ReviewReportModal({ isOpen, onClose, onSuccess, report, persons = [] }: ReviewReportModalProps) {
  const { addToast } = useToast();
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);
  
  const { user } = useAuth();

  if (!report) return null;

  const isHighConf = report.ai_confidence >= 80;
  const isReview = report.match_status === 'review_needed';
  
  const matchedPerson = report.detected_person_id ? persons.find(p => p.id === report.detected_person_id) : null;

  async function handleVerify() {
    if (!report) return;
    setSaving(true);
    try {
      if (isReview) {
        const res = await api.reviewReports.confirm(report.id, notes);
        if (res.error) throw res.error;
        addToast('Review confirmed — alert dispatched to station', 'success');
      } else {
        const res = await api.reports.update(report.id, { status: 'reviewed', review_notes: notes });
        if (res.error) throw res.error;
        addToast('Report verified — alert dispatched to station', 'success');
      }

      await logActivity({
        action: 'report_reviewed',
        userId: user?.uid,
        targetType: 'public_report',
        targetId: report.id,
        details: `Reviewed and verified public report matching ${matchedPerson?.full_name || 'unknown target'}`,
      });
      await notifyReportReviewed(report.id);

      onSuccess?.();
      onClose();
      setNotes('');
    } catch (err: any) {
      addToast(err.message || 'Failed to verify report', 'error');
    } finally {
      setSaving(false);
    }
  }

  async function handleReject() {
    if (!report) return;
    setSaving(true);
    try {
      if (isReview) {
        const res = await api.reviewReports.reject(report.id, notes);
        if (res.error) throw res.error;
      } else {
        const res = await api.reports.update(report.id, { status: 'rejected', review_notes: notes });
        if (res.error) throw res.error;
      }
      
      await logActivity({
        action: 'report_rejected',
        userId: user?.uid,
        targetType: 'public_report',
        targetId: report.id,
        details: 'Report rejected as false positive',
      });
      
      addToast('Report rejected as false positive', 'warning');
      onSuccess?.();
      onClose();
      setNotes('');
    } catch (err: any) {
      addToast(err.message || 'Failed to reject report', 'error');
    } finally {
      setSaving(false);
    }
  }

  async function handleRestore() {
    if (!report) return;
    setSaving(true);
    try {
      if (isReview) {
        const res = await api.reviewReports.restore(report.id);
        if (res.error) throw res.error;
      } else {
        const res = await api.reports.update(report.id, { status: 'pending' });
        if (res.error) throw res.error;
      }
      
      addToast('Report restored successfully', 'success');
      onSuccess?.();
      onClose();
      setNotes('');
    } catch (err: any) {
      addToast(err.message || 'Failed to restore report', 'error');
    } finally {
      setSaving(false);
    }
  }



  async function handleDelete() {
    if (!report) return;
    if (!window.confirm('Are you sure you want to permanently delete this report?')) return;
    setSaving(true);
    try {
      if (isReview) {
        addToast('Review reports cannot be deleted directly here.', 'error');
        setSaving(false);
        return;
      }
      
      // Delegate entire deletion process to FastAPI via api.reports.delete
      // This includes cascaded deletion of images from storage and related alerts.
      const res = await api.reports.delete(report.id);
      
      if (res.error) {
        throw res.error;
      }
      
      await logActivity({
        action: 'report_deleted',
        userId: user?.uid,
        targetType: 'public_report',
        targetId: report.id,
        details: 'Report permanently deleted along with related images and alerts',
      });
      
      addToast('Report deleted successfully', 'success');
      onSuccess?.();
      onClose();
    } catch {
      addToast('Failed to delete report', 'error');
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Review Public Sighting Report" subtitle={`Report ${report.id}`} maxWidth="xl">
      <div className="space-y-5">
        {/* Evidence Preview */}
        <div>
          <div className="text-xs font-semibold uppercase tracking-wider text-slate-400 mb-3 flex items-center gap-1.5">
            <ImageIcon className="w-3.5 h-3.5" /> Submitted Evidence
          </div>
          <div className="flex gap-3 overflow-x-auto pb-2">
            {report.uploaded_images ? getReportImages(report.uploaded_images).map((img, idx) => (
              <div key={idx} className="w-28 h-28 shrink-0 rounded-xl bg-slate-900 overflow-hidden border border-white/10">
                <img src={img} alt={`Evidence ${idx + 1}`} className="w-full h-full object-cover" />
              </div>
            )) : (
              <div className="text-slate-500 text-sm py-4">No images uploaded</div>
            )}
          </div>
        </div>

        {/* AI Classification Badge */}
        <div className={cn(
          'rounded-xl p-4 border flex items-start gap-4',
          report.match_status === 'matched' ? 'bg-emerald-500/5 border-emerald-500/20' :
          report.match_status === 'review_needed' ? 'bg-amber-500/5 border-amber-500/20' :
          'bg-blue-500/5 border-blue-500/20'
        )}>
          <div className={cn('p-2 rounded-lg',
            report.match_status === 'matched' ? 'bg-emerald-500/10' :
            report.match_status === 'review_needed' ? 'bg-amber-500/10' : 'bg-blue-500/10'
          )}>
            {report.match_status === 'matched' && <CheckCircle className="w-5 h-5 text-emerald-400" />}
            {report.match_status === 'review_needed' && <Eye className="w-5 h-5 text-amber-400" />}
          </div>
          <div>
            <p className="text-sm font-bold text-white">
              {report.match_status === 'matched' && 'AI Auto-Matched (≥80% confidence)'}
              {report.match_status === 'review_needed' && 'Manual Review Required (50-79% confidence)'}
            </p>
            <p className="text-xs text-slate-400 mt-1">
              {report.match_status === 'matched' && 'The AI engine found a high-confidence match. An alert was automatically created.'}
              {report.match_status === 'review_needed' && 'The AI found a possible match but confidence is below auto-threshold. Please review and decide.'}
            </p>
          </div>
        </div>

        {/* Quick Stats */}
        <div className="grid grid-cols-3 gap-4">
          <div className="bg-black/20 p-3 rounded-xl border border-white/5 text-center">
            <Target className="w-5 h-5 mx-auto mb-1 text-cyan-400" />
            <div className={cn("text-lg font-bold", isHighConf ? "text-green-400" : report.ai_confidence >= 50 ? "text-amber-400" : "text-red-400")}>{report.ai_confidence}%</div>
            <div className="text-[10px] text-slate-500 uppercase tracking-wider">AI Confidence</div>
          </div>
          <div className="bg-black/20 p-3 rounded-xl border border-white/5 text-center">
            <MapPin className="w-5 h-5 mx-auto mb-1 text-blue-400" />
            <div className="text-xs text-white font-medium truncate">{report.report_location}</div>
            <div className="text-[10px] text-slate-500 uppercase tracking-wider">Location</div>
          </div>
          <div className="bg-black/20 p-3 rounded-xl border border-white/5 text-center">
            <div className="text-xs text-white font-medium">{formatDate(report.report_time)}</div>
            <div className="text-xs text-slate-400">{formatTime(report.report_time)}</div>
            <div className="text-[10px] text-slate-500 uppercase tracking-wider">Reported</div>
          </div>
        </div>

        {/* Matched Person */}
        {matchedPerson && (
          <div className="bg-emerald-500/5 border border-emerald-500/20 rounded-xl p-4 flex items-center gap-4">
            <img src={matchedPerson.images?.[0]} alt="" className="w-14 h-14 rounded-full object-cover border-2 border-emerald-500/30" />
            <div>
              <p className="text-xs text-emerald-400 font-semibold uppercase">AI Matched Person</p>
              <p className="text-white font-bold">{matchedPerson.full_name}</p>
              <p className="text-xs text-slate-400">{matchedPerson.age}y • {matchedPerson.gender} • Last seen: {matchedPerson.last_seen_location}</p>
            </div>
          </div>
        )}

        {/* Reporter Notes */}
        {report.notes && (
          <div className="bg-black/20 rounded-xl p-4 border border-white/5">
            <div className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-2">Reporter&apos;s Notes</div>
            <p className="text-sm text-slate-300 leading-relaxed">{report.notes}</p>
          </div>
        )}

        {/* Officer Notes */}
        <FormField label="Review Notes (optional)">
          <FormTextarea value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Add your assessment notes..." />
        </FormField>

        {/* Actions */}
        <div className="flex items-center justify-between pt-4 border-t border-white/10">
          <div>
            {!isReview && (
              <button onClick={handleDelete} disabled={saving} className="px-5 py-2.5 rounded-xl border border-red-500/30 text-red-400 hover:bg-red-500/10 text-sm font-semibold flex items-center gap-2 transition-colors disabled:opacity-50">
                {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Trash2 className="w-4 h-4" />}
                Delete
              </button>
            )}
          </div>
          <div className="flex items-center gap-3">
            <button type="button" onClick={onClose} className="px-5 py-2.5 rounded-xl text-sm font-medium text-slate-400 hover:text-white transition-colors">
              Cancel
            </button>

            {report.status === 'rejected' && (
              <button onClick={handleRestore} disabled={saving} className="px-6 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-sm font-semibold flex items-center gap-2 transition-colors shadow-lg shadow-blue-500/20 disabled:opacity-50">
                {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <CheckCircle className="w-4 h-4" />}
                Restore Report
              </button>
            )}

            {report.status !== 'reviewed' && report.status !== 'rejected' && report.status !== 'resolved' && (
              <>
                <button onClick={handleReject} disabled={saving} className="px-6 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-white text-sm font-semibold flex items-center gap-2 transition-colors disabled:opacity-50">
                  {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <XCircle className="w-4 h-4" />}
                  Reject
                </button>
                <button onClick={handleVerify} disabled={saving} className="px-6 py-2.5 rounded-xl bg-green-600 hover:bg-green-500 text-white text-sm font-semibold flex items-center gap-2 transition-colors shadow-lg shadow-green-500/20 disabled:opacity-50">
                  {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <CheckCircle className="w-4 h-4" />}
                  {isReview ? 'Confirm Match & Alert' : 'Verify Report'}
                </button>
              </>
            )}
          </div>
        </div>
      </div>
    </Modal>
  );
}
