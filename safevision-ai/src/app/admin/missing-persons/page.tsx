'use client';

// ============================================================
// SafeVision AI — Admin Missing Persons Directory
// ============================================================

import React, { useState } from 'react';
import Link from 'next/link';
import AdminDashboardLayout from '@/components/layout/AdminDashboardLayout';

import { useAuth } from '@/context/AuthContext';
import { Search, UserPlus, MapPin, Calendar, ArrowRight, User, Loader2 } from 'lucide-react';
import { cn, formatDate } from '@/lib/utils';
import StatusBadge from '@/components/shared/StatusBadge';
import MissingPersonForm from '@/components/forms/MissingPersonForm';
import SearchableSelect from '@/components/shared/SearchableSelect';
import { getStates, getDistricts, getCities } from '@/data/indiaLocations';
import { api } from '@/services/dbOperations';
import { useMultiTableRealtime } from '@/hooks/useRealtimeSubscription';
import { MissingPerson, PoliceStation } from '@/types/database.types';

export default function AdminMissingPersonsPage() {
  const { user } = useAuth();
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [stateFilter, setStateFilter] = useState('all');
  const [districtFilter, setDistrictFilter] = useState('all');
  const [cityFilter, setCityFilter] = useState('all');
  const [persons, setPersons] = useState<MissingPerson[]>([]);
  const [stations, setStations] = useState<PoliceStation[]>([]);
  const [loading, setLoading] = useState(true);
  const [showAddModal, setShowAddModal] = useState(false);

  const fetchData = React.useCallback(async () => {
    setLoading(true);
    const [resPersons, resStations] = await Promise.all([
      api.missingPersons.get(),
      api.stations.get()
    ]);
    if (resPersons.data) setPersons(resPersons.data);
    if (resStations.data) setStations(resStations.data);
    setLoading(false);
  }, []);

  React.useEffect(() => {
    fetchData();
  }, [fetchData]);

  // Realtime subscription
  useMultiTableRealtime(['missing_persons', 'police_stations'], () => {
    fetchData();
  });

  // Station map
  const stationMap = new Map(stations.map(s => [s.id, s]));
  const getStationName = (id: string) => {
    const s = stationMap.get(id);
    return s ? s.station_name : id;
  };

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

  // Apply all filters
  const filteredPersons = persons.filter((p) => {
    const personStation = stationMap.get(p.police_station_id);

    // 1. Status filter
    const matchesStatus = statusFilter === 'all' || p.status === statusFilter;

    // 2. State filter
    const matchesState = stateFilter === 'all' || personStation?.state === stateFilter;

    // 3. District filter
    const matchesDistrict = districtFilter === 'all' || personStation?.district === districtFilter;

    // 4. City filter (match against station's city column)
    const matchesCity = cityFilter === 'all' ||
      (personStation?.city || '').toLowerCase() === cityFilter.toLowerCase();

    // 5. Text search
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

    return matchesStatus && matchesState && matchesDistrict && matchesCity && matchesSearch;
  });

  return (
    <AdminDashboardLayout>
      <div className="space-y-6 animate-fade-in">
        
        {/* Header */}
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
          <div>
            <h1 className="text-2xl font-bold text-white tracking-tight flex items-center gap-3">
              <User className="w-6 h-6 text-blue-400" />
              Missing Persons Database
            </h1>
            <p className="text-sm text-slate-400 mt-1">
              {filteredPersons.length} case{filteredPersons.length !== 1 ? 's' : ''} shown — All registered cases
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
          {/* Row 1: Status */}
          <div className="flex flex-wrap items-center gap-2">
            <SearchableSelect
              label="Status"
              value={statusFilter}
              onChange={setStatusFilter}
              options={['missing', 'found', 'deceased']}
              allLabel="All Status"
              placeholder="Status"
              className="w-36"
            />
            <span className="text-xs text-slate-500">{persons.length} total cases</span>
          </div>

          {/* Row 2: State / District / City */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            <SearchableSelect
              label="State"
              value={stateFilter}
              onChange={handleStateFilterChange}
              options={allStates}
              allLabel="All States"
              placeholder="Filter by State"
            />
            <SearchableSelect
              label="District"
              value={districtFilter}
              onChange={handleDistrictFilterChange}
              options={filteredDistricts}
              allLabel="All Districts"
              placeholder={stateFilter !== 'all' ? 'Select District' : 'Select state first'}
              disabled={stateFilter === 'all'}
            />
            <SearchableSelect
              label="City"
              value={cityFilter}
              onChange={setCityFilter}
              options={filteredCities}
              allLabel="All Cities"
              placeholder={districtFilter !== 'all' ? 'Select City' : 'Select district first'}
              disabled={districtFilter === 'all'}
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

              return (
                <Link key={person.id} href={`/admin/missing-persons/${person.id}`} className="group block" style={{ animationDelay: `${i * 0.05}s` }}>
                  <div className="bg-[#111827]/80 backdrop-blur-xl border border-white/5 rounded-2xl overflow-hidden shadow-xl hover:border-blue-500/30 transition-all duration-300 hover:shadow-[0_0_20px_rgba(59,130,246,0.1)]">
                    <div className="h-48 relative bg-slate-900 overflow-hidden">
                      <img src={person.images?.[0] || 'https://images.unsplash.com/photo-1540331547168-8b63109225b7?q=80&w=400&auto=format&fit=crop'} alt="" className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500" />
                      <div className="absolute top-3 right-3">
                        <StatusBadge status={person.status} className="shadow-lg backdrop-blur-md bg-white/10" />
                      </div>
                      {/* Station badge */}
                      {personStation && (
                        <div className="absolute bottom-3 left-3 bg-black/70 backdrop-blur-md px-2 py-1 rounded-md text-[10px] font-medium text-cyan-300 border border-cyan-500/20 max-w-[80%] truncate">
                          {personStation.station_name}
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
                          <div className="w-4 h-4 rounded bg-blue-500/20 flex items-center justify-center shrink-0 mt-0.5">
                            <MapPin className="w-2.5 h-2.5 text-blue-400" />
                          </div>
                          <span className="truncate">{person.last_seen_location}</span>
                        </div>
                        <div className="flex items-start gap-2 text-xs text-slate-300">
                          <div className="w-4 h-4 rounded bg-amber-500/20 flex items-center justify-center shrink-0 mt-0.5">
                            <Calendar className="w-2.5 h-2.5 text-amber-400" />
                          </div>
                          <span>{formatDate(person.last_seen_date)}</span>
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
             <p className="text-slate-400 max-w-sm mx-auto">There are no missing person cases matching your criteria.</p>
          </div>
        )}

      </div>

      <MissingPersonForm
        isOpen={showAddModal}
        onClose={() => setShowAddModal(false)}
        onSuccess={fetchData}
      />
    </AdminDashboardLayout>
  );
}
