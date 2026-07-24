'use client';

// ============================================================
// SafeVision AI — Admin Analytics Dashboard
// ============================================================

import React, { useEffect, useState } from 'react';
import AdminDashboardLayout from '@/components/layout/AdminDashboardLayout';
import { 
  Users, CheckCircle2, ShieldAlert, FileText, UserMinus, Clock, 
  MapPin, Radio, Activity, Download
} from 'lucide-react';
import { analyticsService, GlobalAnalytics } from '@/services/analytics/analyticsService';
import KPIStatCard from '@/components/analytics/KPIStatCard';
import AreaChartWidget from '@/components/analytics/AreaChartWidget';
import BarChartWidget from '@/components/analytics/BarChartWidget';
import PieChartWidget from '@/components/analytics/PieChartWidget';

export default function AdminAnalyticsPage() {
  const [data, setData] = useState<GlobalAnalytics | null>(null);
  const [loading, setLoading] = useState(true);
  const [timeRange, setTimeRange] = useState('30D');

  useEffect(() => {
    async function fetchAnalytics() {
      setLoading(true);
      const metrics = await analyticsService.getGlobalAnalytics();
      setData(metrics);
      setLoading(false);
    }
    fetchAnalytics();
  }, [timeRange]); // in reality, changing timeRange refetches/recalculates

  return (
    <AdminDashboardLayout>
      <div className="space-y-6">
        
        {/* Header Section */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-white flex items-center gap-3">
              <Activity className="w-6 h-6 text-cyan-400" />
              Global Analytics
            </h1>
            <p className="text-sm text-slate-400 mt-1">
              Top-level system metrics and operational intelligence
            </p>
          </div>

          <div className="flex items-center gap-3">
            <div className="bg-slate-800/50 border border-slate-700/50 rounded-lg p-1 flex">
              {['7D', '30D', '90D'].map((range) => (
                <button
                  key={range}
                  onClick={() => setTimeRange(range)}
                  className={`px-3 py-1.5 text-sm font-medium rounded-md transition-all ${
                    timeRange === range 
                      ? 'bg-cyan-500/20 text-cyan-400' 
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  {range}
                </button>
              ))}
            </div>
            <button className="sv-btn-secondary">
              <Download className="w-4 h-4 mr-2" />
              Export PDF
            </button>
          </div>
        </div>

        {/* Top KPI Cards ROW 1 */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          <KPIStatCard
            title="Active Missing Persons"
            value={data ? data.activeMissing : '-'}
            icon={Users}
            trend={-4.2}
            trendLabel="VS LAST MONTH"
            inverseTrend={true} // Lower is better
          />
          <KPIStatCard
            title="Resolved Cases"
            value={data ? data.resolvedCases : '-'}
            icon={CheckCircle2}
            trend={12.5}
            trendLabel="VS LAST MONTH"
          />
          <KPIStatCard
            title="Active Alerts"
            value={data ? data.activeAlerts : '-'}
            icon={ShieldAlert}
            trend={8.4}
            trendLabel="VS LAST WEEK"
            inverseTrend={true}
          />
          <KPIStatCard
            title="Needs Review"
            value={data ? data.needs_reviewReports : '-'}
            icon={UserMinus}
            trend={-2.1}
            trendLabel="VS LAST WEEK"
            inverseTrend={true}
          />
        </div>

        {/* SECOND KPI ROW */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          <KPIStatCard
            title="Total Public Reports"
            value={data ? data.totalReports : '-'}
            icon={FileText}
            trend={18.2}
            trendLabel="VS LAST MONTH"
          />
          <KPIStatCard
            title="AI Matched Reports"
            value={data ? data.aiMatchedReports : '-'}
            icon={MapPin}
            trend={22.4}
            trendLabel="VS LAST MONTH"
          />
          <KPIStatCard
            title="Avg Response Time (Min)"
            value={data ? data.avgResponseTimeMin : '-'}
            icon={Clock}
            trend={-15}
            trendLabel="VS LAST MONTH"
            inverseTrend={true} // lower is better
          />
          <KPIStatCard
            title="Avg Confidence Score"
            value={data ? `${data.avgConfidence}%` : '-'}
            icon={Radio}
            trend={5}
            trendLabel="VS LAST MONTH"
          />
        </div>

        {/* charts ROW 1 */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2">
             <AreaChartWidget
               title="Trend: Alerts vs Matches"
               data={data?.weeklyTrend || []}
               dataKey="alerts"
               xAxisKey="day"
               color="#22d3ee"
               loading={loading}
             />
          </div>
          <div>
             <PieChartWidget
               title="Pipeline Case Distribution"
               data={data?.statusDistribution || []}
               loading={loading}
             />
          </div>
        </div>

        {/* charts ROW 2 */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <BarChartWidget
             title="Top Active Precincts (Workload)"
             data={data?.stationWorkload || []}
             dataKey="activeCases"
             xAxisKey="name"
             color="#3b82f6"
             loading={loading}
          />
          <BarChartWidget
             title="Highest Activity Camera Zones"
             data={data?.cameraActivity || []}
             dataKey="alerts"
             xAxisKey="name"
             color="#a855f7"
             loading={loading}
          />
        </div>

      </div>
    </AdminDashboardLayout>
  );
}
