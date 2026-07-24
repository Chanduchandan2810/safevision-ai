'use client';

// ============================================================
// SafeVision AI — Admin Station Requests
// ============================================================

import React, { useState, useEffect } from 'react';
import AdminDashboardLayout from '@/components/layout/AdminDashboardLayout';
import { api } from '@/services/dbOperations';
import { PoliceStation } from '@/types/database.types';
import { Building2, Check, X, MapPin, Phone, Mail, User, Clock, AlertTriangle } from 'lucide-react';
import { cn, formatDate } from '@/lib/utils';
import StatusBadge from '@/components/shared/StatusBadge';
import { useMultiTableRealtime } from '@/hooks/useRealtimeSubscription';

export default function AdminStationRequests() {
  const [stations, setStations] = useState<PoliceStation[]>([]);
  const [loading, setLoading] = useState(true);
  const [processingId, setProcessingId] = useState<string | null>(null);

  useEffect(() => {
    fetchStations();
  }, []);

  useMultiTableRealtime(['police_stations', 'users'], () => {
    fetchStations();
  });

  const fetchStations = async () => {
    setLoading(true);
    try {
      const { data } = await api.stations.get();
      if (data) setStations(data);
    } catch (err) {
      console.error('Failed to fetch stations:', err);
    } finally {
      setLoading(false);
    }
  };

  const pendingStations = stations.filter(s => s.approval_status === 'pending');
  const pastRequests = stations.filter(s => s.approval_status !== 'pending')
    .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());

  const handleAction = async (id: string, action: 'approved' | 'rejected' | 'pending') => {
    setProcessingId(id);
    try {
      // Import auth to get token (need to grab it from firebase auth)
      const { auth } = await import('@/lib/firebase');
      const token = await auth?.currentUser?.getIdToken();
      
      const apiUrl = process.env.NEXT_PUBLIC_API_BASE_URL || 'http://localhost:8000';
      const res = await fetch(`${apiUrl}/api/v1/admin/stations/${id}/status`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({ approval_status: action })
      });

      if (!res.ok) {
        const errText = await res.text();
        throw new Error(errText);
      }

      // Update local state
      setStations(prev => prev.map(s => s.id === id ? { ...s, approval_status: action } : s));
    } catch (err) {
      console.error('Failed to update station:', err);
      alert('Operation failed. Please try again.');
    } finally {
      setProcessingId(null);
    }
  };

  return (
    <AdminDashboardLayout>
      <div className="space-y-8 animate-fade-in">
        
        {/* Header */}
        <div>
          <h1 className="text-2xl font-bold text-white tracking-tight flex items-center gap-3">
            <Building2 className="w-6 h-6 text-purple-400" />
            Station Registration Requests
          </h1>
          <p className="text-sm text-slate-400 mt-1">Review and approve access to the police surveillance grid.</p>
        </div>

        {/* Pending Requests */}
        <section>
          <h2 className="text-lg font-semibold text-white mb-4 flex items-center gap-2">
            <Clock className="w-5 h-5 text-amber-500" />
            Pending Approval ({pendingStations.length})
          </h2>
          
          {pendingStations.length > 0 ? (
            <div className="space-y-4">
              {pendingStations.map((station) => (
                <div key={station.id} className="bg-[#111827]/80 backdrop-blur-xl border border-amber-500/20 rounded-2xl p-6 shadow-lg shadow-amber-500/5">
                  <div className="flex flex-col lg:flex-row justify-between gap-6">
                    
                    {/* Info */}
                    <div className="space-y-4 flex-1">
                      <div className="flex items-start justify-between">
                        <div>
                          <h3 className="text-xl font-bold text-white mb-1">{station.station_name}</h3>
                          <div className="flex items-center gap-3 text-sm">
                            <span className="text-cyan-400 font-mono px-2 py-0.5 rounded bg-cyan-500/10 border border-cyan-500/20">{station.id}</span>
                            <span className="text-slate-400 text-xs">Requested on {formatDate(station.created_at)}</span>
                          </div>
                        </div>
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2 border-t border-white/5">
                        <div className="space-y-2">
                           <div className="flex items-start gap-2 text-sm text-slate-300">
                             <User className="w-4 h-4 text-purple-400 shrink-0 mt-0.5" />
                             <div>
                               <span className="block text-xs uppercase tracking-wider text-slate-500 font-semibold mb-0.5">Officer In Charge</span>
                               {station.officer_name}
                             </div>
                           </div>
                           <div className="flex items-start gap-2 text-sm text-slate-300">
                             <MapPin className="w-4 h-4 text-purple-400 shrink-0 mt-0.5" />
                             <div>
                               <span className="block text-xs uppercase tracking-wider text-slate-500 font-semibold mb-0.5">Location</span>
                               {station.address}, {station.district}, {station.state}
                             </div>
                           </div>
                        </div>
                        <div className="space-y-2">
                           <div className="flex items-center gap-2 text-sm text-slate-300">
                             <Mail className="w-4 h-4 text-emerald-400 shrink-0" />
                             <span className="font-mono">{station.email}</span>
                           </div>
                           <div className="flex items-center gap-2 text-sm text-slate-300">
                             <Phone className="w-4 h-4 text-emerald-400 shrink-0" />
                             <span className="font-mono">{station.phone}</span>
                           </div>
                        </div>
                      </div>
                    </div>

                    {/* Actions */}
                    <div className="flex lg:flex-col gap-3 shrink-0 pt-4 lg:pt-0 border-t lg:border-t-0 lg:border-l border-white/5 lg:pl-6 justify-center">
                      <button 
                        onClick={() => handleAction(station.id, 'approved')}
                        disabled={processingId === station.id}
                        className="flex-1 lg:flex-none flex items-center justify-center gap-2 bg-emerald-500/10 hover:bg-emerald-500/20 border border-emerald-500/30 text-emerald-400 px-6 py-3 rounded-xl font-semibold transition-all shadow-[0_0_15px_rgba(16,185,129,0.1)] hover:shadow-[0_0_20px_rgba(16,185,129,0.2)] disabled:opacity-50"
                      >
                        <Check className="w-5 h-5" />
                        Approve
                      </button>
                      <button 
                        onClick={() => handleAction(station.id, 'rejected')}
                        disabled={processingId === station.id}
                        className="flex-1 lg:flex-none flex items-center justify-center gap-2 bg-red-500/10 hover:bg-red-500/20 border border-red-500/30 text-red-400 px-6 py-3 rounded-xl font-semibold transition-all hover:shadow-[0_0_15px_rgba(239,68,68,0.2)] disabled:opacity-50"
                      >
                        <X className="w-5 h-5" />
                        Reject
                      </button>
                    </div>

                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="bg-[#111827]/50 border border-white/5 rounded-2xl p-10 text-center">
              <Check className="w-12 h-12 text-slate-600 mx-auto mb-3" />
              <h3 className="text-lg font-semibold text-white mb-1">All Caught Up</h3>
              <p className="text-slate-400">There are no pending station requests at this time.</p>
            </div>
          )}
        </section>

        {/* History */}
        <section className="pt-8">
          <h2 className="text-lg font-semibold text-white mb-4 flex items-center gap-2">
            <Building2 className="w-5 h-5 text-slate-400" />
            Recent History
          </h2>
          <div className="bg-[#111827]/80 backdrop-blur-xl border border-white/5 rounded-2xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm text-slate-300">
                <thead className="bg-[#0c1222] text-slate-500 uppercase text-xs font-semibold tracking-wider">
                  <tr>
                    <th className="px-6 py-4">Station</th>
                    <th className="px-6 py-4">Location</th>
                    <th className="px-6 py-4">Officer / Contact</th>
                    <th className="px-6 py-4">Submitted</th>
                    <th className="px-6 py-4 min-w-[180px]">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5">
                  {pastRequests.map((station) => (
                    <tr key={station.id} className="hover:bg-white/[0.02] transition-colors">
                      <td className="px-6 py-4 whitespace-nowrap">
                        <div className="font-semibold text-white">{station.station_name}</div>
                        <div className="text-xs text-slate-500 font-mono mt-1">{station.id}</div>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-slate-400">
                        {station.district}, {station.state}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <div>{station.officer_name}</div>
                        <div className="text-xs text-slate-500 mt-1">{station.email}</div>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-slate-400">
                        {formatDate(station.created_at)}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap min-w-[180px]">
                        <div className="flex items-center gap-3">
                          <StatusBadge status={station.approval_status} />
                          {String(station.approval_status).trim().toLowerCase() === 'rejected' && (
                            <button
                              onClick={() => handleAction(station.id, 'pending')}
                              disabled={processingId === station.id}
                              className="text-xs px-3 py-1.5 bg-amber-500/10 text-amber-400 border border-amber-500/30 rounded-lg hover:bg-amber-500/20 transition-colors shadow-[0_0_10px_rgba(245,158,11,0.1)] hover:shadow-[0_0_15px_rgba(245,158,11,0.2)] disabled:opacity-50"
                            >
                              Restore
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {pastRequests.length === 0 && (
                <div className="text-center py-8 text-slate-500">No history available</div>
              )}
            </div>
          </div>
        </section>

      </div>
    </AdminDashboardLayout>
  );
}
