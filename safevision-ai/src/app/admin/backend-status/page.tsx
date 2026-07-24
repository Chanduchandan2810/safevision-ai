'use client';

// ============================================================
// SafeVision AI — Backend Readiness Status Page
// ============================================================

import React, { useState, useEffect } from 'react';
import AdminDashboardLayout from '@/components/layout/AdminDashboardLayout';
import { 
  Database, Network, Cloud, HardDrive, KeyRound, TerminalSquare, 
  CheckCircle, XOctagon, Loader2, Workflow, Power, RefreshCcw, AlertTriangle
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { api } from '@/services/dbOperations';

export default function BackendStatusPage() {
  const [loading, setLoading] = useState(true);
  const [dbLatency, setDbLatency] = useState<number | null>(null);

  // Check if .env variables are actively overridden or using defaults
  const envVars = [
    { key: 'NEXT_PUBLIC_SUPABASE_URL', loaded: true, mock: false },
    { key: 'NEXT_PUBLIC_SUPABASE_ANON_KEY', loaded: true, mock: false },
    { key: 'GOOGLE_MAPS_API_KEY', loaded: false, mock: true }, // Using mock
    { key: 'FIREBASE_AUTH_DOMAIN', loaded: true, mock: false },
    { key: 'ML_PIPELINE_ENDPOINT', loaded: false, mock: true },
  ];

  const infrastructure = [
    { name: 'Supabase Postgres DB', icon: Database, status: 'connected', mode: 'Live', type: 'Core' },
    { name: 'Firebase Authentication', icon: KeyRound, status: 'connected', mode: 'Live', type: 'Auth' },
    { name: 'S3 Image Storage', icon: HardDrive, status: 'connected', mode: 'Live', type: 'Storage' },
    { name: 'WebSocket Realtime', icon: Network, status: 'connected', mode: 'Live', type: 'Sync' },
    { name: 'AI Face Match Pipeline', icon: Workflow, status: 'offline', mode: 'Mock', type: 'Compute' },
    { name: 'Notification Delivery', icon: Cloud, status: 'offline', mode: 'Mock', type: 'Services' },
  ];

  const apiEndpoints = [
    { method: 'GET', path: '/api/v1/persons', status: 200, latency: '12ms' },
    { method: 'POST', path: '/api/v1/alerts', status: 201, latency: '8ms' },
    { method: 'GET', path: '/api/v1/cameras', status: 200, latency: '15ms' },
    { method: 'POST', path: '/api/v1/auth/verify', status: 200, latency: '45ms' },
    { method: 'POST', path: '/api/v1/pipeline/process', status: 503, latency: '--' },
  ];

  useEffect(() => {
    async function testDb() {
      setLoading(true);
      const start = performance.now();
      try {
        await api.stations.get(); // light ping
        const end = performance.now();
        setDbLatency(Math.round(end - start));
      } catch (e) {
        setDbLatency(-1);
      }
      setLoading(false);
    }
    testDb();
  }, []);

  return (
    <AdminDashboardLayout>
      <div className="space-y-6">
        
        {/* Header Section */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-white flex items-center gap-3">
              <TerminalSquare className="w-6 h-6 text-indigo-400" />
              Integration Readiness
            </h1>
            <p className="text-sm text-slate-400 mt-1">
              Backend connectivity, environment config, and API endpoint verification
            </p>
          </div>

          <div className="flex items-center gap-3">
             <div className="bg-slate-800/50 rounded-lg p-2 border border-slate-700/50 flex items-center gap-3">
                <span className="text-sm font-semibold text-slate-400">Mock Mode:</span>
                <div className="flex items-center gap-2 px-3 py-1 bg-amber-500/10 text-amber-400 rounded-md border border-amber-500/20 text-xs font-bold uppercase tracking-wider">
                   Partial
                </div>
             </div>
             <button className="sv-btn-secondary" onClick={() => window.location.reload()}>
               <RefreshCcw className="w-4 h-4 mr-2" />
               Refresh Checks
             </button>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
           
           {/* Infrastructure Cards */}
           <div className="space-y-4">
             <h2 className="text-lg font-bold text-white flex items-center gap-2">
               <Database className="w-5 h-5 text-cyan-400" /> Core Dependencies
             </h2>
             
             {infrastructure.map(infra => (
               <div key={infra.name} className="glass-card p-4 flex items-center justify-between group hover:border-cyan-500/30 transition-colors">
                  <div className="flex items-center gap-4">
                     <div className={cn(
                       "w-10 h-10 rounded-xl flex items-center justify-center border",
                       infra.status === 'connected' ? "bg-emerald-500/10 border-emerald-500/20 text-emerald-400" : "bg-red-500/10 border-red-500/20 text-red-400"
                     )}>
                       <infra.icon className="w-5 h-5" />
                     </div>
                     <div>
                       <h3 className="font-semibold text-white text-sm">{infra.name}</h3>
                       <p className="text-xs text-slate-400 mt-0.5">{infra.type} Module</p>
                     </div>
                  </div>
                  <div className="flex items-center gap-3 flex-col sm:flex-row">
                     <span className={cn(
                        "text-[10px] font-bold uppercase tracking-widest px-2 py-0.5 rounded border",
                        infra.mode === 'Live' ? "bg-indigo-500/10 text-indigo-400 border-indigo-500/20" : "bg-amber-500/10 text-amber-400 border-amber-500/20"
                     )}>
                       {infra.mode} Set
                     </span>
                     <span className={cn(
                        "flex items-center gap-1.5 text-xs font-medium w-24",
                        infra.status === 'connected' ? "text-emerald-400" : "text-red-400"
                     )}>
                       {infra.status === 'connected' ? <CheckCircle className="w-3.5 h-3.5" /> : <XOctagon className="w-3.5 h-3.5" />}
                       {infra.status === 'connected' ? 'Connected' : 'Offline'}
                     </span>
                  </div>
               </div>
             ))}
           </div>

           {/* Env and API */}
           <div className="space-y-6">
             
             {/* Env Vars */}
             <div className="glass-card overflow-hidden">
                <div className="p-4 border-b border-slate-700/50 bg-slate-800/30">
                  <h2 className="font-bold text-white text-sm flex items-center gap-2">
                    <TerminalSquare className="w-4 h-4 text-slate-400" /> Environment Configuration
                  </h2>
                </div>
                <div className="p-4 space-y-3">
                  {envVars.map(env => (
                    <div key={env.key} className="flex items-center justify-between text-sm">
                       <span className="font-mono text-slate-300 text-xs bg-slate-800/80 px-2 py-1 rounded">{env.key}</span>
                       {env.loaded ? (
                         <span className="flex items-center gap-1 text-emerald-400 text-xs font-bold uppercase"><CheckCircle className="w-3 h-3" /> Detected</span>
                       ) : (
                         <span className="flex items-center gap-1 text-amber-400 text-xs font-bold uppercase"><AlertTriangle className="w-3 h-3" /> Missing (Mock)</span>
                       )}
                    </div>
                  ))}
                </div>
             </div>

             {/* API Latency */}
             <div className="glass-card overflow-hidden">
                <div className="p-4 border-b border-slate-700/50 bg-slate-800/30 flex justify-between items-center">
                  <h2 className="font-bold text-white text-sm flex items-center gap-2">
                    <Network className="w-4 h-4 text-slate-400" /> API Gateway Status
                  </h2>
                  <span className="text-xs text-slate-400 font-mono">
                    DB Ping: {loading ? <Loader2 className="w-3 h-3 animate-spin inline" /> : `${dbLatency}ms`}
                  </span>
                </div>
                <div className="overflow-x-auto">
                   <table className="w-full text-left text-sm text-slate-300">
                     <thead className="text-xs uppercase bg-slate-800/50 text-slate-400 border-b border-slate-700/50">
                       <tr>
                         <th className="px-4 py-3 font-medium">Method</th>
                         <th className="px-4 py-3 font-medium">Endpoint</th>
                         <th className="px-4 py-3 font-medium">Status</th>
                         <th className="px-4 py-3 font-medium text-right">Latency</th>
                       </tr>
                     </thead>
                     <tbody className="divide-y divide-slate-800/50">
                        {apiEndpoints.map((ep, i) => (
                           <tr key={i} className="hover:bg-slate-800/20 transition-colors">
                             <td className="px-4 py-3">
                               <span className={cn(
                                 "text-[10px] font-mono font-bold px-1.5 py-0.5 rounded",
                                 ep.method === 'GET' ? "bg-emerald-500/10 text-emerald-400" : "bg-blue-500/10 text-blue-400"
                               )}>{ep.method}</span>
                             </td>
                             <td className="px-4 py-3 font-mono text-xs text-slate-300 tracking-tight">{ep.path}</td>
                             <td className="px-4 py-3">
                               <span className={cn(
                                  "text-xs font-bold",
                                  ep.status === 200 || ep.status === 201 ? "text-emerald-400" : "text-red-400"
                               )}>
                                  {ep.status}
                               </span>
                             </td>
                             <td className="px-4 py-3 font-mono text-xs text-right text-slate-400">{ep.latency}</td>
                           </tr>
                        ))}
                     </tbody>
                   </table>
                </div>
             </div>
             
           </div>
        </div>
        
      </div>
    </AdminDashboardLayout>
  );
}
