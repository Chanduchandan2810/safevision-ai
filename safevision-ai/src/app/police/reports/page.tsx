'use client';

// ============================================================
// SafeVision AI — Police Reports Page (Enhanced Review Workflow)
// ============================================================

import React, { useState, useEffect, useMemo } from 'react';
import { api } from '@/services/dbOperations';
import { useToast } from '@/components/shared/Toast';
import { useAuth } from '@/context/AuthContext';
import { logActivity } from '@/services/activityLogger';
import { PublicReport, ReportStatus } from '@/types/database.types';
import DashboardLayout from '@/components/layout/DashboardLayout';
import {
  Loader2, Search, FileText, CheckCircle, Clock, XCircle,
  Brain, Eye, Shield, AlertTriangle, CheckCheck, Ban, BarChart3, Image as ImageIcon
} from 'lucide-react';
import { useRealtimeSubscription } from '@/hooks/useRealtimeSubscription';
import { getReportImages } from '@/lib/utils';
import ReportDetailModal from './components/ReportDetailModal';

type FilterKey = 'all' | 'pending' | 'matched' | 'reviewed' | 'resolved' | 'rejected' | 'false_report' | 'high_confidence' | 'low_confidence';

const filterConfig: { key: FilterKey; label: string; icon: React.ReactNode }[] = [
  { key: 'all', label: 'All', icon: <FileText className="w-3.5 h-3.5" /> },
  { key: 'pending', label: 'Pending', icon: <Clock className="w-3.5 h-3.5" /> },
  { key: 'matched', label: 'Matched', icon: <Brain className="w-3.5 h-3.5" /> },
  { key: 'reviewed', label: 'Reviewed', icon: <CheckCircle className="w-3.5 h-3.5" /> },
  { key: 'resolved', label: 'Resolved', icon: <CheckCheck className="w-3.5 h-3.5" /> },
  { key: 'rejected', label: 'Rejected', icon: <XCircle className="w-3.5 h-3.5" /> },
  { key: 'false_report', label: 'False', icon: <Ban className="w-3.5 h-3.5" /> },
  { key: 'high_confidence', label: '≥80%', icon: <BarChart3 className="w-3.5 h-3.5" /> },
  { key: 'low_confidence', label: '<40%', icon: <AlertTriangle className="w-3.5 h-3.5" /> },
];

