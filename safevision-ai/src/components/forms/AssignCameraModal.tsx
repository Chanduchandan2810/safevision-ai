'use client';

// ============================================================
// SafeVision AI — Assign Existing Camera(s) to Station Modal
// ============================================================

import React, { useState, useEffect, useMemo } from 'react';
import Modal from '@/components/shared/Modal';
import { useToast } from '@/components/shared/Toast';
import { api } from '@/services/dbOperations';
import type { Camera, PoliceStation } from '@/types/database.types';
import { Loader2, Search, Camera as CameraIcon, CheckSquare, Square, MapPin, X } from 'lucide-react';
import SearchableSelect from '@/components/shared/SearchableSelect';
import { getStates, getDistricts, getCities } from '@/data/indiaLocations';
import { cn } from '@/lib/utils';
import StatusBadge from '@/components/shared/StatusBadge';

interface AssignCameraModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess?: () => void;
  stationId: string;
  stationName: string;
  alreadyAssignedIds: string[];
}

export default function AssignCameraModal({
  isOpen, onClose, onSuccess, stationId, stationName, alreadyAssignedIds,
}: AssignCameraModalProps) {
  const { addToast } = useToast();
  const [allCameras, setAllCameras] = useState<Camera[]>([]);
  const [stations, setStations] = useState<PoliceStation[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  // Filters
  const [searchQuery, setSearchQuery] = useState('');
  const [filterState, setFilterState] = useState('all');
  const [filterDistrict, setFilterDistrict] = useState('all');
  const [filterCity, setFilterCity] = useState('all');

  // Selected camera IDs
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());

  // Fetch all cameras
  useEffect(() => {
    if (!isOpen) return;
    let mounted = true;
    (async () => {
      setLoading(true);
      try {
        const [camsRes, stationsRes] = await Promise.all([
          api.cameras.get(),
          api.stations.get(),
        ]);
        if (mounted) {
          setAllCameras(camsRes.data || []);
          setStations((stationsRes.data || []).filter(s => s.approval_status === 'approved'));
        }
      } catch (err) {
        console.error('Failed to load cameras:', err);
      } finally {
        if (mounted) setLoading(false);
      }
    })();
    return () => { mounted = false; };
  }, [isOpen]);

  // Reset state when modal opens
  useEffect(() => {
    if (isOpen) {
      setSelectedIds(new Set());
      setSearchQuery('');
      setFilterState('all');
      setFilterDistrict('all');
      setFilterCity('all');
    }
  }, [isOpen]);

  // Location filter options
  const allStates = getStates();
  const filteredDistricts = filterState !== 'all' ? getDistricts(filterState) : [];
  const filteredCities = filterState !== 'all' && filterDistrict !== 'all' ? getCities(filterState, filterDistrict) : [];

  const handleFilterStateChange = (val: string) => {
    setFilterState(val);
    setFilterDistrict('all');
    setFilterCity('all');
  };
  const handleFilterDistrictChange = (val: string) => {
    setFilterDistrict(val);
    setFilterCity('all');
  };

  // Build station map for city lookup
  const stationMap = useMemo(() => new Map(stations.map(s => [s.id, s])), [stations]);

  // Filter cameras: exclude already assigned, apply search + location filters
  const availableCameras = useMemo(() => {
    const assignedSet = new Set(alreadyAssignedIds);
    return allCameras.filter(c => {
      // Exclude already assigned to this station
      if (assignedSet.has(c.id)) return false;

      // Search by name or ID
      if (searchQuery) {
        const q = searchQuery.toLowerCase();
        const matchesSearch =
          c.camera_name.toLowerCase().includes(q) ||
          c.id.toLowerCase().includes(q) ||
          c.location.toLowerCase().includes(q) ||
          (stationMap.get(c.station_id)?.station_name || '').toLowerCase().includes(q);
        if (!matchesSearch) return false;
      }

      // Location filters
      if (filterState !== 'all' && c.state !== filterState) return false;
      if (filterDistrict !== 'all' && c.district !== filterDistrict) return false;
      if (filterCity !== 'all') {
        const camStation = stationMap.get(c.station_id);
        if ((camStation?.city || '').toLowerCase() !== filterCity.toLowerCase()) return false;
      }

      return true;
    });
  }, [allCameras, alreadyAssignedIds, searchQuery, filterState, filterDistrict, filterCity, stationMap]);

  const toggleCamera = (id: string) => {
    setSelectedIds(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const selectAll = () => {
    setSelectedIds(new Set(availableCameras.map(c => c.id)));
  };

  const deselectAll = () => {
    setSelectedIds(new Set());
  };

  async function handleAssign() {
    if (selectedIds.size === 0) return;
    setSaving(true);
    try {
      // Use many-to-many access table: grant access to this station
      // Build camera name map for readable records
      const nameMap = new Map(allCameras.map(c => [c.id, c.camera_name]));
      const res = await api.cameraAccess.bulkGrant(Array.from(selectedIds), stationId, nameMap, stationName);

      if (res.error) {
        addToast(`Assignment failed: ${res.error.message}`, 'error');
      } else {
        addToast(`${selectedIds.size} camera${selectedIds.size > 1 ? 's' : ''} assigned to ${stationName}`, 'success');
      }

      onSuccess?.();
      onClose();
    } catch (err: any) {
      addToast(`Assignment failed: ${err?.message || 'Unknown error'}`, 'error');
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Assign Cameras to Station"
      subtitle={`Select cameras to assign to ${stationName}`}
      maxWidth="2xl"
    >
      <div className="space-y-4">
        {/* Location Filters */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
          <SearchableSelect
            label="State"
            value={filterState}
            onChange={handleFilterStateChange}
            options={allStates}
            allLabel="All States"
            placeholder="Filter by State"
          />
          <SearchableSelect
            label="District"
            value={filterDistrict}
            onChange={handleFilterDistrictChange}
            options={filteredDistricts}
            allLabel="All Districts"
            placeholder={filterState !== 'all' ? 'Select District' : 'Select state first'}
            disabled={filterState === 'all'}
          />
          <SearchableSelect
            label="City"
            value={filterCity}
            onChange={(val) => setFilterCity(val)}
            options={filteredCities}
            allLabel="All Cities"
            placeholder={filterDistrict !== 'all' ? 'Select City' : 'Select district first'}
            disabled={filterDistrict === 'all'}
          />
        </div>

        {/* Search */}
        <div className="relative group">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500 group-focus-within:text-cyan-400 transition-colors z-10" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search by camera name, ID, location, station..."
            className="w-full bg-[#0c1222] border border-white/5 rounded-xl pl-9 pr-9 py-2.5 text-white placeholder:text-slate-500 focus:outline-none focus:border-cyan-500/50 focus:ring-1 focus:ring-cyan-500/50 transition-all text-sm"
          />
          {searchQuery && (
            <button onClick={() => setSearchQuery('')} className="absolute right-3 top-1/2 -translate-y-1/2">
              <X className="w-4 h-4 text-slate-500 hover:text-white" />
            </button>
          )}
        </div>

        {/* Select All / Deselect All */}
        <div className="flex items-center justify-between">
          <p className="text-xs text-slate-400">
            {availableCameras.length} camera{availableCameras.length !== 1 ? 's' : ''} available
            {selectedIds.size > 0 && <span className="text-cyan-400 font-semibold"> · {selectedIds.size} selected</span>}
          </p>
          <div className="flex items-center gap-2">
            <button onClick={selectAll} className="text-xs text-cyan-400 hover:text-cyan-300 transition-colors">Select All</button>
            <span className="text-slate-600">|</span>
            <button onClick={deselectAll} className="text-xs text-slate-400 hover:text-white transition-colors">Clear</button>
          </div>
        </div>

        {/* Camera List */}
        <div className="max-h-64 overflow-y-auto space-y-1.5 scrollbar-thin pr-1">
          {loading ? (
            <div className="flex items-center justify-center py-8 text-slate-400">
              <Loader2 className="w-5 h-5 animate-spin mr-2" /> Loading cameras...
            </div>
          ) : availableCameras.length === 0 ? (
            <div className="text-center py-8">
              <CameraIcon className="w-8 h-8 text-slate-600 mx-auto mb-2" />
              <p className="text-slate-400 text-sm">
                {allCameras.length === 0
                  ? 'No cameras in the system yet.'
                  : searchQuery || filterState !== 'all'
                    ? 'No cameras match your filters.'
                    : 'All cameras are already assigned to this station.'}
              </p>
            </div>
          ) : (
            availableCameras.map(camera => {
              const isSelected = selectedIds.has(camera.id);
              const ownerStation = stationMap.get(camera.station_id);
              return (
                <button
                  key={camera.id}
                  type="button"
                  onClick={() => toggleCamera(camera.id)}
                  className={cn(
                    "w-full flex items-center gap-3 p-3 rounded-xl border text-left transition-all",
                    isSelected
                      ? "bg-cyan-500/10 border-cyan-500/30"
                      : "bg-black/20 border-white/5 hover:border-white/15 hover:bg-white/5"
                  )}
                >
                  {isSelected
                    ? <CheckSquare className="w-5 h-5 text-cyan-400 shrink-0" />
                    : <Square className="w-5 h-5 text-slate-600 shrink-0" />}
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-2">
                      <span className={cn("text-sm font-semibold truncate", isSelected ? "text-cyan-300" : "text-white")}>
                        {camera.camera_name}
                      </span>
                      <StatusBadge status={camera.status} size="sm" />
                    </div>
                    <div className="flex items-center gap-3 mt-1">
                      <span className="text-[10px] text-slate-500 font-mono truncate">{camera.id.slice(0, 12)}...</span>
                      <span className="text-[10px] text-slate-500 flex items-center gap-1">
                        <MapPin className="w-2.5 h-2.5" /> {camera.location}
                      </span>
                      {ownerStation && (
                        <span className="text-[10px] text-amber-500/70 truncate">
                          Currently: {ownerStation.station_name}
                        </span>
                      )}
                    </div>
                  </div>
                </button>
              );
            })
          )}
        </div>

        {/* Actions */}
        <div className="flex items-center justify-end gap-3 pt-4 border-t border-white/10">
          <button type="button" onClick={onClose} className="px-5 py-2.5 rounded-xl text-sm font-medium text-slate-400 hover:text-white transition-colors">
            Cancel
          </button>
          <button
            onClick={handleAssign}
            disabled={saving || selectedIds.size === 0}
            className="px-6 py-2.5 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-white text-sm font-semibold flex items-center gap-2 transition-colors shadow-lg shadow-cyan-500/20 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <CameraIcon className="w-4 h-4" />}
            {saving ? 'Assigning...' : `Assign ${selectedIds.size > 0 ? selectedIds.size : ''} Camera${selectedIds.size !== 1 ? 's' : ''}`}
          </button>
        </div>
      </div>
    </Modal>
  );
}
