'use client';

// ============================================================
// SafeVision AI — Camera Add/Edit Form Modal
// ============================================================

import React, { useState, useEffect, useMemo } from 'react';
import Modal, { FormField, FormInput, FormSelect } from '@/components/shared/Modal';
import { useToast } from '@/components/shared/Toast';
import { api } from '@/services/dbOperations';
import type { Camera, PoliceStation, CameraType } from '@/types/database.types';
import { Loader2, Save, MapPin, Radio, X, Search, Building2, CheckCircle2 } from 'lucide-react';
import SearchableSelect from '@/components/shared/SearchableSelect';
import { getStates, getDistricts, getCities } from '@/data/indiaLocations';
import { auth } from '@/lib/firebase';

interface CameraFormProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess?: () => void;
  editData?: Camera | null;
}

const initialState = {
  camera_name: '',
  location: '',
  stream_url: '',
  station_id: '', // Primary deploy station (first selected)
  status: 'online' as 'online' | 'offline' | 'maintenance',
  camera_type: 'CCTV' as CameraType,
};

export default function CameraForm({ isOpen, onClose, onSuccess, editData }: CameraFormProps) {
  const { addToast } = useToast();
  const [form, setForm] = useState(initialState);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [stations, setStations] = useState<PoliceStation[]>([]);
  const [loadingStations, setLoadingStations] = useState(true);

  // Multi-station selection
  const [selectedStationIds, setSelectedStationIds] = useState<Set<string>>(new Set());
  const [stationSearch, setStationSearch] = useState('');

  // Location filters for narrowing down station selection
  const [filterState, setFilterState] = useState('all');
  const [filterDistrict, setFilterDistrict] = useState('all');
  const [filterCity, setFilterCity] = useState('all');

  const isEdit = !!editData;

  // Fetch police stations for dropdown
  useEffect(() => {
    if (!isOpen) return;
    let mounted = true;
    (async () => {
      setLoadingStations(true);
      try {
        const res = await api.stations.get();
        if (mounted && res.data) {
          setStations(res.data.filter(s => s.approval_status === 'approved'));
        }
      } catch (err) {
        console.error('Failed to load stations:', err);
      } finally {
        if (mounted) setLoadingStations(false);
      }
    })();
    return () => { mounted = false; };
  }, [isOpen]);

  useEffect(() => {
    if (editData) {
      setForm({
        camera_name: editData.camera_name,
        location: editData.location,
        stream_url: editData.stream_url,
        station_id: editData.station_id,
        status: editData.status as 'online' | 'offline' | 'maintenance',
        camera_type: (editData.camera_type as CameraType) || 'CCTV',
      });
      // For edit mode, fetch existing access
      (async () => {
        try {
          const res = await api.cameraAccess.getByCamera(editData.id);
          if (res.data && res.data.length > 0) {
            setSelectedStationIds(new Set<string>(res.data.map((r: any) => r.station_id)));
          } else if (editData.station_id) {
            setSelectedStationIds(new Set([editData.station_id]));
          }
        } catch (err) {
          console.error('Failed to load camera access:', err);
          if (editData.station_id) {
            setSelectedStationIds(new Set([editData.station_id]));
          }
        }
      })();
    } else {
      setForm(initialState);
      setSelectedStationIds(new Set());
    }
    setErrors({});
    setStationSearch('');
  }, [editData, isOpen]);

  function validate(): boolean {
    const newErrors: Record<string, string> = {};
    if (!form.camera_name.trim()) newErrors.camera_name = 'Camera name is required';
    if (!form.location.trim()) newErrors.location = 'Location is required';
    if (selectedStationIds.size === 0) newErrors.station_id = 'Select at least one police station';
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!validate()) return;

    setSaving(true);
    try {
      const stationIdsArray = Array.from(selectedStationIds);
      const primaryStationId = stationIdsArray[0]; // First selected = deploy station
      const primaryStation = stations.find(s => s.id === primaryStationId);
      
      const payload: any = {
        camera_name: form.camera_name.trim(),
        location: form.location.trim(),
        stream_url: form.stream_url.trim() || 'rtsp://placeholder',
        station_id: primaryStationId,
        status: form.status,
        camera_type: form.camera_type,
        district: primaryStation?.district || '',
        state: primaryStation?.state || '',
      };

      if (isEdit && editData) {
        const res = await api.cameras.update(editData.id, payload);
        if (res.error) throw res.error;
        
        // Update camera access permissions for stations
        try {
          const existingRes = await api.cameraAccess.getByCamera(editData.id);
          const existingIds = existingRes.data ? existingRes.data.map((r: any) => r.station_id) : [];
          
          const toAdd = stationIdsArray.filter((id: string) => !existingIds.includes(id));
          const toRemove = existingIds.filter((id: string) => !stationIdsArray.includes(id));
          
          const camName = form.camera_name.trim();
          for (const id of toRemove) {
            await api.cameraAccess.revoke(editData.id, id);
          }
          for (const id of toAdd) {
            const stn = stations.find(s => s.id === id);
            await api.cameraAccess.grant(editData.id, id, camName, stn?.station_name || '');
          }
        } catch (err) {
          console.error('Failed to update camera access permissions:', err);
        }

        console.log('[Camera Deploy] ✓ Saved to Supabase');
        
        addToast('Camera node updated successfully', 'success');
      } else {
        const res = await api.cameras.insert({
          ...payload,
          last_active: new Date().toISOString(),
        } as any);
        if (res.error) {
          console.error('[CameraForm] Insert error:', res.error);
          throw res.error;
        }
        
        // Grant access to ALL selected stations via many-to-many table
        if (res.data?.id && stationIdsArray.length > 0) {
          const camName = form.camera_name.trim();
          for (const sid of stationIdsArray) {
            const stn = stations.find(s => s.id === sid);
            await api.cameraAccess.grant(res.data.id, sid, camName, stn?.station_name || '');
          }
          
          console.log('[Camera Deploy] ✓ Saved to Supabase');
        }
        addToast(`Camera deployed & access granted to ${stationIdsArray.length} station${stationIdsArray.length > 1 ? 's' : ''}!`, 'success');
      }
      onSuccess?.();
      onClose();
    } catch (err: any) {
      console.error('[CameraForm] Save failed:', err);
      const msg = err?.message || err?.details || 'Failed to save camera configuration';
      addToast(`Error: ${msg}`, 'error');
    } finally {
      setSaving(false);
    }
  }

  const set = (key: string) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    setForm(prev => ({ ...prev, [key]: e.target.value }));
    if (errors[key]) setErrors(prev => ({ ...prev, [key]: '' }));
  };

  // Location filter options
  const allStates = getStates();
  const filteredDistricts = filterState !== 'all' ? getDistricts(filterState) : [];
  const filteredCities = filterState !== 'all' && filterDistrict !== 'all' ? getCities(filterState, filterDistrict) : [];

  // Cascading handlers
  const handleFilterStateChange = (val: string) => {
    setFilterState(val);
    setFilterDistrict('all');
    setFilterCity('all');
  };
  const handleFilterDistrictChange = (val: string) => {
    setFilterDistrict(val);
    setFilterCity('all');
  };
  const handleFilterCityChange = (val: string) => {
    setFilterCity(val);
  };

  // Filter stations based on location filters + search
  const filteredStations = useMemo(() => {
    const lq = stationSearch.toLowerCase();
    return stations.filter(s => {
      if (filterState !== 'all' && s.state !== filterState) return false;
      if (filterDistrict !== 'all' && s.district !== filterDistrict) return false;
      if (filterCity !== 'all' && (s.city || '').toLowerCase() !== filterCity.toLowerCase()) return false;
      if (lq && !s.station_name.toLowerCase().includes(lq) && !s.id.toLowerCase().includes(lq) && !s.district.toLowerCase().includes(lq)) return false;
      return true;
    });
  }, [stations, filterState, filterDistrict, filterCity, stationSearch]);

  // Toggle station selection
  const toggleStation = (id: string) => {
    setSelectedStationIds(prev => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
    if (errors.station_id) setErrors(prev => ({ ...prev, station_id: '' }));
  };

  const selectAllVisible = () => {
    setSelectedStationIds(prev => {
      const next = new Set(prev);
      filteredStations.forEach(s => next.add(s.id));
      return next;
    });
    if (errors.station_id) setErrors(prev => ({ ...prev, station_id: '' }));
  };

  const clearAll = () => {
    setSelectedStationIds(new Set());
  };

  // Selected stations details
  const selectedStations = stations.filter(s => selectedStationIds.has(s.id));

  return (
    <Modal isOpen={isOpen} onClose={onClose} title={isEdit ? 'Configure Camera Node' : 'Deploy New Camera'} subtitle="Network surveillance node configuration" maxWidth="lg">
      <form onSubmit={handleSubmit} className="space-y-5">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
          <FormField label="Camera Name" required error={errors.camera_name}>
            <FormInput value={form.camera_name} onChange={set('camera_name')} placeholder="e.g. Main Entrance Gate A" />
          </FormField>
          <FormField label="Physical Location" required error={errors.location}>
            <FormInput value={form.location} onChange={set('location')} placeholder="e.g. Gate A — East Wing" />
          </FormField>
        </div>

        <FormField label="Stream URL">
          <FormInput value={form.stream_url} onChange={set('stream_url')} placeholder="rtsp://... (optional for now)" />
        </FormField>

        {/* Location Filters to narrow station list */}
        <div className="space-y-2">
          <p className="text-xs font-bold uppercase tracking-widest text-slate-400">Filter by Location</p>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <SearchableSelect
              label="State"
              value={filterState}
              onChange={handleFilterStateChange}
              options={allStates}
              allLabel="All States"
              placeholder="Select State"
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
              onChange={handleFilterCityChange}
              options={filteredCities}
              allLabel="All Cities"
              placeholder={filterDistrict !== 'all' ? 'Select City' : 'Select district first'}
              disabled={filterDistrict === 'all'}
            />
          </div>
        </div>

        {/* Multi-Station Selection */}
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <p className="text-xs font-bold uppercase tracking-widest text-slate-400">
              Grant Access to Stations <span className="text-red-400">*</span>
            </p>
            {selectedStationIds.size > 0 && (
              <span className="text-xs font-bold text-cyan-400 bg-cyan-500/10 px-2.5 py-1 rounded-full border border-cyan-500/20">
                {selectedStationIds.size} selected
              </span>
            )}
          </div>

          {/* Selected Stations (Chips) */}
          {selectedStations.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {selectedStations.map((s, i) => (
                <div
                  key={s.id}
                  className={`flex items-center gap-1.5 text-xs font-medium px-3 py-1.5 rounded-full border transition-all ${
                    i === 0
                      ? 'bg-cyan-500/15 border-cyan-500/30 text-cyan-300'
                      : 'bg-purple-500/10 border-purple-500/20 text-purple-300'
                  }`}
                >
                  <Building2 className="w-3 h-3" />
                  <span>{s.station_name}</span>
                  {i === 0 && <span className="text-[9px] uppercase font-bold tracking-wider text-cyan-400/70 ml-1">Primary</span>}
                  <button
                    type="button"
                    onClick={() => toggleStation(s.id)}
                    className="ml-1 hover:text-white transition-colors"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </div>
              ))}
            </div>
          )}

          {errors.station_id && (
            <p className="text-red-400 text-xs">{errors.station_id}</p>
          )}

          {/* Station Search */}
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
            <input
              type="text"
              value={stationSearch}
              onChange={e => setStationSearch(e.target.value)}
              placeholder="Search stations by name, ID, or district..."
              className="w-full bg-[#0a0f18] border border-white/10 rounded-xl pl-9 pr-4 py-2 text-white placeholder:text-slate-500 text-sm focus:outline-none focus:border-purple-500/50 focus:ring-1 focus:ring-purple-500/50 transition-all"
            />
          </div>

          {/* Select All / Clear */}
          {!loadingStations && filteredStations.length > 0 && (
            <div className="flex items-center justify-between text-xs">
              <span className="text-slate-500">{filteredStations.length} station{filteredStations.length !== 1 ? 's' : ''} available</span>
              <div className="flex items-center gap-3">
                <button type="button" onClick={selectAllVisible} className="text-cyan-400 hover:text-cyan-300 font-medium transition-colors">
                  Select All
                </button>
                {selectedStationIds.size > 0 && (
                  <button type="button" onClick={clearAll} className="text-slate-400 hover:text-white font-medium transition-colors">
                    Clear
                  </button>
                )}
              </div>
            </div>
          )}

          {/* Station List (Checkboxes) */}
          {loadingStations ? (
            <div className="flex items-center gap-2 text-slate-400 text-sm py-4 justify-center">
              <Loader2 className="w-4 h-4 animate-spin" /> Loading stations...
            </div>
          ) : filteredStations.length === 0 ? (
            <p className="text-amber-400 text-xs py-3 text-center">
              {stations.length === 0
                ? 'No approved stations found. Create and approve a station first.'
                : 'No stations match this filter. Adjust search or location filters above.'}
            </p>
          ) : (
            <div className="max-h-[200px] overflow-y-auto border border-white/5 rounded-xl bg-[#0a0f18]/50 divide-y divide-white/5">
              {filteredStations.map(s => {
                const isSelected = selectedStationIds.has(s.id);
                return (
                  <label
                    key={s.id}
                    className={`flex items-center gap-3 px-4 py-3 cursor-pointer transition-all hover:bg-white/5 ${
                      isSelected ? 'bg-purple-500/5' : ''
                    }`}
                  >
                    <div className={`w-5 h-5 rounded-md border-2 flex items-center justify-center shrink-0 transition-all ${
                      isSelected
                        ? 'bg-cyan-500 border-cyan-500'
                        : 'border-slate-600 hover:border-slate-400'
                    }`}>
                      {isSelected && <CheckCircle2 className="w-3.5 h-3.5 text-white" />}
                    </div>
                    <input
                      type="checkbox"
                      checked={isSelected}
                      onChange={() => toggleStation(s.id)}
                      className="sr-only"
                    />
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-semibold text-white truncate">{s.station_name}</p>
                      <p className="text-[11px] text-slate-400 truncate">{s.district}, {s.state}</p>
                    </div>
                    <span className="text-[10px] font-mono text-slate-500 shrink-0 hidden sm:block">
                      {s.id.slice(0, 8)}...
                    </span>
                  </label>
                );
              })}
            </div>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
          <FormField label="Camera Type">
            <FormSelect value={form.camera_type} onChange={set('camera_type')}>
              <option value="CCTV">CCTV</option>
              <option value="Traffic">Traffic Camera</option>
              <option value="Drone">Drone</option>
              <option value="Bodycam">Bodycam</option>
            </FormSelect>
          </FormField>

          <FormField label="Initial Status">
            <FormSelect value={form.status} onChange={set('status')}>
              <option value="online">Online</option>
              <option value="offline">Offline</option>
              <option value="maintenance">Maintenance</option>
            </FormSelect>
          </FormField>
        </div>

        <div className="flex items-center justify-end gap-3 pt-4 border-t border-white/10">
          <button type="button" onClick={onClose} className="px-5 py-2.5 rounded-xl text-sm font-medium text-slate-400 hover:text-white transition-colors">
            Cancel
          </button>
          <button
            type="submit"
            disabled={saving}
            className="px-6 py-2.5 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-white text-sm font-semibold flex items-center gap-2 transition-colors shadow-lg shadow-cyan-500/20 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : isEdit ? <Save className="w-4 h-4" /> : <Radio className="w-4 h-4" />}
            {saving ? 'Deploying...' : isEdit ? 'Update Node' : `Deploy Camera${selectedStationIds.size > 1 ? ` → ${selectedStationIds.size} Stations` : ''}`}
          </button>
        </div>
      </form>
    </Modal>
  );
}