export default function ReportsDashboard() {
  const { addToast } = useToast();
  const { user } = useAuth();
  const [reports, setReports] = useState<PublicReport[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<FilterKey>('all');
  const [selectedReport, setSelectedReport] = useState<PublicReport | null>(null);
  const loadedRef = React.useRef(false);

  const fetchReports = React.useCallback(async () => {
    if (!loadedRef.current) setLoading(true);
    try {
      const { data, error } = await api.reports.get();
      if (error) throw error;
      setReports((data || []).sort((a: any, b: any) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()));
      loadedRef.current = true;
    } catch (err: any) {
      addToast(err.message || 'Failed to fetch reports', 'error');
    } finally {
      setLoading(false);
    }
  }, [addToast]);

  useEffect(() => {
    fetchReports();
  }, [fetchReports]);

  // Realtime: refresh for INSERT, UPDATE, DELETE using payload
  useRealtimeSubscription('public_reports', (event) => {
    if (event.eventType === 'INSERT') {
      addToast('New public report submitted.', 'info');
      setReports(prev => [event.new as import('@/types/database.types').PublicReport, ...prev]);
    } else if (event.eventType === 'UPDATE') {
      setReports(prev => prev.map(n => n.id === event.new.id ? event.new as import('@/types/database.types').PublicReport : n));
    } else if (event.eventType === 'DELETE') {
      setReports(prev => prev.filter((n: any) => n.id !== event.old.id));
    }
  });

  // --- ACTION HANDLERS ---
  const handleStatusChange = async (id: string, status: ReportStatus, extra?: Partial<PublicReport>) => {
    try {
      const updates: Partial<PublicReport> = { status, ...extra };
      const { error } = await api.reports.update(id, updates);
      if (error) throw error;

      await logActivity({
        action: `report_${status}` as any,
        userId: user?.uid || 'system',
        targetType: 'public_report',
        targetId: id,
        details: `Report marked as ${status.replace('_', ' ')}`,
      });

      addToast(`Report marked as ${status.replace('_', ' ')}.`, 'success');
      setSelectedReport(null);
      fetchReports();
    } catch (err: any) {
      addToast(err.message || 'Failed to update report', 'error');
    }
  };

  const handleDelete = async (id: string) => {
    try {
      const { error } = await api.reports.delete(id);
      if (error) throw error;

      await logActivity({
        action: 'report_deleted',
        userId: user?.uid || 'system',
        targetType: 'public_report',
        targetId: id,
        details: 'Public report permanently deleted',
      });

      addToast('Report deleted permanently.', 'success');
      setSelectedReport(null);
      fetchReports();
    } catch (err: any) {
      addToast(err.message || 'Failed to delete report', 'error');
    }
  };

  // --- FILTERING ---
  const filteredReports = useMemo(() => {
    return reports.filter(r => {
      const matchesSearch = !search ||
        r.report_location.toLowerCase().includes(search.toLowerCase()) ||
        (r.reporter_name && r.reporter_name.toLowerCase().includes(search.toLowerCase())) ||
        r.notes.toLowerCase().includes(search.toLowerCase());

      let matchesFilter = true;
      switch (statusFilter) {
        case 'all': break;
        case 'high_confidence': matchesFilter = r.ai_confidence >= 80; break;
        case 'low_confidence': matchesFilter = r.ai_confidence < 40; break;
        case 'matched': matchesFilter = r.status === 'matched' || r.match_status === 'matched'; break;
        default: matchesFilter = r.status === statusFilter; break;
      }

      return matchesSearch && matchesFilter;
    });
  }, [reports, search, statusFilter]);

  // --- STATS ---
  const stats = useMemo(() => ({
    total: reports.length,
    pending: reports.filter(r => r.status === 'pending').length,
    matched: reports.filter(r => r.status === 'matched').length,
    reviewed: reports.filter(r => r.status === 'reviewed').length,
    resolved: reports.filter(r => r.status === 'resolved').length,
    rejected: reports.filter(r => r.status === 'rejected').length,
    false_report: reports.filter(r => r.status === 'false_report').length,
  }), [reports]);

  const statCards = [
    { label: 'Total Reports', value: stats.total, icon: FileText, color: 'text-cyan-400', bg: 'bg-cyan-500/10' },
    { label: 'Pending', value: stats.pending, icon: Clock, color: 'text-yellow-400', bg: 'bg-yellow-500/10' },
    { label: 'AI Matched', value: stats.matched, icon: Brain, color: 'text-green-400', bg: 'bg-green-500/10' },
    { label: 'Reviewed', value: stats.reviewed, icon: CheckCircle, color: 'text-blue-400', bg: 'bg-blue-500/10' },
    { label: 'Resolved', value: stats.resolved, icon: CheckCheck, color: 'text-emerald-400', bg: 'bg-emerald-500/10' },
    { label: 'Rejected / False', value: stats.rejected + stats.false_report, icon: XCircle, color: 'text-red-400', bg: 'bg-red-500/10' },
  ];

  const getStatusBadge = (status: string) => {
    const map: Record<string, string> = {
      matched: 'text-green-400 bg-green-500/10 border-green-500/30',
      pending: 'text-yellow-400 bg-yellow-500/10 border-yellow-500/30',
      rejected: 'text-red-400 bg-red-500/10 border-red-500/30',
      false_report: 'text-orange-400 bg-orange-500/10 border-orange-500/30',
      resolved: 'text-emerald-400 bg-emerald-500/10 border-emerald-500/30',
      reviewed: 'text-blue-400 bg-blue-500/10 border-blue-500/30',
    };
    return map[status] || 'text-slate-400 bg-white/5 border-white/10';
  };

  const statusLabel = (s: string) => s === 'false_report' ? 'False Report' : s;

  return (
    <DashboardLayout>
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 mb-8">
        <div>
          <h1 className="text-3xl font-bold text-white mb-1 flex items-center gap-3">
            <Shield className="w-7 h-7 text-cyan-400" />
            Public Reports
          </h1>
          <p className="text-slate-400">Review missing person sightings submitted by citizens.</p>
        </div>
      </div>

      {/* Stats Row */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3 mb-6">
        {statCards.map((stat, idx) => (
          <div key={idx} className="bg-[#111827] border border-white/5 rounded-2xl p-4 hover:border-white/10 transition-colors">
            <div className="flex justify-between items-start mb-3">
              <div className={`w-9 h-9 rounded-xl flex items-center justify-center ${stat.bg}`}>
                <stat.icon className={`w-4 h-4 ${stat.color}`} />
              </div>
            </div>
            <div className="text-2xl font-bold text-white mb-0.5">{stat.value}</div>
            <div className="text-xs text-slate-400">{stat.label}</div>
          </div>
        ))}
      </div>

      {/* Filters */}
      <div className="bg-[#111827] border border-white/5 rounded-2xl p-4 mb-6 flex flex-col sm:flex-row gap-4">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-500 absolute left-3 top-3" />
          <input
            type="text"
            placeholder="Search by location, notes, or reporter..."
            value={search}
            onChange={e => setSearch(e.target.value)}
            className="w-full bg-[#0a0f1c] border border-white/10 rounded-xl pl-10 pr-4 py-2.5 text-white text-sm focus:border-cyan-500/50 outline-none transition-colors"
          />
        </div>
        <div className="flex gap-1.5 p-1 bg-[#0a0f1c] border border-white/5 rounded-xl overflow-x-auto scrollbar-none">
          {filterConfig.map(f => (
            <button
              key={f.key}
              onClick={() => setStatusFilter(f.key)}
              className={`px-3 py-2 rounded-lg text-xs font-medium transition-all whitespace-nowrap flex items-center gap-1.5 ${
                statusFilter === f.key
                  ? 'bg-cyan-500/20 text-cyan-400 border border-cyan-500/30'
                  : 'text-slate-400 hover:text-white hover:bg-white/5 border border-transparent'
              }`}
            >
              {f.icon}
              {f.label}
              {f.key !== 'all' && f.key !== 'high_confidence' && f.key !== 'low_confidence' && (
                <span className="ml-0.5 text-[10px] opacity-60">
                  {stats[f.key as keyof typeof stats] ?? ''}
                </span>
              )}
            </button>
          ))}
        </div>
      </div>

      {/* Reports List */}
      <div className="bg-[#111827] border border-white/5 rounded-2xl overflow-hidden shadow-xl">
        {loading ? (
          <div className="flex flex-col items-center justify-center p-12 text-slate-400">
            <Loader2 className="w-8 h-8 animate-spin mb-4 text-cyan-500" />
            <p>Loading reports...</p>
          </div>
        ) : filteredReports.length === 0 ? (
          <div className="flex flex-col items-center justify-center p-16 text-center">
            <div className="w-16 h-16 bg-white/5 rounded-full flex items-center justify-center mb-4">
              <FileText className="w-8 h-8 text-slate-500" />
            </div>
            <h3 className="text-lg font-bold text-white mb-2">No Reports Found</h3>
            <p className="text-slate-400 max-w-sm">
              {search || statusFilter !== 'all'
                ? 'Try adjusting your search criteria or filters.'
                : 'There are currently no public sighting reports in the system.'}
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-white/10 bg-white/5 text-xs uppercase tracking-wider text-slate-400">
                  <th className="p-4 font-semibold whitespace-nowrap">Image</th>
                  <th className="p-4 font-semibold whitespace-nowrap">Status</th>
                  <th className="p-4 font-semibold">Location & Time</th>
                  <th className="p-4 font-semibold">Match Confidence</th>
                  <th className="p-4 font-semibold">Reporter</th>
                  <th className="p-4 font-semibold text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {filteredReports.map((report) => {
                  const images = getReportImages(report.uploaded_images);
                  return (
                    <tr key={report.id} className="hover:bg-white/[0.02] transition-colors group">
                      <td className="p-4">
                        <div className="w-12 h-12 rounded-lg overflow-hidden border border-white/10 bg-[#0c1222] shrink-0">
                          <img src={images[0]} alt="" className="w-full h-full object-cover" />
                        </div>
                      </td>
                      <td className="p-4">
                        <div className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold border capitalize ${getStatusBadge(report.status)}`}>
                          {statusLabel(report.status)}
                        </div>
                      </td>
                      <td className="p-4">
                        <div className="font-medium text-white mb-0.5 line-clamp-1">{report.report_location}</div>
                        <div className="text-sm text-slate-500">{new Date(report.report_time).toLocaleString(undefined, { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}</div>
                      </td>
                      <td className="p-4">
                        <div className="flex items-center gap-2">
                          <div className="w-16 h-1.5 bg-white/10 rounded-full overflow-hidden">
                            <div
                              className={`h-full rounded-full ${report.ai_confidence > 80 ? 'bg-green-500' : report.ai_confidence > 40 ? 'bg-yellow-500' : 'bg-red-500'}`}
                              style={{ width: `${report.ai_confidence}%` }}
                            />
                          </div>
                          <span className="text-sm font-bold text-white tabular-nums">{report.ai_confidence}%</span>
                        </div>
                      </td>
                      <td className="p-4 text-sm font-medium text-slate-300">
                        {report.reporter_name || <span className="italic text-slate-500">Anonymous</span>}
                      </td>
                      <td className="p-4 text-right">
                        <button
                          onClick={() => setSelectedReport(report)}
                          className="p-2 ml-auto rounded-xl bg-cyan-500/10 text-cyan-400 hover:bg-cyan-500 hover:text-white transition-all shadow-sm opacity-0 group-hover:opacity-100 flex items-center justify-center focus:opacity-100"
                          title="View Details"
                        >
                          <Eye className="w-4 h-4" />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <ReportDetailModal
        isOpen={!!selectedReport}
        onClose={() => setSelectedReport(null)}
        report={selectedReport}
        onStatusChange={handleStatusChange}
        onDelete={handleDelete}
        onRefresh={fetchReports}
      />
    </DashboardLayout>
  );
}
