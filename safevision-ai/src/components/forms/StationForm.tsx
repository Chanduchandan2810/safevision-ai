'use client';

// ============================================================
// SafeVision AI — Police Station Add/Edit/Approve Form Modal
// ============================================================

import React, { useState, useEffect } from 'react';
import Modal, { FormField, FormInput, FormSelect } from '@/components/shared/Modal';
import { useToast } from '@/components/shared/Toast';
import { api } from '@/services/dbOperations';
import { PoliceStation } from '@/types/database.types';
import { Loader2, Save, Plus, CheckCircle } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { logActivity } from '@/services/activityLogger';
import { notifyStationApproved } from '@/services/notificationService';

interface StationFormProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess?: () => void;
  editData?: PoliceStation | null;
  mode?: 'add' | 'edit' | 'approve';
}

const initialState = {
  id: '',
  station_name: '',
  officer_name: '',
  email: '',
  phone: '',
  address: '',
  district: '',
  state: '',
  approval_status: 'pending' as 'pending' | 'approved' | 'rejected',
  performance_score: '75',
};

export default function StationForm({ isOpen, onClose, onSuccess, editData, mode = 'add' }: StationFormProps) {
  const { addToast } = useToast();
  const [form, setForm] = useState(initialState);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const { user } = useAuth();

  const isEdit = mode === 'edit';
  const isApprove = mode === 'approve';

  useEffect(() => {
    if (editData) {
      setForm({
        id: editData.id,
        station_name: editData.station_name,
        officer_name: editData.officer_name,
        email: editData.email,
        phone: editData.phone,
        address: editData.address,
        district: editData.district,
        state: editData.state,
        approval_status: editData.approval_status as 'pending' | 'approved' | 'rejected',
        performance_score: String(editData.performance_score),
      });
    } else {
      setForm(initialState);
    }
    setErrors({});
  }, [editData, isOpen]);

  function validate(): boolean {
    const newErrors: Record<string, string> = {};
    if (!isApprove) {
      if (!form.station_name.trim()) newErrors.station_name = 'Station name is required';
      if (!form.officer_name.trim()) newErrors.officer_name = 'Officer name is required';
      if (!form.email.trim()) newErrors.email = 'Email is required';
      if (!form.phone.trim()) newErrors.phone = 'Phone is required';
      if (!form.address.trim()) newErrors.address = 'Address is required';
      if (!form.district.trim()) newErrors.district = 'District is required';
      if (!form.state.trim()) newErrors.state = 'State is required';
    }
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!validate()) return;

    setSaving(true);
    try {
      if (isApprove && editData) {
        await api.stations.update(editData.id, { approval_status: 'approved' });
        
        await logActivity({
          action: 'station_approved',
          userId: user?.uid,
          targetType: 'station',
          targetId: editData.id,
          details: `Approved registry access for ${editData.station_name}`,
        });
        await notifyStationApproved(editData.station_name);

        addToast('Station approved and added to grid', 'success');
      } else if (isEdit && editData) {
        await api.stations.update(editData.id, {
          station_name: form.station_name.trim(),
          officer_name: form.officer_name.trim(),
          email: form.email.trim(),
          phone: form.phone.trim(),
          address: form.address.trim(),
          district: form.district.trim(),
          state: form.state.trim(),
          performance_score: Number(form.performance_score),
        });

        await logActivity({
          action: 'station_registered', // Fallback mapped to update action in simple log mapping
          userId: user?.uid,
          targetType: 'station',
          targetId: editData.id,
          details: `Updated registry details for ${form.station_name}`,
        });

        addToast('Station profile updated', 'success');
      } else {
        const { data: newStation } = await api.stations.insert({
          station_name: form.station_name.trim(),
          officer_name: form.officer_name.trim(),
          email: form.email.trim(),
          phone: form.phone.trim(),
          address: form.address.trim(),
          district: form.district.trim(),
          state: form.state.trim(),
          approval_status: 'pending',
          performance_score: Number(form.performance_score) || 75,
        });

        if (newStation) {
          await logActivity({
            action: 'station_registered',
            userId: user?.uid,
            targetType: 'station',
            targetId: newStation.id,
            details: `Registered new station ${form.station_name}`,
          });
        }

        addToast('Station registration submitted', 'success');
      }
      onSuccess?.();
      onClose();
    } catch {
      addToast('Operation failed. Please try again.', 'error');
    } finally {
      setSaving(false);
    }
  }

  const set = (key: string) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    setForm(prev => ({ ...prev, [key]: e.target.value }));
    if (errors[key]) setErrors(prev => ({ ...prev, [key]: '' }));
  };

  if (isApprove) {
    return (
      <Modal isOpen={isOpen} onClose={onClose} title="Approve Station Registration" subtitle={editData?.station_name || ''} maxWidth="md">
        <div className="space-y-5">
          <div className="bg-green-500/10 border border-green-500/20 rounded-xl p-4 text-center">
            <CheckCircle className="w-10 h-10 text-green-400 mx-auto mb-3" />
            <p className="text-white font-medium mb-1">Confirm Station Approval</p>
            <p className="text-sm text-slate-400">This will grant the station access to the SafeVision surveillance network.</p>
          </div>
          {editData && (
            <div className="bg-black/20 rounded-xl p-4 border border-white/5 space-y-2 text-sm">
              <div className="flex justify-between"><span className="text-slate-400">Officer:</span><span className="text-white">{editData.officer_name}</span></div>
              <div className="flex justify-between"><span className="text-slate-400">Email:</span><span className="text-white">{editData.email}</span></div>
              <div className="flex justify-between"><span className="text-slate-400">District:</span><span className="text-white">{editData.district}, {editData.state}</span></div>
            </div>
          )}
          <div className="flex items-center justify-end gap-3 pt-4 border-t border-white/10">
            <button type="button" onClick={onClose} className="px-5 py-2.5 rounded-xl text-sm font-medium text-slate-400 hover:text-white transition-colors">
              Cancel
            </button>
            <button onClick={handleSubmit} disabled={saving} className="px-6 py-2.5 rounded-xl bg-green-600 hover:bg-green-500 text-white text-sm font-semibold flex items-center gap-2 transition-colors disabled:opacity-50">
              {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <CheckCircle className="w-4 h-4" />}
              {saving ? 'Processing...' : 'Approve Station'}
            </button>
          </div>
        </div>
      </Modal>
    );
  }

  return (
    <Modal isOpen={isOpen} onClose={onClose} title={isEdit ? 'Edit Station Profile' : 'Register New Station'} subtitle="Police station network registration" maxWidth="xl">
      <form onSubmit={handleSubmit} className="space-y-5">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
          <FormField label="Station Name" required error={errors.station_name}>
            <FormInput value={form.station_name} onChange={set('station_name')} placeholder="e.g. Whitefield Police Station" />
          </FormField>
          <FormField label="Commanding Officer" required error={errors.officer_name}>
            <FormInput value={form.officer_name} onChange={set('officer_name')} placeholder="e.g. Inspector Sharma" />
          </FormField>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
          <FormField label="Email" required error={errors.email}>
            <FormInput type="email" value={form.email} onChange={set('email')} placeholder="station@police.gov.in" />
          </FormField>
          <FormField label="Phone" required error={errors.phone}>
            <FormInput value={form.phone} onChange={set('phone')} placeholder="+91-..." />
          </FormField>
        </div>

        <FormField label="Address" required error={errors.address}>
          <FormInput value={form.address} onChange={set('address')} placeholder="Full street address" />
        </FormField>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
          <FormField label="District" required error={errors.district}>
            <FormInput value={form.district} onChange={set('district')} placeholder="e.g. Bengaluru Urban" />
          </FormField>
          <FormField label="State" required error={errors.state}>
            <FormInput value={form.state} onChange={set('state')} placeholder="e.g. Karnataka" />
          </FormField>
        </div>

        <div className="flex items-center justify-end gap-3 pt-4 border-t border-white/10">
          <button type="button" onClick={onClose} className="px-5 py-2.5 rounded-xl text-sm font-medium text-slate-400 hover:text-white transition-colors">
            Cancel
          </button>
          <button type="submit" disabled={saving} className="px-6 py-2.5 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-white text-sm font-semibold flex items-center gap-2 transition-colors shadow-lg shadow-cyan-500/20 disabled:opacity-50">
            {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : isEdit ? <Save className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
            {saving ? 'Saving...' : isEdit ? 'Update Station' : 'Submit Registration'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
