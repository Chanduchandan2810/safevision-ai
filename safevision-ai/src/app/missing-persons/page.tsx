'use client';

// ============================================================
// SafeVision AI — Public Missing Persons Gallery
// ============================================================

import React, { useState, useEffect } from 'react';
import { useSearchParams } from 'next/navigation';
import PublicLayout from '@/components/layout/PublicLayout';
import PersonCard from '@/components/public/PersonCard';
import { api } from '@/services/dbOperations';
import { MissingPerson, PoliceStation } from '@/types/database.types';
import { Search, Filter, X, Loader2 } from 'lucide-react';
import { cn } from '@/lib/utils';

import { Suspense } from 'react';

function MissingPersonsContent() {
  const searchParams = useSearchParams();
  const queryParam = searchParams.get('q') || '';
  
  const [search, setSearch] = useState(queryParam);
  const [activeFilters, setActiveFilters] = useState({
    status: 'all',
    city: 'all',
    gender: 'all',
    stationId: 'all',
  });
  
  const [showFilters, setShowFilters] = useState(false);
  const [loading, setLoading] = useState(true);
  const [persons, setPersons] = useState<MissingPerson[]>([]);
  const [stations, setStations] = useState<PoliceStation[]>([]);

  useEffect(() => {
    async function loadData() {
      setLoading(true);
      const [personsRes, stationsRes] = await Promise.all([
        api.missingPersons.get(),
        api.stations.get()
      ]);
      setPersons(personsRes.data || []);
      setStations(stationsRes.data || []);
      setLoading(false);
    }
    loadData();
  }, []);

  // Filter persons using standard array filter
  const filteredPersons = persons.filter(person => {
    // Text search
    const matchesSearch = search === '' || 
      person.full_name.toLowerCase().includes(search.toLowerCase()) ||
      person.last_seen_location.toLowerCase().includes(search.toLowerCase()) ||
      person.description.toLowerCase().includes(search.toLowerCase());

    // Category filters
    const matchesStatus = activeFilters.status === 'all' || person.status === activeFilters.status;
    const matchesGender = activeFilters.gender === 'all' || person.gender.toLowerCase() === activeFilters.gender;
    const matchesStation = activeFilters.stationId === 'all' || person.police_station_id === activeFilters.stationId;

    return matchesSearch && matchesStatus && matchesGender && matchesStation;
  });

  const clearFilters = () => {
    setActiveFilters({
      status: 'all',
      city: 'all', // Keeping state property to not break hook, ignoring in filter
      gender: 'all',
      stationId: 'all',
    });
    setSearch('');
  };

  const hasActiveFilters = search !== '' || Object.values(activeFilters).some(v => v !== 'all');

  return (
    <PublicLayout>
      <div className="bg-[#0f1729] min-h-screen pt-8 pb-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          
          {/* Header & Search */}
          <div className="mb-10 animate-fade-in">
            <h1 className="text-3xl md:text-4xl font-bold text-white mb-4 tracking-tight">Missing Persons Database</h1>
            <p className="text-slate-400 max-w-2xl mb-8">
              Browse the public registry of missing persons. You can help return them safely to their 
              families by keeping an eye out and submitting sightings.
            </p>

            <div className="flex flex-col md:flex-row gap-4">
              <div className="relative flex-1 group">
                <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-500 group-focus-within:text-cyan-400 transition-colors" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search by name, location, describing features..."
                  className="w-full bg-[#1a2340]/60 border border-white/10 rounded-xl pl-12 pr-4 py-3.5 text-white placeholder:text-slate-500 focus:outline-none focus:border-cyan-500/50 focus:ring-1 focus:ring-cyan-500/50 focus:bg-[#1a2340] transition-all"
                />
              </div>
              <button
                onClick={() => setShowFilters(!showFilters)}
                className={cn(
                  "flex items-center gap-2 px-6 py-3.5 rounded-xl border font-medium transition-all",
                  showFilters || Object.values(activeFilters).some(v => v !== 'all')
                    ? "bg-cyan-500/10 border-cyan-500/30 text-cyan-400"
                    : "bg-[#1a2340]/60 border-white/10 text-slate-300 hover:bg-[#1a2340] hover:text-white"
                )}
              >
                <Filter className="w-5 h-5" />
                Filters
                {Object.values(activeFilters).filter(v => v !== 'all').length > 0 && (
                  <span className="ml-1 w-5 h-5 rounded-full bg-cyan-500 text-white text-xs flex items-center justify-center">
                    {Object.values(activeFilters).filter(v => v !== 'all').length}
                  </span>
                )}
              </button>
            </div>

            {/* Expandable Filters */}
            <div className={cn(
              "grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 transition-all duration-300 overflow-hidden",
              showFilters ? "mt-4 max-h-96 opacity-100" : "max-h-0 opacity-0"
            )}>
              {/* Status */}
              <div>
                <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wider mb-2">Status</label>
                <select
                  value={activeFilters.status}
                  onChange={(e) => setActiveFilters({...activeFilters, status: e.target.value})}
                  className="w-full bg-[#1a2340]/60 border border-white/10 rounded-lg px-4 py-2.5 text-slate-300 focus:border-cyan-500/50 outline-none hover:bg-[#1a2340]"
                >
                  <option value="all">All Statuses</option>
                  <option value="active">Active (Missing)</option>
                  <option value="found">Found (Safe)</option>
                  <option value="resolved">Resolved (Closed)</option>
                </select>
              </div>

              {/* City Filter Removed - Field not in schema */}

              {/* Gender */}
              <div>
                <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wider mb-2">Gender</label>
                <select
                  value={activeFilters.gender}
                  onChange={(e) => setActiveFilters({...activeFilters, gender: e.target.value})}
                  className="w-full bg-[#1a2340]/60 border border-white/10 rounded-lg px-4 py-2.5 text-slate-300 focus:border-cyan-500/50 outline-none hover:bg-[#1a2340]"
                >
                  <option value="all">Any Gender</option>
                  <option value="male">Male</option>
                  <option value="female">Female</option>
                  <option value="other">Other</option>
                </select>
              </div>

              {/* Handling Station */}
              <div>
                <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wider mb-2">Police Station</label>
                <select
                  value={activeFilters.stationId}
                  onChange={(e) => setActiveFilters({...activeFilters, stationId: e.target.value})}
                  className="w-full bg-[#1a2340]/60 border border-white/10 rounded-lg px-4 py-2.5 text-slate-300 focus:border-cyan-500/50 outline-none hover:bg-[#1a2340] truncate"
                >
                  <option value="all">All Stations</option>
                  {stations.filter(s => s.approval_status === 'approved').map(st => (
                    <option key={st.id} value={st.id}>{st.station_name}</option>
                  ))}
                </select>
              </div>
            </div>

            {/* Active Filters Summary */}
            {hasActiveFilters && (
              <div className="flex items-center gap-3 mt-6 pt-4 border-t border-white/5 flex-wrap">
                <span className="text-sm text-slate-400">{filteredPersons.length} results found</span>
                <div className="w-1 h-1 rounded-full bg-white/20"></div>
                <button 
                  onClick={clearFilters}
                  className="text-sm text-red-400 hover:text-red-300 flex items-center gap-1 transition-colors"
                >
                  <X className="w-4 h-4" /> Clear all filters
                </button>
              </div>
            )}
          </div>

          {/* Results Grid */}
          {loading ? (
            <div className="flex flex-col items-center justify-center py-20 text-cyan-500">
              <Loader2 className="w-10 h-10 animate-spin mb-4" />
              <p className="text-slate-400 font-medium">Loading missing persons database...</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
              {filteredPersons.map((person, i) => (
                <PersonCard key={person.id} person={person} delay={i} />
              ))}
            </div>
          )}

          {!loading && filteredPersons.length === 0 && (
            <div className="text-center py-20 px-4 bg-[#1a2340]/30 border border-white/5 rounded-2xl">
              <div className="w-16 h-16 rounded-full bg-slate-800 flex items-center justify-center mx-auto mb-4 border border-white/5">
                <Search className="w-8 h-8 text-slate-500" />
              </div>
              <h3 className="text-xl font-bold text-white mb-2">No missing persons found</h3>
              <p className="text-slate-400 mb-6 max-w-md mx-auto">
                No active records match your current search and filter criteria. Try broadening your terms or clear filters.
              </p>
              <button 
                onClick={clearFilters}
                className="bg-cyan-500 hover:bg-cyan-400 text-white px-6 py-2 rounded-lg font-medium transition-colors"
              >
                Reset Search
              </button>
            </div>
          )}

        </div>
      </div>
    </PublicLayout>
  );
}

export default function PublicMissingPersonsPage() {
  return (
    <Suspense fallback={<div className="flex items-center justify-center min-h-screen bg-[#0a0f1c]"><div className="animate-spin rounded-full h-8 w-8 border-b-2 border-cyan-500"></div></div>}>
      <MissingPersonsContent />
    </Suspense>
  );
}
