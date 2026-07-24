'use client';

// ============================================================
// SafeVision AI — Reports Page
// ============================================================

import React, { useState } from 'react';
import AdminDashboardLayout from '@/components/layout/AdminDashboardLayout';
import { api } from '@/services/dbOperations';

import {
  BarChart3, Download, Calendar, TrendingUp, TrendingDown,
  Users, Bell, CheckCircle, Gauge, Loader2
} from 'lucide-react';
import { cn, formatDate, exportToCSV } from '@/lib/utils';

type Period = 'daily' | 'weekly' | 'monthly';

export default function ReportsPage() {
  const [period, setPeriod] = useState<Period>('daily');

  const [reports, setReports] = useState<any[]>([]);
  const [summary, setSummary] = useState({
      totalDetections: 0,
      totalAlerts: 0,
      resolvedCases: 0,
      averageConfidence: 0
  });
  const [loading, setLoading] = useState(true);

  React.useEffect(() => {
    const loadAnalytics = async () => {
      setLoading(true);
      try {
          const data = await api.analytics.getReportsAnalytics(period);
          setReports(data.timeline || []);
          setSummary(data.summary || {
              totalDetections: 0,
              totalAlerts: 0,
              resolvedCases: 0,
              averageConfidence: 0
          });
      } catch (error) {
          console.error("Failed to load analytics:", error);
      }
      setLoading(false);
    };
    loadAnalytics();
  }, [period]);

  const maxDetections = reports.length ? Math.max(...reports.map((r) => r.detections)) : 100;

  const handleExportCSV = () => {
    exportToCSV(reports.map((r) => ({
      Date: r.date, 
      Detections: r.detections, 
      Alerts: r.alerts, 
      Resolved: r.resolved, 
      'Avg Confidence': `${(r.avgConfidence).toFixed(1)}%`,
    })), `safevision_report_${period}`);
  };

  return (
    <AdminDashboardLayout>
      <div className="space-y-6">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-white flex items-center gap-3">
              <BarChart3 className="w-6 h-6 text-emerald-400" /> Reports & Analytics
            </h1>
            <p className="text-sm text-slate-400 mt-1">Detection performance and system analytics</p>
          </div>
          <div className="flex items-center gap-3">
            {/* Period Toggle */}
            <div className="flex items-center bg-slate-800/50 rounded-lg border border-slate-700/30 p-1">
              {(['daily', 'weekly', 'monthly'] as Period[]).map((p) => (
                <button key={p} onClick={() => setPeriod(p)} className={cn('px-3 py-1.5 rounded-md text-sm font-medium transition-all capitalize', period === p ? 'bg-cyan-500/10 text-cyan-400' : 'text-slate-500 hover:text-slate-300')}>
                  {p}
                </button>
              ))}
            </div>
            <button onClick={handleExportCSV} className="sv-btn-secondary"><Download className="w-4 h-4" /> Export CSV</button>
          </div>
        </div>

        {loading ? (
          <div className="flex flex-col items-center justify-center py-32 text-emerald-500">
            <Loader2 className="w-10 h-10 animate-spin mb-4" />
            <p className="text-slate-400 font-medium">Aggregating analytics data...</p>
          </div>
        ) : (
          <>
            {/* Summary Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="glass-card p-5 stat-card-cyan">
            <div className="flex items-center justify-between mb-2">
              <Users className="w-5 h-5 text-cyan-400" />
              <TrendingUp className="w-4 h-4 text-emerald-400" />
            </div>
            <p className="text-2xl font-bold text-white">{summary.totalDetections.toLocaleString()}</p>
            <p className="text-sm text-slate-400">Total Detections</p>
          </div>
          <div className="glass-card p-5 stat-card-red">
            <div className="flex items-center justify-between mb-2">
              <Bell className="w-5 h-5 text-red-400" />
              <TrendingDown className="w-4 h-4 text-amber-400" />
            </div>
            <p className="text-2xl font-bold text-white">{summary.totalAlerts.toLocaleString()}</p>
            <p className="text-sm text-slate-400">Total Alerts</p>
          </div>
          <div className="glass-card p-5 stat-card-green">
            <div className="flex items-center justify-between mb-2">
              <CheckCircle className="w-5 h-5 text-emerald-400" />
            </div>
            <p className="text-2xl font-bold text-white">{summary.resolvedCases.toLocaleString()}</p>
            <p className="text-sm text-slate-400">Resolved Cases</p>
          </div>
          <div className="glass-card p-5 stat-card-purple">
            <div className="flex items-center justify-between mb-2">
              <Gauge className="w-5 h-5 text-purple-400" />
            </div>
            <p className="text-2xl font-bold text-white">{(summary.averageConfidence).toFixed(1)}%</p>
            <p className="text-sm text-slate-400">Avg Confidence</p>
          </div>
        </div>

        {/* Detection Chart */}
        <div className="glass-card p-6">
          <h2 className="text-lg font-semibold text-white flex items-center gap-2 mb-6">
            <TrendingUp className="w-5 h-5 text-cyan-400" /> Detections Over Time
          </h2>
          {/* Bar chart built with CSS */}
          <div className="flex items-end gap-3 h-64">
            {reports.map((r) => {
              const height = maxDetections > 0 ? (r.detections / maxDetections) * 100 : 0;
              const date = new Date(r.date);
              return (
                <div key={r.date} className="flex-1 flex flex-col items-center gap-2 group">
                  <div className="text-xs text-slate-500 opacity-0 group-hover:opacity-100 transition-opacity font-mono">{r.detections}</div>
                  <div className="w-full relative" style={{ height: `${height}%` }}>
                    <div className="absolute inset-0 bg-gradient-to-t from-cyan-500/30 to-cyan-500/10 rounded-t-lg border border-cyan-500/20 group-hover:from-cyan-500/50 group-hover:to-cyan-500/20 transition-all" />
                  </div>
                  <span className="text-[10px] text-slate-500 font-mono">{date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}</span>
                </div>
              );
            })}
          </div>
        </div>

        {/* Alerts vs Resolved */}
        <div className="glass-card p-6">
          <h2 className="text-lg font-semibold text-white flex items-center gap-2 mb-6">
            <Bell className="w-5 h-5 text-red-400" /> Alerts vs Resolved
          </h2>
          <div className="space-y-3">
            {reports.map((r) => {
              const date = new Date(r.date);
              const maxAlerts = reports.length ? Math.max(...reports.map((x) => x.alerts)) : 100;
              const safeMaxAlerts = maxAlerts > 0 ? maxAlerts : 1;
              return (
                <div key={r.date} className="flex items-center gap-4">
                  <span className="text-xs text-slate-500 font-mono w-16 shrink-0">{date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}</span>
                  <div className="flex-1 flex items-center gap-2">
                    <div className="flex-1 h-6 bg-slate-800/50 rounded-md overflow-hidden relative">
                      <div className="absolute inset-y-0 left-0 bg-red-500/30 border-r border-red-500/50 rounded-l-md transition-all" style={{ width: `${(r.alerts / safeMaxAlerts) * 100}%` }} />
                      <div className="absolute inset-y-0 left-0 bg-emerald-500/30 rounded-l-md transition-all" style={{ width: `${(r.resolved / safeMaxAlerts) * 100}%` }} />
                    </div>
                    <div className="flex items-center gap-3 shrink-0">
                      <span className="text-xs text-red-400 font-mono w-6 text-right">{r.alerts}</span>
                      <span className="text-xs text-emerald-400 font-mono w-6 text-right">{r.resolved}</span>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
          <div className="flex items-center gap-6 mt-4 pt-3 border-t border-slate-700/30">
            <div className="flex items-center gap-2"><div className="w-3 h-3 rounded-sm bg-red-500/30 border border-red-500/50" /><span className="text-xs text-slate-400">Alerts</span></div>
            <div className="flex items-center gap-2"><div className="w-3 h-3 rounded-sm bg-emerald-500/30 border border-emerald-500/50" /><span className="text-xs text-slate-400">Resolved</span></div>
          </div>
        </div>

        {/* Data Table */}
        <div className="glass-card overflow-hidden">
          <div className="p-4 border-b border-slate-700/30">
            <h2 className="text-lg font-semibold text-white flex items-center gap-2">
              <Calendar className="w-5 h-5 text-amber-400" /> Daily Breakdown
            </h2>
          </div>
          <div className="overflow-x-auto">
            <table className="sv-table">
              <thead><tr><th>Date</th><th>Detections</th><th>Alerts</th><th>Resolved</th><th>Resolution Rate</th><th>Avg Confidence</th></tr></thead>
              <tbody>
                {reports.map((r) => (
                  <tr key={r.date}>
                    <td className="text-white font-medium">{formatDate(r.date)}</td>
                    <td className="text-cyan-400 font-semibold">{r.detections}</td>
                    <td className="text-red-400">{r.alerts}</td>
                    <td className="text-emerald-400">{r.resolved}</td>
                    <td>
                      <div className="flex items-center gap-2">
                        <div className="confidence-bar w-16"><div className="confidence-fill bg-emerald-500" style={{ width: `${r.alerts > 0 ? (r.resolved / r.alerts) * 100 : 0}%` }} /></div>
                        <span className="text-xs text-slate-400">{r.alerts > 0 ? ((r.resolved / r.alerts) * 100).toFixed(0) : 0}%</span>
                      </div>
                    </td>
                    <td><span className={cn('font-semibold', r.avgConfidence >= 85 ? 'text-emerald-400' : r.avgConfidence >= 70 ? 'text-amber-400' : 'text-red-400')}>{(r.avgConfidence).toFixed(1)}%</span></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
        </>
        )}
      </div>
    </AdminDashboardLayout>
  );
}
