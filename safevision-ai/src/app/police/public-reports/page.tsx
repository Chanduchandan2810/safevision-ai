'use client';

// ============================================================
// SafeVision AI — Police Public Reports Review (Enhanced)
// ============================================================

import React, { useState } from 'react';
import PoliceDashboardLayout from '@/components/layout/PoliceDashboardLayout';
import { api } from '@/services/dbOperations';
import type { PublicReport, MissingPerson } from '@/types/database.types';
import { useAuth } from '@/context/AuthContext';
import ReviewReportModal from '@/components/forms/ReviewReportModal';
import { 
  ClipboardList, CheckCircle, XCircle, MapPin, Clock, Camera, 
  User, Search, AlertCircle, Loader2, Eye, UserX, Bell, Filter
} from 'lucide-react';
import { cn, formatDate, formatTime, formatConfidence, getConfidenceColor, getReportImages } from '@/lib/utils';
import StatusBadge from '@/components/shared/StatusBadge';
import { useFastAPIRealtime } from '@/hooks/useFastAPIRealtime';

type FilterType = 'all' | 'matched' | 'review_needed' | 'rejected' | 'resolved' | 'false_report' | 'auto_alerted';

export default function PolicePublicReports() {
  const { user } = useAuth();
  
  const [reports, setReports] = useState<PublicReport[]>([]);
  const [persons, setPersons] = useState<MissingPerson[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<FilterType>('all');
  const [reviewReport, setReviewReport] = useState<PublicReport | null>(null);

  const loadData = async () => {
    setLoading(true);
    const [reportsRes, reviewRes, personsRes] = await Promise.all([
      api.reports.get(),
      api.reviewReports.get(),
      api.missingPersons.get(),
    ]);
    
    const mappedReviews: PublicReport[] = (reviewRes.data || []).map((r: any) => ({
      id: r.id,
      uploaded_images: [r.image_url],
      detected_person_id: r.target_person_id,
      ai_confidence: r.confidence,
      match_status: 'review_needed',
      report_location: r.location,
      report_time: r.created_at,
      notes: r.notes || '',
      nearest_station_id: r.station_id,
      status: r.status, // 'pending' or 'rejected'
      reporter_name: r.reporter_name,
      reporter_phone: r.reporter_phone,
      created_at: r.created_at,
    }));

    const combined = [...(reportsRes.data || []), ...mappedReviews];
    const filteredRs = combined.sort((a: PublicReport, b: PublicReport) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());

    setReports(filteredRs);
    setPersons(personsRes.data || []);
    setLoading(false);
  };

  React.useEffect(() => { if (user) loadData(); }, [user]);

  // Realtime: auto-refresh when any police station updates a report
  useFastAPIRealtime('public_reports', (event) => {
    loadData();
  });
  useFastAPIRealtime('review_needed_reports', (event) => {
    loadData();
  });

  const filteredReports = reports.filter(r => {
    if (filter === 'all') return true;
    if (filter === 'matched') return r.status === 'matched' || r.match_status === 'matched';
    if (filter === 'review_needed') return r.match_status === 'review_needed' && r.status === 'pending';
    if (filter === 'rejected') return r.status === 'rejected';
    if (filter === 'resolved') return r.status === 'resolved' || (r.match_status === 'review_needed' && r.status === 'reviewed');
    if (filter === 'false_report') return r.status === 'false_report';
    if (filter === 'auto_alerted') return r.match_status === 'matched' && r.status === 'reviewed';
    return true;
  });

  const getMatchedPerson = (id?: string | null) => {
    if (!id) return null;
    return persons.find(p => p.id === id);
  };

  const filterButtons: { key: FilterType; label: string; icon: React.ReactNode; count: number }[] = [
    { key: 'all', label: 'All', icon: <Filter className="w-3.5 h-3.5" />, count: reports.length },
    { key: 'matched', label: 'Matched', icon: <CheckCircle className="w-3.5 h-3.5" />, count: reports.filter(r => r.status === 'matched' || r.match_status === 'matched').length },
    { key: 'review_needed', label: 'Review', icon: <Eye className="w-3.5 h-3.5" />, count: reports.filter(r => r.match_status === 'review_needed' && r.status === 'pending').length },
    { key: 'resolved', label: 'Resolved', icon: <CheckCircle className="w-3.5 h-3.5" />, count: reports.filter(r => r.status === 'resolved' || (r.match_status === 'review_needed' && r.status === 'reviewed')).length },
    { key: 'rejected', label: 'Rejected', icon: <XCircle className="w-3.5 h-3.5" />, count: reports.filter(r => r.status === 'rejected').length },
    { key: 'false_report', label: 'False Report', icon: <AlertCircle className="w-3.5 h-3.5" />, count: reports.filter(r => r.status === 'false_report').length },
    { key: 'auto_alerted', label: 'Auto Alert', icon: <Bell className="w-3.5 h-3.5" />, count: reports.filter(r => r.match_status === 'matched' && r.status === 'reviewed').length },
  ];

  const getMatchBadge = (r: PublicReport) => {
    if (r.match_status === 'matched') return <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 text-[10px] font-bold uppercase">🎯 Matched</span>;
    if (r.match_status === 'review_needed') return <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-amber-500/10 border border-amber-500/20 text-amber-400 text-[10px] font-bold uppercase">⚠️ Review</span>;
    return null;
  };

  return (
    <PoliceDashboardLayout>
      <div className="space-y-6 animate-fade-in">
        
        {/* Header */}
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-end gap-4">
          <div>
             <h1 className="text-2xl font-bold text-white tracking-tight flex items-center gap-3">
               <ClipboardList className="w-6 h-6 text-blue-400" />
               Public Sighting Reports
             </h1>
             <p className="text-sm text-slate-400 mt-1">Review community submissions and AI matches</p>
          </div>
        </div>

        {/* Filter Tabs */}
        <div className="flex gap-2 flex-wrap bg-[#111827] p-1.5 border border-white/5 rounded-xl">
          {filterButtons.map((f) => (
            <button key={f.key} onClick={() => setFilter(f.key)}
              className={cn(
                "flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium transition-all",
                filter === f.key ? "bg-blue-600 text-white shadow-md shadow-blue-500/20" : "text-slate-400 hover:text-white hover:bg-white/5"
              )}
            >
              {f.icon}
              {f.label}
              {f.count > 0 && (
                <span className={cn("ml-1 px-1.5 py-0.5 rounded-md text-[10px] font-bold",
                  filter === f.key ? "bg-white/20" : "bg-white/5"
                )}>{f.count}</span>
              )}
            </button>
          ))}
        </div>

        {/* Reports Grid */}
        {loading ? (
          <div className="flex flex-col items-center justify-center py-20 text-blue-500">
            <Loader2 className="w-10 h-10 animate-spin mb-4" />
            <p className="text-slate-400 font-medium">Loading reports...</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-6">
            {filteredReports.map((report) => {
              const matchedPerson = getMatchedPerson(report.detected_person_id);
              const needsReview = report.status === 'pending';

            return (
              <div key={report.id} className="bg-[#111827]/80 backdrop-blur-xl border border-white/5 rounded-2xl overflow-hidden shadow-xl flex flex-col md:flex-row group transition-all duration-300 hover:border-blue-500/30 hover:shadow-[0_0_20px_rgba(59,130,246,0.1)]">
                
                {/* Uploaded Photos */}
                <div className="w-full md:w-1/3 min-h-[250px] relative bg-slate-900 border-b md:border-b-0 md:border-r border-white/10 shrink-0">
                  {report.uploaded_images ? (
                    <div className="absolute inset-0 grid grid-cols-2 grid-rows-2 gap-1 p-1">
                      {getReportImages(report.uploaded_images).slice(0, 4).map((p, i) => (
                        <div key={i} className={cn("relative overflow-hidden rounded", getReportImages(report.uploaded_images).length === 1 ? "col-span-2 row-span-2" : getReportImages(report.uploaded_images).length === 2 ? "col-span-2 row-span-1" : "")}>
                           <img src={p} alt={`Sighting ${i}`} className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-700" />
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="absolute inset-0 flex items-center justify-center text-slate-700">
                      <Camera className="w-12 h-12" />
                    </div>
                  )}
                  <div className="absolute top-3 left-3 flex flex-col gap-2">
                    {getMatchBadge(report)}
                    <StatusBadge status={report.status} size="md" className="shadow-lg backdrop-blur-md bg-white/10" />
                  </div>
                </div>

                {/* Report Details */}
                <div className="p-6 md:w-2/3 flex flex-col">
                  <div className="flex-1 flex flex-col lg:flex-row gap-6">
                    
                    {/* Left Details */}
                    <div className="flex-1 space-y-4">
                      <div>
                        <div className="text-xs uppercase tracking-widest text-slate-500 font-semibold mb-1">Time & Location</div>
                        <h4 className="text-lg font-bold text-white mb-1">{report.report_location}</h4>
                        <div className="flex items-center gap-2 text-sm text-slate-400">
                          <Clock className="w-4 h-4 shrink-0" />
                          {formatDate(report.report_time)} • {formatTime(report.report_time)}
                        </div>
                      </div>

                      {report.notes && (
                         <div className="bg-white/5 rounded-xl p-3 border border-white/5">
                           <div className="text-xs uppercase tracking-widest text-slate-500 font-semibold mb-1">Reporter Notes</div>
                           <p className="text-sm text-slate-300 italic">&quot;{report.notes}&quot;</p>
                         </div>
                      )}

                      <div className="flex items-start gap-4 text-xs">
                        <div className="bg-[#0c1222] px-3 py-2 rounded-lg border border-white/5 inline-flex flex-col gap-1">
                          <span className="text-slate-500 font-semibold uppercase tracking-wider">Reporter</span>
                          <span className="text-slate-300">{report.reporter_name || 'Anonymous'}</span>
                        </div>
                        {/* Match Reason */}
                        <div className="bg-[#0c1222] px-3 py-2 rounded-lg border border-white/5 inline-flex flex-col gap-1">
                          <span className="text-slate-500 font-semibold uppercase tracking-wider">Category Reason</span>
                          <span className={cn('text-xs font-mono',
                            report.ai_confidence >= 80 ? 'text-emerald-400' : report.ai_confidence >= 50 ? 'text-amber-400' : 'text-blue-400'
                          )}>
                            {report.ai_confidence >= 80 ? 'Confidence ≥ 80% → Auto Matched' : 
                             report.ai_confidence >= 50 ? 'Confidence 50-79% → Manual Review' :
                             'Confidence < 50% → Needs Review'}
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* AI Engine Match Details */}
                    <div className="lg:w-64 shrink-0 flex flex-col pt-6 lg:pt-0 lg:border-l border-t lg:border-t-0 border-white/10 lg:pl-6">
                      <div className="text-xs uppercase tracking-widest text-blue-400 font-semibold mb-3 flex items-center gap-2">
                        <Search className="w-3.5 h-3.5" /> AI Engine Analysis
                      </div>

                      {matchedPerson ? (
                        <div className="bg-blue-500/5 border border-blue-500/20 rounded-xl p-3 shadow-[0_0_15px_rgba(59,130,246,0.05)]">
                          <div className="flex items-center gap-3 mb-3 pb-3 border-b border-white/5">
                            <img src={matchedPerson.images?.[0]} alt="" className="w-10 h-10 rounded-full object-cover border border-blue-500/30" />
                            <div className="truncate">
                              <p className="text-sm font-bold text-white truncate">{matchedPerson.full_name}</p>
                              <p className="text-xs text-slate-400 truncate">{matchedPerson.age}y • {matchedPerson.gender}</p>
                            </div>
                          </div>
                          <div>
                            <div className="flex justify-between items-center mb-1">
                              <span className="text-xs text-slate-400 font-medium">Match Confidence</span>
                              <span className={cn("text-xs font-bold font-mono", getConfidenceColor((report.ai_confidence || 0) / 100))}>
                                {formatConfidence((report.ai_confidence || 0) / 100)}
                              </span>
                            </div>
                            <div className="w-full bg-[#0c1222] rounded-full h-1.5 border border-white/5 overflow-hidden">
                              <div className={cn("h-full rounded-full",
                                report.ai_confidence >= 80 ? 'bg-emerald-500' : report.ai_confidence >= 50 ? 'bg-amber-500' : 'bg-red-500'
                              )} style={{ width: `${report.ai_confidence || 0}%` }} />
                            </div>
                          </div>
                        </div>
                      ) : report.ai_confidence > 0 ? (
                        <div className="bg-red-500/5 border border-red-500/20 rounded-xl p-4 text-center">
                           <AlertCircle className="w-6 h-6 text-red-400 mx-auto mb-2" />
                           <p className="text-sm font-bold text-white">No Match Found</p>
                           <p className="text-xs text-slate-400 mt-1">Similarity: {formatConfidence(report.ai_confidence / 100)}</p>
                        </div>
                      ) : (
                        <div className="bg-amber-500/5 border border-amber-500/20 rounded-xl p-4 text-center">
                           <Clock className="w-6 h-6 text-amber-400 mx-auto mb-2" />
                           <p className="text-sm font-bold text-white">Analysis Pending</p>
                           <p className="text-xs text-slate-400 mt-1">Queued for pipeline</p>
                        </div>
                      )}
                    </div>

                  </div>

                  {/* Actions Bar */}
                  <div className="mt-6 pt-4 border-t border-white/10 flex flex-col sm:flex-row justify-end gap-3">
                    <button onClick={() => setReviewReport(report)}
                      className="flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl border border-blue-500/20 text-blue-400 hover:bg-blue-500/10 font-semibold transition-colors text-sm"
                    >
                      <Eye className="w-4 h-4" /> Review Details
                    </button>
                  </div>
                </div>

              </div>
            );
          })}
          </div>
        )}
        
        {!loading && filteredReports.length === 0 && (
          <div className="bg-[#111827]/50 border border-white/5 rounded-2xl p-16 text-center shadow-inner">
             <ClipboardList className="w-16 h-16 text-slate-600 mx-auto mb-4 opacity-50" />
             <h3 className="text-xl font-bold text-white mb-2">No Reports Found</h3>
             <p className="text-slate-400 max-w-sm mx-auto">No reports match the selected filter.</p>
          </div>
        )}

      </div>

      <ReviewReportModal
        isOpen={!!reviewReport}
        onClose={() => setReviewReport(null)}
        onSuccess={loadData}
        report={reviewReport}
        persons={persons}
      />
    </PoliceDashboardLayout>
  );
}
