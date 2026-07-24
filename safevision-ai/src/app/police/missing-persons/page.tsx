'use client';

// ============================================================
// SafeVision AI — Police Missing Persons Directory
// ============================================================

import React, { useState } from 'react';
import Link from 'next/link';
import PoliceDashboardLayout from '@/components/layout/PoliceDashboardLayout';

import { useAuth } from '@/context/AuthContext';
import { Search, UserPlus, MapPin, Calendar, ArrowRight, User, Building, Globe, Loader2, Target, CheckCircle2, XCircle, Clock } from 'lucide-react';
import { cn, formatDate } from '@/lib/utils';
import { useMultiTableRealtime } from '@/hooks/useRealtimeSubscription';
import StatusBadge from '@/components/shared/StatusBadge';
import MissingPersonForm from '@/components/forms/MissingPersonForm';
import SearchableSelect from '@/components/shared/SearchableSelect';
import { getStates, getDistricts, getCities } from '@/data/indiaLocations';
import { api } from '@/services/dbOperations';
import { MissingPerson, PoliceStation } from '@/types/database.types';

type ScopeFilter = 'my-station' | 'district' | 'all';

export default function PoliceMissingPersonsPage() {
  const { user } = useAuth();
  const [search, setSearch] = useState('');
  const [scopeFilter, setScopeFilter] = useState<ScopeFilter>('my-station');
  const [statusFilter, setStatusFilter] = useState('all');
  const [districtFilter, setDistrictFilter] = useState('all');
  const [stateFilter, setStateFilter] = useState('all');
  const [cityFilter, setCityFilter] = useState('all');
  const [persons, setPersons] = useState<MissingPerson[]>([]);
  const [stations, setStations] = useState<PoliceStation[]>([]);
  const [loading, setLoading] = useState(true);
  const [showAddModal, setShowAddModal] = useState(false);

  // Fetch all missing persons + stations
  const fetchData = React.useCallback(async () => {
    setLoading(true);
    const [personsRes, stationsRes] = await Promise.all([
      api.missingPersons.get(),
      api.stations.get(),
    ]);
    if (personsRes.data) setPersons(personsRes.data);
    if (stationsRes.data) setStations(stationsRes.data);
    setLoading(false);
  }, []);

  React.useEffect(() => { fetchData(); }, [fetchData]);
  useMultiTableRealtime(['missing_persons', 'police_stations'], () => { fetchData(); });

  const handleSuccess = React.useCallback(async (newRecord?: MissingPerson) => {
    if (newRecord) {
      setPersons(prev => [newRecord, ...prev]);
    }
    await fetchData();
  }, [fetchData]);

  // Build station map for lookups
  const stationMap = new Map(stations.map(s => [s.id, s]));
  const myStation = user?.policeStationId ? stationMap.get(user.policeStationId) : null;

  // Location filter options from indiaLocations master data
  const allStates = getStates();
  const filteredDistricts = stateFilter !== 'all' ? getDistricts(stateFilter) : [];
  const filteredCities = stateFilter !== 'all' && districtFilter !== 'all' ? getCities(stateFilter, districtFilter) : [];

  // Cascading filter handlers
  const handleStateFilterChange = (val: string) => {
    setStateFilter(val);
    setDistrictFilter('all');
    setCityFilter('all');
  };
  const handleDistrictFilterChange = (val: string) => {
    setDistrictFilter(val);
    setCityFilter('all');
  };

  // When switching to My Station, reset location filters
  const handleScopeChange = (scope: ScopeFilter) => {
    setScopeFilter(scope);
    if (scope === 'my-station') {
      setStateFilter('all');
      setDistrictFilter('all');
      setCityFilter('all');
    }
  };

  const isLocationFilterEnabled = scopeFilter === 'all';

  // Apply all filters
  const filteredPersons = persons.filter((p) => {
    const personStation = stationMap.get(p.police_station_id);

    // 1. Scope filter
    let matchesScope = true;
    const userStationId = String(user?.policeStationId || '').toLowerCase().trim();
    const recordStationId = String(p.police_station_id || '').toLowerCase().trim();

    if (scopeFilter === 'my-station') {
      matchesScope = !!userStationId && recordStationId === userStationId;
    } else if (scopeFilter === 'district') {
      if (myStation) {
        matchesScope = personStation?.district === myStation.district;
      } else {
        matchesScope = false;
      }
    }

    // 2. Status filter
    const matchesStatus = statusFilter === 'all' || p.status === statusFilter;

    // 3. State filter
    const matchesState = stateFilter === 'all' || personStation?.state === stateFilter;

    // 4. District filter
    const matchesDistrict = districtFilter === 'all' || personStation?.district === districtFilter;

    // 5. City filter (match against station's city column)
    const matchesCity = cityFilter === 'all' || 
      (personStation?.city || '').toLowerCase() === cityFilter.toLowerCase();

    // 6. Text search
    const lowerQ = search.toLowerCase();
    const stationName = personStation?.station_name || '';
    const stationDistrict = personStation?.district || '';
    const stationState = personStation?.state || '';
    const matchesSearch = !search ||
      p.full_name.toLowerCase().includes(lowerQ) ||
      (p.last_seen_location || '').toLowerCase().includes(lowerQ) ||
      (p.description || '').toLowerCase().includes(lowerQ) ||
      (p.gender || '').toLowerCase().includes(lowerQ) ||
      (p.age?.toString() || '').includes(lowerQ) ||
      p.id?.toLowerCase().includes(lowerQ) ||
      (p.status || '').toLowerCase().includes(lowerQ) ||
      stationName.toLowerCase().includes(lowerQ) ||
      stationDistrict.toLowerCase().includes(lowerQ) ||
      stationState.toLowerCase().includes(lowerQ);

    return matchesScope && matchesStatus && matchesState && matchesDistrict && matchesCity && matchesSearch;
  });

  // Stats
  const myStationCount = persons.filter(p => 
    String(p.police_station_id || '').toLowerCase().trim() === String(user?.policeStationId || '').toLowerCase().trim()
  ).length;

  return (
    <PoliceDashboardLayout>
      <div className="space-y-6 animate-fade-in">
        
        {/* Header */}
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
          <div>
            <h1 className="text-2xl font-bold text-white tracking-tight flex items-center gap-3">
              <User className="w-6 h-6 text-blue-400" />
              Missing Persons Database
            </h1>
            <p className="text-sm text-slate-400 mt-1">
              {filteredPersons.length} case{filteredPersons.length !== 1 ? 's' : ''} shown
              {scopeFilter === 'my-station' && ' — filtered to your station'}
            </p>
          </div>
          <button 
            onClick={() => setShowAddModal(true)}
            className="px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-medium flex items-center gap-2 transition-colors shadow-lg shadow-blue-500/20 whitespace-nowrap text-sm"
          >
            <UserPlus className="w-4 h-4" /> New Case
          </button>
        </div>

        {/* Filters */}
        <div className="bg-[#111827]/60 border border-white/5 rounded-2xl p-4 space-y-3">
          {/* Row 1: Scope + Status */}
          <div className="flex flex-wrap items-center gap-2">
            {/* Scope Toggle */}
            <div className="flex items-center bg-[#0c1222] border border-white/10 rounded-xl overflow-hidden">
              <button
                onClick={() => handleScopeChange('my-station')}
                className={cn(
                  "px-3.5 py-2 text-sm font-medium transition-all flex items-center gap-1.5",
                  scopeFilter === 'my-station'
                    ? 'bg-blue-500/20 text-blue-400'
                    : 'text-slate-400 hover:text-white hover:bg-white/5'
                )}
              >
                <Building className="w-3.5 h-3.5" /> My Station
                <span className={cn("text-[10px] font-bold px-1.5 py-0.5 rounded-full ml-0.5", scopeFilter === 'my-station' ? 'bg-blue-500/30 text-blue-300' : 'bg-white/5 text-slate-500')}>
                  {myStationCount}
                </span>
              </button>
              <div className="w-px h-6 bg-white/10" />
              <button
                onClick={() => handleScopeChange('all')}
                className={cn(
                  "px-3.5 py-2 text-sm font-medium transition-all flex items-center gap-1.5",
                  scopeFilter === 'all'
                    ? 'bg-blue-500/20 text-blue-400'
                    : 'text-slate-400 hover:text-white hover:bg-white/5'
                )}
              >
                <Globe className="w-3.5 h-3.5" /> All
                <span className={cn("text-[10px] font-bold px-1.5 py-0.5 rounded-full ml-0.5", scopeFilter === 'all' ? 'bg-blue-500/30 text-blue-300' : 'bg-white/5 text-slate-500')}>
                  {persons.length}
                </span>
              </button>
            </div>

            {/* Status */}
            <SearchableSelect
              label="Status"
              value={statusFilter}
              onChange={setStatusFilter}
              options={['missing', 'found', 'deceased']}
              allLabel="All Status"
              placeholder="Status"
              className="w-36"
            />
          </div>

          {/* Row 2: State / District / City filters */}
          <div className={cn("grid grid-cols-1 sm:grid-cols-3 gap-2 transition-opacity", !isLocationFilterEnabled && 'opacity-50 pointer-events-none')}>
            <SearchableSelect
              label="State"
              value={stateFilter}
              onChange={handleStateFilterChange}
              options={allStates}
              allLabel="All States"
              placeholder="Filter by State"
              disabled={!isLocationFilterEnabled}
            />
            <SearchableSelect
              label="District"
              value={districtFilter}
              onChange={handleDistrictFilterChange}
              options={filteredDistricts}
              allLabel="All Districts"
              placeholder={stateFilter !== 'all' ? 'Select District' : 'Select state first'}
              disabled={!isLocationFilterEnabled || stateFilter === 'all'}
            />
            <SearchableSelect
              label="City"
              value={cityFilter}
              onChange={setCityFilter}
              options={filteredCities}
              allLabel="All Cities"
              placeholder={districtFilter !== 'all' ? 'Select City' : 'Select district first'}
              disabled={!isLocationFilterEnabled || districtFilter === 'all'}
            />
          </div>

          {/* Row 3: Search */}
          <div className="relative group">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500 group-focus-within:text-blue-400 transition-colors z-10" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by name, ID, station, location, description..."
              className="w-full bg-[#0c1222] border border-white/5 rounded-xl pl-9 pr-4 py-2.5 text-white placeholder:text-slate-500 focus:outline-none focus:border-blue-500/50 focus:ring-1 focus:ring-blue-500/50 transition-all text-sm"
            />
          </div>
        </div>

        {/* Database Grid */}
        {loading ? (
          <div className="flex flex-col items-center justify-center py-20 text-blue-500">
            <Loader2 className="w-10 h-10 animate-spin mb-4" />
            <p className="text-slate-400 font-medium">Loading cases...</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
            {filteredPersons.map((person, i) => {
              const personStation = stationMap.get(person.police_station_id);
              const isOwnStation = person.police_station_id === user?.policeStationId;

              return (
                <Link key={person.id} href={`/police/missing-persons/${person.id}`} className="group block" style={{ animationDelay: `${i * 0.05}s` }}>
                  <div className={cn(
                    "bg-[#111827]/80 backdrop-blur-xl border rounded-2xl overflow-hidden shadow-xl transition-all duration-300 hover:shadow-[0_0_20px_rgba(59,130,246,0.1)]",
                    isOwnStation ? "border-white/5 hover:border-blue-500/30" : "border-white/5 hover:border-slate-500/30"
                  )}>
                    <div className="h-48 relative bg-slate-900 overflow-hidden">
                      <img src={person.images?.[0] || 'https://images.unsplash.com/photo-1540331547168-8b63109225b7?q=80&w=400&auto=format&fit=crop'} alt="" className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500" />
                      <div className="absolute top-3 right-3">
                        <StatusBadge status={person.status} className="shadow-lg backdrop-blur-md bg-white/10" />
                      </div>
                      {/* Show station badge when viewing beyond own station */}
                      {!isOwnStation && personStation && (
                        <div className="absolute bottom-3 left-3">
                          <span className="text-[9px] font-bold uppercase tracking-widest bg-black/70 text-slate-300 px-2 py-0.5 rounded backdrop-blur-sm">
                            {personStation.station_name}
                          </span>
                        </div>
                      )}
                      {isOwnStation && scopeFilter !== 'my-station' && (
                        <div className="absolute bottom-3 left-3">
                          <span className="text-[9px] font-bold uppercase tracking-widest bg-blue-500/80 text-white px-2 py-0.5 rounded backdrop-blur-sm">
                            YOUR STATION
                          </span>
                        </div>
                      )}
                    </div>
                    <div className="p-4">
                      <h3 className="text-lg font-bold text-white mb-1 truncate">{person.full_name}</h3>
                      <div className="flex items-center gap-2 text-xs text-slate-400 mb-3">
                        <span>{person.age}y</span> • <span className="capitalize">{person.gender}</span>
                      </div>
                      <div className="space-y-2 mt-4 pt-4 border-t border-white/5">
                        <div className="flex items-start gap-2 text-xs text-slate-300">
                          <MapPin className="w-3.5 h-3.5 shrink-0 text-blue-400 mt-0.5" />
                          <span className="truncate">{person.last_seen_location}</span>
                        </div>
                        <div className="flex items-start gap-2 text-xs text-slate-300">
                          <Calendar className="w-3.5 h-3.5 shrink-0 text-amber-400 mt-0.5" />
                          <span>{formatDate(person.last_seen_date)}</span>
                        </div>
                        <div className="flex items-center gap-2 text-xs text-slate-300">
                          <Target className="w-3.5 h-3.5 shrink-0 text-purple-400" />
                          <span className="font-medium text-slate-400 shrink-0">AI:</span>
                          <span className={cn("capitalize font-semibold truncate", 
                            person.embedding_status === 'Fully Ready' ? 'text-green-400' :
                            person.embedding_status === 'Attention Required' ? 'text-red-400' :
                            person.embedding_status === 'Partially Ready' ? 'text-yellow-400' : 'text-blue-400'
                          )}>
                            {person.embedding_status || 'Pending'}
                          </span>
                        </div>
                      </div>
                      <div className="flex items-center justify-between mt-5 text-sm font-medium text-blue-400 group-hover:text-cyan-300 transition-colors">
                         View Complete Dossier <ArrowRight className="w-4 h-4 transform group-hover:translate-x-1 transition-transform" />
                      </div>
                    </div>
                  </div>
                </Link>
              );
            })}
          </div>
        )}

        {!loading && filteredPersons.length === 0 && (
          <div className="bg-[#111827]/50 border border-white/5 rounded-2xl p-16 text-center shadow-inner mt-8">
             <User className="w-16 h-16 text-slate-600 mx-auto mb-4 opacity-50" />
             <h3 className="text-xl font-bold text-white mb-2">No Cases Found</h3>
             <p className="text-slate-400 max-w-sm mx-auto">
               {scopeFilter === 'my-station' 
                 ? 'No missing person cases registered to your station yet.'
                 : 'No missing person cases match your search criteria.'}
             </p>
          </div>
        )}

      </div>

      <MissingPersonForm
        isOpen={showAddModal}
        onClose={() => setShowAddModal(false)}
        onSuccess={handleSuccess}
        defaultStationId={user?.policeStationId}
      />
    </PoliceDashboardLayout>
  );
}
