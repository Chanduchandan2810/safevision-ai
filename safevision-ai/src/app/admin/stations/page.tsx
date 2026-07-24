'use client';

// ============================================================
// SafeVision AI — Admin Police Stations Directory
// ============================================================

import React, { useState, useEffect } from 'react';
import AdminDashboardLayout from '@/components/layout/AdminDashboardLayout';
import { api } from '@/services/dbOperations';
import type { PoliceStation } from '@/types/database.types';
import PoliceMap from '@/components/maps/PoliceMap';
import { Building2, MapPin, Phone, Mail, User, Shield, Search, Loader2 } from 'lucide-react';
import { cn, formatDate } from '@/lib/utils';
import StatusBadge from '@/components/shared/StatusBadge';
import { useRealtimeSubscription } from '@/hooks/useRealtimeSubscription';

export default function AdminStations() {
  const [search, setSearch] = useState('');
  const [stations, setStations] = useState<PoliceStation[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    setLoading(true);
    const res = await api.stations.get();
    setStations(res.data || []);
    setLoading(false);
  };

  useRealtimeSubscription('police_stations', () => {
    loadData();
  });
  
  const filteredStations = stations.filter((s) => {
    const matchesSearch = s.station_name.toLowerCase().includes(search.toLowerCase()) || 
                          s.district.toLowerCase().includes(search.toLowerCase()) ||
                          s.id.toLowerCase().includes(search.toLowerCase());
    return s.approval_status === 'approved' && matchesSearch;
  });

  return (
    <AdminDashboardLayout>
      <div className="space-y-6 animate-fade-in">
        
        {/* Header */}
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-end gap-4">
          <div>
            <h1 className="text-2xl font-bold text-white tracking-tight flex items-center gap-3">
              <Building2 className="w-6 h-6 text-purple-400" />
              Connected Stations Directory
            </h1>
            <p className="text-sm text-slate-400 mt-1">Manage active police stations across the surveillance grid.</p>
          </div>
          <div className="relative group w-full sm:w-72 mt-2 sm:mt-0">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500 group-focus-within:text-purple-400 transition-colors" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by name, ID, or district..."
              className="w-full bg-[#111827] border border-white/10 rounded-xl pl-9 pr-4 py-2 text-white placeholder:text-slate-500 focus:outline-none focus:border-purple-500/50 focus:ring-1 focus:ring-purple-500/50 transition-all text-sm"
            />
          </div>
        </div>

        {loading ? (
          <div className="flex flex-col items-center justify-center py-20 text-purple-500">
            <Loader2 className="w-10 h-10 animate-spin mb-4" />
            <p className="text-slate-400 font-medium">Loading stations...</p>
          </div>
        ) : (
          <>
            {/* Tactical Map View */}
            <div className="bg-[#1a2340]/40 border border-white/5 rounded-2xl p-6 backdrop-blur-md mb-6">
              <h2 className="text-lg font-bold text-white mb-4 flex items-center gap-2">
                <MapPin className="w-5 h-5 text-purple-400" /> Jurisdictional Topology
              </h2>
              <div className="w-full h-[400px]">
                 {filteredStations.length > 0 ? (
                    <PoliceMap stations={filteredStations} className="w-full h-full" />
                 ) : (
                    <div className="w-full h-full bg-[#0a0f18] flex items-center justify-center border border-slate-800 rounded-xl">
                        <p className="text-slate-500 font-mono text-xs uppercase">No stations visible</p>
                    </div>
                 )}
              </div>
            </div>

            {/* Stations Grid */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {filteredStations.map((station) => (
                <div key={station.id} className="bg-[#111827]/80 backdrop-blur-xl border border-white/5 rounded-2xl p-6 shadow-xl hover:border-purple-500/30 transition-all group duration-300">
                  <div className="flex justify-between items-start mb-4">
                    <div className="flex items-center gap-3">
                      <div className="w-12 h-12 bg-purple-500/10 border border-purple-500/20 rounded-xl flex items-center justify-center">
                        <Shield className="w-6 h-6 text-purple-400" />
                      </div>
                      <div>
                        <h3 className="text-lg font-bold text-white">{station.station_name}</h3>
                        <div className="flex items-center gap-2 mt-0.5">
                          <span className="text-purple-400 text-xs font-mono px-2 py-0.5 rounded bg-purple-500/10 border border-purple-500/20">{station.id}</span>
                          <span className="text-slate-500 text-xs">Joined {formatDate(station.created_at)}</span>
                        </div>
                      </div>
                </div>
                <StatusBadge status="active" />
              </div>

                  <div className="grid grid-cols-2 gap-y-4 gap-x-2 border-y border-white/5 py-4 my-4">
                    <div className="space-y-1">
                       <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-500 flex items-center gap-1.5"><User className="w-3 h-3" /> Officer In Charge</div>
                       <div className="text-sm text-slate-300">{station.officer_name}</div>
                    </div>
                    <div className="space-y-1">
                       <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-500 flex items-center gap-1.5"><MapPin className="w-3 h-3" /> Location</div>
                       <div className="text-sm text-slate-300 truncate" title={station.address}>{station.district}, {station.state}</div>
                    </div>
                    <div className="space-y-1">
                       <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-500 flex items-center gap-1.5"><Phone className="w-3 h-3" /> Secure Comms</div>
                       <div className="text-sm font-mono text-cyan-400">{station.phone}</div>
                    </div>
                    <div className="space-y-1">
                       <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-500 flex items-center gap-1.5"><Mail className="w-3 h-3" /> Node Email</div>
                       <div className="text-sm font-mono text-slate-300 truncate" title={station.email}>{station.email}</div>
                    </div>
                  </div>

                  <div className="flex items-center justify-between text-sm">
                     <div className="flex items-center gap-4 text-slate-400">
                        <div>Capacity Score: <span className="font-bold text-emerald-400">{station.performance_score}%</span></div>
                     </div>
                     <a href={`/admin/stations/${station.id}`} className="text-purple-400 hover:text-purple-300 font-medium transition-colors text-sm">Manage Station →</a>
                  </div>
                </div>
              ))}
            </div>

            {filteredStations.length === 0 && (
              <div className="bg-[#111827]/50 border border-white/5 rounded-2xl p-16 text-center">
                 <Building2 className="w-16 h-16 text-slate-600 mx-auto mb-4 opacity-50" />
                 <h3 className="text-xl font-bold text-white mb-2">No Stations Found</h3>
                 <p className="text-slate-400 max-w-sm mx-auto">No approved stations match your search query.</p>
              </div>
            )}
          </>
        )}

      </div>
    </AdminDashboardLayout>
  );
}
