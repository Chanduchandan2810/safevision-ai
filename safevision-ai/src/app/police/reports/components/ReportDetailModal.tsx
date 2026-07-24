'use client';

import React, { useState, useEffect } from 'react';
import Modal from '@/components/shared/Modal';
import { PublicReport, MissingPerson, ReportStatus } from '@/types/database.types';
import { api } from '@/services/dbOperations';
import { logActivity } from '@/services/activityLogger';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/components/shared/Toast';
import {
  MapPin, Calendar, User, Phone, Mail, FileText, CheckCircle, XCircle,
  Brain, Target, ShieldAlert, Trash2, Link2, AlertTriangle, Shield,
  Loader2, CheckCheck, Ban
} from 'lucide-react';
import { getReportImages } from '@/lib/utils';

interface ReportDetailModalProps {
  isOpen: boolean;
  onClose: () => void;
  report: PublicReport | null;
  onStatusChange: (id: string, status: ReportStatus, extra?: Partial<PublicReport>) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
  onRefresh: () => void;
}

export default function ReportDetailModal({
  isOpen, onClose, report, onStatusChange, onDelete, onRefresh
}: ReportDetailModalProps) {
  const { user } = useAuth();
  const { addToast } = useToast();
  const [submitting, setSubmitting] = useState(false);
  const [reviewNotes, setReviewNotes] = useState('');
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [showLinkModal, setShowLinkModal] = useState(false);
  const [persons, setPersons] = useState<MissingPerson[]>([]);
  const [linkPersonId, setLinkPersonId] = useState('');
  const [personSearch, setPersonSearch] = useState('');

  useEffect(() => {
    if (report) {
      setReviewNotes(report.review_notes || '');
      setShowDeleteConfirm(false);
      setShowLinkModal(false);
      setLinkPersonId('');
    }
  }, [report]);

  useEffect(() => {
    if (showLinkModal) {
      api.missingPersons.get().then(res => setPersons(res.data || []));
    }
  }, [showLinkModal]);

  if (!report) return null;

  const handleAction = async (status: ReportStatus, extra?: Partial<PublicReport>) => {
    setSubmitting(true);
    try {
      const updates: Partial<PublicReport> = {
        ...extra,
        review_notes: reviewNotes || report.review_notes || '',
      };
      await onStatusChange(report.id, status, updates);
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async () => {
    setSubmitting(true);
    try {
      await onDelete(report.id);
    } finally {
      setSubmitting(false);
    }
  };

  const handleLinkPerson = async () => {
    if (!linkPersonId) return;
    setSubmitting(true);
    try {
      await onStatusChange(report.id, 'matched', {
        linked_person_id: linkPersonId,
        detected_person_id: linkPersonId,
        match_status: 'matched',
      });
      setShowLinkModal(false);
      addToast('Report linked to missing person.', 'success');
    } finally {
      setSubmitting(false);
    }
  };

  const handleSaveNotes = async () => {
    setSubmitting(true);
    try {
      await api.reports.update(report.id, { review_notes: reviewNotes } as any);
      await logActivity({
        action: 'report_notes_updated',
        userId: user?.uid || 'system',
        targetType: 'public_report',
        targetId: report.id,
        details: `Review notes updated`,
      });
      addToast('Review notes saved.', 'success');
      onRefresh();
    } catch {
      addToast('Failed to save notes.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'matched': return 'text-green-400 bg-green-500/10 border-green-500/30';
      case 'pending': return 'text-yellow-400 bg-yellow-500/10 border-yellow-500/30';
      case 'rejected': return 'text-red-400 bg-red-500/10 border-red-500/30';
      case 'false_report': return 'text-orange-400 bg-orange-500/10 border-orange-500/30';
      case 'resolved': return 'text-emerald-400 bg-emerald-500/10 border-emerald-500/30';
      case 'reviewed': return 'text-blue-400 bg-blue-500/10 border-blue-500/30';
      default: return 'text-slate-400 bg-white/5 border-white/10';
    }
  };

  const statusLabel = (s: string) => s === 'false_report' ? 'False Report' : s;

  const filteredPersons = persons.filter(p =>
    !personSearch ||
    p.full_name.toLowerCase().includes(personSearch.toLowerCase()) ||
    p.id.toLowerCase().includes(personSearch.toLowerCase())
  );

  // Delete confirmation sub-modal
  if (showDeleteConfirm) {
    return (
      <Modal isOpen={isOpen} onClose={() => setShowDeleteConfirm(false)} title="Confirm Delete" subtitle="This action cannot be undone." maxWidth="sm">
        <div className="space-y-4">
          <div className="bg-red-500/10 border border-red-500/30 rounded-xl p-4 flex gap-3">
            <AlertTriangle className="w-6 h-6 text-red-400 shrink-0" />
            <div>
              <p className="text-sm text-red-200 font-bold mb-1">Permanently delete this report?</p>
              <p className="text-xs text-red-300/70">This will remove the report from all dashboards, notifications, and logs across all police stations.</p>
            </div>
          </div>
          <div className="flex gap-3 justify-end">
            <button onClick={() => setShowDeleteConfirm(false)} disabled={submitting}
              className="px-4 py-2 rounded-xl border border-white/10 text-slate-400 hover:text-white hover:bg-white/5 text-sm font-medium transition-colors disabled:opacity-50">
              Cancel
            </button>
            <button onClick={handleDelete} disabled={submitting}
              className="px-4 py-2 rounded-xl bg-red-600 hover:bg-red-500 text-white text-sm font-bold transition-colors flex items-center gap-2 disabled:opacity-50">
              {submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Trash2 className="w-4 h-4" />}
              Delete Permanently
            </button>
          </div>
        </div>
      </Modal>
    );
  }

  // Link to person sub-modal
  if (showLinkModal) {
    return (
      <Modal isOpen={isOpen} onClose={() => setShowLinkModal(false)} title="Link to Missing Person" subtitle="Select a registered missing person to link this report to." maxWidth="lg">
        <div className="space-y-4">
          <input
            type="text"
            placeholder="Search by name or ID..."
            value={personSearch}
            onChange={e => setPersonSearch(e.target.value)}
            className="w-full bg-[#0a0f1c] border border-white/10 rounded-xl px-4 py-2.5 text-white text-sm focus:border-cyan-500/50 outline-none"
          />
          <div className="max-h-60 overflow-y-auto space-y-2 scrollbar-thin scrollbar-thumb-white/10">
            {filteredPersons.length === 0 ? (
              <p className="text-sm text-slate-500 text-center py-4">No matching persons found.</p>
            ) : filteredPersons.map(p => (
              <button key={p.id} onClick={() => setLinkPersonId(p.id)}
                className={`w-full flex items-center gap-3 p-3 rounded-xl border transition-all text-left ${
                  linkPersonId === p.id
                    ? 'border-cyan-500/50 bg-cyan-500/10'
                    : 'border-white/5 bg-white/[0.02] hover:border-white/10 hover:bg-white/5'
                }`}>
                <div className="w-10 h-10 rounded-lg overflow-hidden bg-slate-800 border border-white/10 shrink-0">
                  {p.images?.[0] ? (
                    <img src={p.images[0]} alt="" className="w-full h-full object-cover" />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center">
                      <User className="w-4 h-4 text-slate-600" />
                    </div>
                  )}
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-bold text-white truncate">{p.full_name}</p>
                  <p className="text-xs text-slate-400">{p.age}y • {p.gender} • {p.status}</p>
                </div>
                {linkPersonId === p.id && <CheckCircle className="w-5 h-5 text-cyan-400 shrink-0" />}
              </button>
            ))}
          </div>
          <div className="flex gap-3 justify-end pt-2 border-t border-white/10">
            <button onClick={() => setShowLinkModal(false)} className="px-4 py-2 rounded-xl border border-white/10 text-slate-400 hover:text-white text-sm font-medium transition-colors">
              Cancel
            </button>
            <button onClick={handleLinkPerson} disabled={!linkPersonId || submitting}
              className="px-4 py-2 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-white text-sm font-bold flex items-center gap-2 disabled:opacity-50 transition-colors">
              {submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Link2 className="w-4 h-4" />}
              Link Person
            </button>
          </div>
        </div>
      </Modal>
    );
  }

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Public Sighting Report Details"
      subtitle={`Report ID: ${report.id.slice(0, 12)}…`}
      maxWidth="2xl"
    >
      <div className="space-y-6">

        {/* Status & AI Header */}
        <div className="flex flex-col sm:flex-row gap-4 justify-between items-start sm:items-center bg-black/20 p-4 rounded-xl border border-white/5">
          <div className="flex flex-col gap-1.5">
            <span className="text-xs text-slate-500 font-semibold uppercase tracking-wider">Report Status</span>
            <div className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold border ${getStatusColor(report.status)} capitalize`}>
              {statusLabel(report.status)}
            </div>
          </div>

          <div className="flex flex-col gap-1.5 sm:items-end">
            <span className="text-xs text-slate-500 font-semibold uppercase tracking-wider">AI Confidence</span>
            <div className="flex items-center gap-2">
              <Brain className={`w-5 h-5 ${report.ai_confidence > 80 ? 'text-green-400' : report.ai_confidence > 40 ? 'text-yellow-400' : 'text-red-400'}`} />
              <span className={`text-lg font-bold ${report.ai_confidence > 80 ? 'text-green-400' : report.ai_confidence > 40 ? 'text-yellow-400' : 'text-red-400'}`}>
                {report.ai_confidence}%
              </span>
            </div>
          </div>
        </div>

        {/* AI Match Context */}
        {report.status === 'matched' && report.detected_person_id && (
          <div className="bg-green-500/10 border border-green-500/30 rounded-xl p-4 flex gap-3 shadow-[0_0_15px_rgba(34,197,94,0.1)]">
            <Target className="w-6 h-6 text-green-400 flex-shrink-0" />
            <div>
              <h3 className="text-green-400 font-bold mb-1">Strong Target Match Detected</h3>
              <p className="text-sm text-green-200/80">
                SafeVision AI has positively matched this report to a registered Missing Person profile
                (ID: <span className="font-mono text-xs bg-green-500/20 px-1 rounded">{report.detected_person_id.slice(0, 12)}</span>).
                An active alert has been generated.
              </p>
            </div>
          </div>
        )}

        {/* Images */}
        <div>
          <h3 className="text-xs text-slate-500 font-semibold uppercase tracking-wider mb-3">Submitted Evidence</h3>
          {report.uploaded_images ? (
            <div className="flex gap-3 overflow-x-auto pb-2 scrollbar-thin scrollbar-thumb-white/10 scrollbar-track-transparent">
              {getReportImages(report.uploaded_images).map((img, i) => (
                <div key={i} className="w-32 h-40 flex-shrink-0 rounded-xl overflow-hidden border border-white/10 bg-[#0c1222] shadow-lg">
                  <img src={img} alt="Evidence" className="w-full h-full object-cover" />
                </div>
              ))}
            </div>
          ) : (
            <div className="p-4 border border-dashed border-white/10 rounded-xl text-center text-slate-500 text-sm">
              No images provided
            </div>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* Reporter Details */}
          <div className="space-y-4">
            <h3 className="text-xs text-slate-500 font-semibold uppercase tracking-wider border-b border-white/10 pb-2">Reporter Information</h3>
            <div className="space-y-3">
              <div className="flex gap-3 items-center">
                <div className="w-8 h-8 rounded-lg bg-cyan-500/10 flex items-center justify-center text-cyan-400 border border-cyan-500/20">
                  <User className="w-4 h-4" />
                </div>
                <div>
                  <div className="text-xs text-slate-500">Name</div>
                  <div className="text-sm font-medium text-white">{report.reporter_name || 'Anonymous'}</div>
                </div>
              </div>
              <div className="flex gap-3 items-center">
                <div className="w-8 h-8 rounded-lg bg-blue-500/10 flex items-center justify-center text-blue-400 border border-blue-500/20">
                  <Phone className="w-4 h-4" />
                </div>
                <div>
                  <div className="text-xs text-slate-500">Phone</div>
                  <div className="text-sm font-medium text-white">{report.reporter_phone || 'Not provided'}</div>
                </div>
              </div>
              <div className="flex gap-3 items-center">
                <div className="w-8 h-8 rounded-lg bg-indigo-500/10 flex items-center justify-center text-indigo-400 border border-indigo-500/20">
                  <Mail className="w-4 h-4" />
                </div>
                <div>
                  <div className="text-xs text-slate-500">Email</div>
                  <div className="text-sm font-medium text-white">{report.reporter_email || 'Not provided'}</div>
                </div>
              </div>
            </div>
          </div>

          {/* Sighting Details */}
          <div className="space-y-4">
            <h3 className="text-xs text-slate-500 font-semibold uppercase tracking-wider border-b border-white/10 pb-2">Sighting Details</h3>
            <div className="space-y-3">
              <div className="flex gap-3 items-start">
                <div className="w-8 h-8 rounded-lg bg-rose-500/10 flex items-center justify-center text-rose-400 border border-rose-500/20 flex-shrink-0">
                  <MapPin className="w-4 h-4" />
                </div>
                <div>
                  <div className="text-xs text-slate-500">Location</div>
                  <div className="text-sm font-medium text-white break-words">{report.report_location}</div>
                </div>
              </div>
              <div className="flex gap-3 items-start">
                <div className="w-8 h-8 rounded-lg bg-emerald-500/10 flex items-center justify-center text-emerald-400 border border-emerald-500/20 flex-shrink-0">
                  <Calendar className="w-4 h-4" />
                </div>
                <div>
                  <div className="text-xs text-slate-500">Time Seen</div>
                  <div className="text-sm font-medium text-white">
                    {new Date(report.report_time).toLocaleString()}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Reporter Notes */}
        <div>
          <div className="flex gap-2 items-center mb-2">
            <FileText className="w-4 h-4 text-slate-400" />
            <h3 className="text-xs text-slate-500 font-semibold uppercase tracking-wider">Reporter Notes</h3>
          </div>
          <div className="bg-[#111827] border border-white/10 p-4 rounded-xl text-sm text-slate-300 leading-relaxed whitespace-pre-wrap">
            {report.notes || <span className="text-slate-500 italic">No notes provided by reporter.</span>}
          </div>
        </div>

        {/* Review Notes (Officer) */}
        <div>
          <div className="flex gap-2 items-center mb-2">
            <Shield className="w-4 h-4 text-cyan-400" />
            <h3 className="text-xs text-cyan-400 font-semibold uppercase tracking-wider">Officer Review Notes</h3>
          </div>
          <textarea
            value={reviewNotes}
            onChange={e => setReviewNotes(e.target.value)}
            placeholder="Add your investigation notes here..."
            className="w-full bg-[#0a0f1c] border border-white/10 rounded-xl px-4 py-3 text-sm text-white placeholder:text-slate-500 focus:border-cyan-500/50 outline-none resize-none h-20 transition-colors"
          />
          {reviewNotes !== (report.review_notes || '') && (
            <button onClick={handleSaveNotes} disabled={submitting}
              className="mt-2 px-3 py-1.5 rounded-lg bg-cyan-500/10 text-cyan-400 border border-cyan-500/20 text-xs font-bold hover:bg-cyan-500/20 transition-colors disabled:opacity-50 flex items-center gap-1.5">
              {submitting ? <Loader2 className="w-3 h-3 animate-spin" /> : <CheckCheck className="w-3 h-3" />}
              Save Notes
            </button>
          )}
        </div>

        {/* Action Buttons */}
        <div className="pt-4 border-t border-white/10 space-y-3">
          {/* Primary row */}
          <div className="flex flex-wrap gap-2">
            {(report.status === 'pending' || report.status === 'matched') && (
              <button onClick={() => handleAction('reviewed')} disabled={submitting}
                className="px-4 py-2.5 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-white font-medium text-sm transition-colors shadow-lg shadow-cyan-500/20 flex items-center gap-2 disabled:opacity-50">
                <CheckCircle className="w-4 h-4" /> Mark Reviewed
              </button>
            )}
            {report.status !== 'resolved' && (
              <button onClick={() => handleAction('resolved')} disabled={submitting}
                className="px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-medium text-sm transition-colors flex items-center gap-2 disabled:opacity-50">
                <CheckCheck className="w-4 h-4" /> Mark Resolved
              </button>
            )}
            {!report.linked_person_id && !report.detected_person_id && (
              <button onClick={() => setShowLinkModal(true)} disabled={submitting}
                className="px-4 py-2.5 rounded-xl bg-purple-600 hover:bg-purple-500 text-white font-medium text-sm transition-colors flex items-center gap-2 disabled:opacity-50">
                <Link2 className="w-4 h-4" /> Link to Person
              </button>
            )}
          </div>
          {/* Destructive row */}
          <div className="flex flex-wrap gap-2">
            {report.status !== 'rejected' && (
              <button onClick={() => handleAction('rejected')} disabled={submitting}
                className="px-4 py-2.5 rounded-xl border border-white/10 text-slate-400 hover:text-red-400 hover:bg-red-500/10 hover:border-red-500/30 font-medium text-sm transition-colors flex items-center gap-2 disabled:opacity-50">
                <XCircle className="w-4 h-4" /> Reject
              </button>
            )}
            {report.status !== 'false_report' && (
              <button onClick={() => handleAction('false_report')} disabled={submitting}
                className="px-4 py-2.5 rounded-xl border border-white/10 text-slate-400 hover:text-orange-400 hover:bg-orange-500/10 hover:border-orange-500/30 font-medium text-sm transition-colors flex items-center gap-2 disabled:opacity-50">
                <Ban className="w-4 h-4" /> False Report
              </button>
            )}
            <button onClick={() => setShowDeleteConfirm(true)} disabled={submitting}
              className="px-4 py-2.5 rounded-xl border border-white/10 text-slate-400 hover:text-red-400 hover:bg-red-500/10 hover:border-red-500/30 font-medium text-sm transition-colors flex items-center gap-2 disabled:opacity-50 ml-auto">
              <Trash2 className="w-4 h-4" /> Delete
            </button>
          </div>
        </div>
      </div>
    </Modal>
  );
}
