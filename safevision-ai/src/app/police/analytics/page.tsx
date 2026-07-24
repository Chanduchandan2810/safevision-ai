'use client';

// ============================================================
// SafeVision AI — Police Analytics Dashboard
// ============================================================

import React, { useEffect, useState } from 'react';
import PoliceDashboardLayout from '@/components/layout/PoliceDashboardLayout';
import { 
  ShieldAlert, CheckCircle2, AlertTriangle, Users, FileText, 
  MapPin, Clock, BarChart4, Download
} from 'lucide-react';
import { analyticsService } from '@/services/analytics/analyticsService';
import KPIStatCard from '@/components/analytics/KPIStatCard';
import AreaChartWidget from '@/components/analytics/AreaChartWidget';
import BarChartWidget from '@/components/analytics/BarChartWidget';

export default function PoliceAnalyticsPage() {
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [timeRange, setTimeRange] = useState('30D');

  useEffect(() => {
    async function fetchAnalytics() {
      setLoading(true);
      // Mock precinct ID for now (e.g., PS-001)
      const metrics = await analyticsService.getPrecinctAnalytics('ps-001');
      setData(metrics);
      setLoading(false);
    }
    fetchAnalytics();
  }, [timeRange]);

  return (
    <PoliceDashboardLayout>
      <div className="space-y-6">
        
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-white flex items-center gap-3">
              <BarChart4 className="w-6 h-6 text-cyan-400" />
              Precinct Analytics
            </h1>
            <p className="text-sm text-slate-400 mt-1">
              Localized case metrics and active operational hotzones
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
              Export Intel
            </button>
          </div>
        </div>

        {/* Top KPI Cards ROW 1 */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          <KPIStatCard
            title="Assigned Active Cases"
            value={data ? data.activeCases : '-'}
            icon={Users}
            trend={12.4}
            trendLabel="VS LAST MONTH"
            inverseTrend={true}
          />
          <KPIStatCard
            title="Resolved Loc. Cases"
            value={data ? data.resolvedCases : '-'}
            icon={CheckCircle2}
            trend={8.1}
            trendLabel="VS LAST MONTH"
          />
          <KPIStatCard
            title="Active System Alerts"
            value={data ? data.precinctAlerts : '-'}
            icon={ShieldAlert}
            trend={-4.4}
            trendLabel="VS LAST WEEK"
            inverseTrend={true}
          />
          <KPIStatCard
            title="Local Response Time"
            value={data ? `${data.avgResponseTimeMin}m` : '-'}
            icon={Clock}
            trend={-12.0}
            trendLabel="VS LAST MONTH"
            inverseTrend={true}
          />
        </div>

        {/* charts ROW 1 */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2">
             <AreaChartWidget
               title="Active Threat / Alert Trend"
               data={data?.localTrend || []}
               dataKey="alerts"
               xAxisKey="day"
               color="#f43f5e" 
               loading={loading}
             />
          </div>
          <div>
             <div className="glass-card p-6 h-full border-emerald-500/20">
               <h3 className="text-sm font-semibold text-slate-400 uppercase tracking-wider mb-8">Capacity Score</h3>
               <div className="flex flex-col items-center justify-center">
                  <div className="relative w-40 h-40 flex items-center justify-center rounded-full border-8 border-slate-800">
                    <div className="absolute inset-0 rounded-full border-8 border-emerald-500 opacity-80" style={{ clipPath: 'polygon(0 0, 100% 0, 100% 100%, 0 100%)' }}></div>
                    <div className="text-4xl font-black text-white">{data?.stationScore || 0}%</div>
                  </div>
                  <p className="mt-8 text-center text-slate-400 max-w-[200px] text-sm">
                    Station operations are running at peak efficiency with minimal backlog.
                  </p>
               </div>
             </div>
          </div>
        </div>

        {/* charts ROW 2 */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <BarChartWidget
             title="Precinct Sighting Hotzones"
             data={data?.hotzones || []}
             dataKey="sightings"
             xAxisKey="name"
             color="#eab308"
             loading={loading}
          />
          
          <div className="glass-card p-5">
            <h3 className="text-sm font-semibold text-amber-400 uppercase tracking-wider mb-6 flex items-center gap-2">
              <AlertTriangle className="w-4 h-4" /> Pending Action Items
            </h3>
            
            <div className="space-y-4">
               {loading ? (
                 <p className="text-slate-500 text-center py-6 animate-pulse">Scanning...</p>
               ) : (
                 <>
                   <div className="bg-slate-800/50 p-4 rounded-xl border border-slate-700/50 flex justify-between items-center bg-gradient-to-r from-red-500/10 to-transparent">
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-full bg-red-500/20 flex items-center justify-center">
                          <ShieldAlert className="w-5 h-5 text-red-500" />
                        </div>
                        <div>
                           <p className="text-sm font-medium text-white">Unverified AI Matches</p>
                           <p className="text-xs text-slate-400">Requires manual confirmation</p>
                        </div>
                      </div>
                      <span className="text-xl font-bold text-red-400">{data?.needs_reviewPersons || 0}</span>
                   </div>
                   
                   <div className="bg-slate-800/50 p-4 rounded-xl border border-slate-700/50 flex justify-between items-center">
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-full bg-amber-500/20 flex items-center justify-center">
                          <FileText className="w-5 h-5 text-amber-500" />
                        </div>
                        <div>
                           <p className="text-sm font-medium text-white">New Public Reports</p>
                           <p className="text-xs text-slate-400">Submitted today</p>
                        </div>
                      </div>
                      <span className="text-xl font-bold text-amber-400">14</span>
                   </div>
                 </>
               )}
            </div>
          </div>
        </div>
      </div>
    </PoliceDashboardLayout>
  );
}
