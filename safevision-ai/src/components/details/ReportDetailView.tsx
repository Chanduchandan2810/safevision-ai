'use client';

// ============================================================
// SafeVision AI — Public Report Detail View Component
// ============================================================

import React, { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import { api } from '@/services/dbOperations';
import { PublicReport, MissingPerson, PoliceStation } from '@/types/database.types';
import StatusBadge from '@/components/shared/StatusBadge';
import { getReportImages } from '@/lib/utils';
import ReviewReportModal from '@/components/forms/ReviewReportModal';
import { 
  ArrowLeft, MapPin, FileText, Image, Target, Clock, 
  CheckCircle, XCircle, User, Shield, Loader2, Eye, AlertTriangle
} from 'lucide-react';
import { formatDate, formatTime, cn } from '@/lib/utils';

interface ReportDetailViewProps {
  id: string;
  viewContext: 'admin' | 'police';
}

export default function ReportDetailView({ id, viewContext }: ReportDetailViewProps) {
  const [report, setReport] = useState<PublicReport | null>(null);
  const [matchedPerson, setMatchedPerson] = useState<MissingPerson | null>(null);
  const [station, setStation] = useState<PoliceStation | null>(null);
  const [loading, setLoading] = useState(true);
  const [showReviewModal, setShowReviewModal] = useState(false);

  const fetchData = useCallback(async () => {
    setLoading(true);
    const res = await api.reports.getById(id);
    if (res.error || !res.data) {
      setReport(null);
      setLoading(false);
      return;
    }
    setReport(res.data);

    const promises: Promise<void>[] = [];
    if (res.data.detected_person_id) {
      promises.push(
        api.missingPersons.getById(res.data.detected_person_id).then(r => {
          if (r.data) setMatchedPerson(r.data);
        })
      );
    }
    if (res.data.nearest_station_id) {
      promises.push(
        api.stations.getById(res.data.nearest_station_id).then(r => {
          if (r.data) setStation(r.data);
        })
      );
    }
    await Promise.all(promises);
    setLoading(false);
  }, [id]);

  useEffect(() => { fetchData(); }, [fetchData]);

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center py-32 text-cyan-500">
        <Loader2 className="w-12 h-12 animate-spin mb-4" />
        <p className="text-slate-400 font-medium">Analyzing submitted evidence...</p>
      </div>
    );
  }

  if (!report) {
    return (
      <div className="text-center py-32">
        <h2 className="text-2xl font-bold text-white mb-2">Report Not Found</h2>
        <p className="text-slate-400">The report could not be located in the system.</p>
      </div>
    );
  }

  const backLink = viewContext === 'admin' ? '/admin/reports' : '/police/public-reports';
  const isHighConfidence = report.ai_confidence >= 85;

  return (
    <div className="animate-fade-in space-y-8">
      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <Link 
          href={backLink} 
          className="inline-flex items-center gap-2 text-sm text-slate-400 hover:text-cyan-400 transition-colors group"
        >
          <ArrowLeft className="w-4 h-4 transform group-hover:-translate-x-1 transition-transform" />
          Back to Reports
        </Link>
        <div className="flex items-center gap-2">
          <span className="text-xs text-slate-500 font-mono">{report.id}</span>
          <StatusBadge status={report.status} />
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        
        {/* Left Col: Evidence & Matching */}
        <div className="lg:col-span-2 space-y-6">
          {/* Uploaded Evidence */}
          <div className="bg-[#1a2340]/60 border border-white/10 rounded-3xl p-6 lg:p-8 shadow-2xl backdrop-blur-md">
            <h2 className="text-xl font-bold text-white mb-6 flex items-center gap-3">
              <Image className="w-5 h-5 text-purple-400" />
              Submitted Evidence
            </h2>
            
            <div className="grid grid-cols-2 md:grid-cols-3 gap-4 mb-8">
              {report.uploaded_images ? getReportImages(report.uploaded_images).map((img, idx) => (
                <div key={idx} className="aspect-square relative bg-slate-900 rounded-xl overflow-hidden border border-white/10 group cursor-pointer">
                  <img src={img} alt={`Evidence ${idx + 1}`} className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500" />
                  <div className="absolute bottom-2 left-2 bg-black/60 backdrop-blur-md px-2 py-0.5 rounded text-[10px] font-mono text-cyan-400 border border-white/10">
                    IMG-{String(idx + 1).padStart(2, '0')}
                  </div>
                </div>
              )) : (
                <div className="col-span-3 py-8 text-center text-slate-500">
                  <Image className="w-10 h-10 mx-auto mb-2 text-slate-600" />
                  No images were submitted with this report.
                </div>
              )}
            </div>

            {/* AI Match Analysis */}
            <div className="bg-black/30 border border-white/5 rounded-2xl p-6">
              <h3 className="text-sm font-semibold uppercase tracking-wider text-slate-500 flex items-center gap-2 mb-4">
                <Target className="w-4 h-4 text-cyan-400" /> AI Match Analytics
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
                <div>
                  <div className="text-xs text-slate-500 mb-1">Confidence Level</div>
                  <div className={cn(
                    "text-3xl font-bold",
                    isHighConfidence ? "text-emerald-400" : report.ai_confidence >= 60 ? "text-amber-400" : "text-red-400"
                  )}>
                    {report.ai_confidence}%
                  </div>
                  <div className="mt-2 w-full bg-slate-800 rounded-full h-1.5">
                    <div className={cn(
                      "h-1.5 rounded-full",
                      isHighConfidence ? "bg-emerald-500" : report.ai_confidence >= 60 ? "bg-amber-500" : "bg-red-500"
                    )} style={{ width: `${report.ai_confidence}%` }} />
                  </div>
                </div>
                <div>
                  <div className="text-xs text-slate-500 mb-1">Matched Person</div>
                  {matchedPerson ? (
                    <Link href={`/${viewContext}/missing-persons/${matchedPerson.id}`} className="text-base font-bold text-cyan-400 hover:text-cyan-300 transition-colors">
                      {matchedPerson.full_name}
                    </Link>
                  ) : (
                    <div className="text-base text-slate-400">No match detected</div>
                  )}
                </div>
                <div>
                  <div className="text-xs text-slate-500 mb-1">Report Time</div>
                  <div className="text-base text-white font-medium">
                    {formatDate(report.report_time)} at {formatTime(report.report_time)}
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Reporter Notes */}
          {report.notes && (
            <div className="bg-[#1a2340]/40 border border-white/5 rounded-2xl p-6 backdrop-blur-md">
              <h3 className="text-lg font-semibold text-white mb-4 flex items-center gap-2">
                <FileText className="w-5 h-5 text-blue-400" /> Reporter Notes
              </h3>
              <div className="text-slate-300 leading-relaxed bg-black/20 p-4 rounded-xl border border-white/5">
                {report.notes}
              </div>
            </div>
          )}

          {/* Action Panel */}
          {report.status === 'pending' && (
            <div className="bg-[#1a2340]/40 border border-t-cyan-500/50 border-white/5 rounded-2xl p-6 backdrop-blur-md shadow-[0_-5px_20px_rgba(6,182,212,0.05)]">
              <h3 className="text-lg font-semibold text-white mb-4">Review Actions</h3>
              <div className="flex flex-col sm:flex-row gap-4">
                <button onClick={() => setShowReviewModal(true)} className="flex-1 bg-cyan-600 hover:bg-cyan-500 text-white font-medium py-3 rounded-xl flex items-center justify-center gap-2 transition-colors">
                  <Eye className="w-5 h-5" /> Review & Action Report
                </button>
              </div>
            </div>
          )}
          {report.status === 'reviewed' && (
            <div className="bg-black/30 border border-green-500/20 rounded-2xl p-6 text-center">
              <CheckCircle className="w-8 h-8 text-green-500 mx-auto mb-2" />
              <p className="text-white font-medium">This report has been verified and processed.</p>
            </div>
          )}
          {report.status === 'rejected' && (
            <div className="bg-black/30 border border-red-500/20 rounded-2xl p-6 text-center">
              <XCircle className="w-8 h-8 text-red-500 mx-auto mb-2" />
              <p className="text-white font-medium">This report was rejected as invalid.</p>
            </div>
          )}
        </div>

        {/* Right Col: Metadata */}
        <div className="space-y-6">
          {/* Location */}
          <div className="bg-[#111827]/80 border border-white/10 rounded-2xl p-6">
            <h3 className="text-sm font-semibold uppercase tracking-wider text-slate-500 flex items-center gap-2 mb-4 pb-3 border-b border-white/5">
              <MapPin className="w-4 h-4 text-blue-400" /> Sighting Location
            </h3>
            <div className="text-white font-medium mb-2">{report.report_location}</div>
            <div className="text-xs text-slate-500">Coordinates captured at time of report submission.</div>
          </div>

          {/* Nearest Station */}
          {station && (
            <div className="bg-[#111827]/80 border border-white/10 rounded-2xl p-6">
              <h3 className="text-sm font-semibold uppercase tracking-wider text-slate-500 flex items-center gap-2 mb-4 pb-3 border-b border-white/5">
                <Shield className="w-4 h-4 text-emerald-400" /> Nearest Station
              </h3>
              <div className="text-white font-bold mb-1">{station.station_name}</div>
              <div className="text-xs text-slate-400 mb-3">{station.district}, {station.state}</div>
              {viewContext === 'admin' && (
                <Link href={`/admin/stations/${station.id}`} className="text-cyan-400 hover:text-cyan-300 text-xs font-semibold">
                  View Station &rarr;
                </Link>
              )}
            </div>
          )}

          {/* Matched Person Quick Preview */}
          {matchedPerson && (
            <div className="bg-[#111827]/80 border border-white/10 rounded-2xl p-6">
              <h3 className="text-sm font-semibold uppercase tracking-wider text-slate-500 flex items-center gap-2 mb-4 pb-3 border-b border-white/5">
                <User className="w-4 h-4 text-purple-400" /> Database Match
              </h3>
              <div className="flex items-center gap-4 mb-4">
                <img src={matchedPerson.images?.[0] || ''} className="w-14 h-14 rounded-full object-cover border-2 border-white/10" alt="" />
                <div>
                  <div className="text-sm font-bold text-white">{matchedPerson.full_name}</div>
                  <div className="text-xs text-slate-400">{matchedPerson.age}y • {matchedPerson.gender}</div>
                  <StatusBadge status={matchedPerson.status} size="sm" className="mt-1" />
                </div>
              </div>
              <Link href={`/${viewContext}/missing-persons/${matchedPerson.id}`} className="w-full block text-center py-2 rounded-lg bg-white/5 hover:bg-white/10 text-cyan-400 text-sm font-medium transition-colors border border-white/5">
                View Full Dossier
              </Link>
            </div>
          )}

          {/* High Confidence Warning */}
          {isHighConfidence && report.status === 'pending' && (
            <div className="bg-amber-500/10 border border-amber-500/20 rounded-2xl p-4">
              <div className="flex gap-3">
                <AlertTriangle className="w-5 h-5 text-amber-500 shrink-0" />
                <div>
                  <h4 className="text-sm font-bold text-amber-400 mb-1">High Confidence Match</h4>
                  <p className="text-xs text-amber-500/80 leading-relaxed">
                    AI flagged this report as a strong potential match. Immediate review recommended.
                  </p>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Review Modal */}
      <ReviewReportModal
        isOpen={showReviewModal}
        onClose={() => setShowReviewModal(false)}
        onSuccess={fetchData}
        report={report}
      />
    </div>
  );
}
