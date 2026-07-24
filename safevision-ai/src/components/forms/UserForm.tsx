'use client';

// ============================================================
// SafeVision AI — User Add/Edit Form Modal
// ============================================================

import React, { useState, useEffect } from 'react';
import Modal, { FormField, FormInput, FormSelect } from '@/components/shared/Modal';
import { useToast } from '@/components/shared/Toast';
import { api } from '@/services/dbOperations';
import { User } from '@/types/database.types';
import { Loader2, Save, UserPlus } from 'lucide-react';

interface UserFormProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess?: () => void;
  editData?: User | null;
}

const initialState = {
  id: '',
  name: '',
  email: '',
  role: 'police' as 'admin' | 'police' | 'public',
  station_id: '',
  status: 'active' as 'active' | 'inactive' | 'suspended',
};

export default function UserForm({ isOpen, onClose, onSuccess, editData }: UserFormProps) {
  const { addToast } = useToast();
  const [form, setForm] = useState(initialState);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);

  const isEdit = !!editData;

  useEffect(() => {
    if (editData) {
      setForm({
        id: editData.id,
        name: editData.name,
        email: editData.email,
        role: editData.role as 'admin' | 'police' | 'public',
        station_id: editData.station_id || '',
        status: editData.status as 'active' | 'inactive' | 'suspended',
      });
    } else {
      setForm(initialState);
    }
    setErrors({});
  }, [editData, isOpen]);

  function validate(): boolean {
    const newErrors: Record<string, string> = {};
    if (!form.name.trim()) newErrors.name = 'Name is required';
    if (!form.email.trim()) newErrors.email = 'Email is required';
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email)) newErrors.email = 'Invalid email format';
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!validate()) return;

    setSaving(true);
    try {
      if (isEdit && editData) {
        await api.users.update(editData.id, {
          name: form.name.trim(),
          email: form.email.trim(),
          role: form.role,
          station_id: form.station_id.trim() || null,
          status: form.status,
        });
        addToast('User profile updated', 'success');
      } else {
        await api.users.insert({
          name: form.name.trim(),
          email: form.email.trim(),
          role: form.role,
          station_id: form.station_id.trim() || null,
          status: form.status,
        });
        addToast('New user account created', 'success');
      }
      onSuccess?.();
      onClose();
    } catch {
      addToast('Failed to save user. Please try again.', 'error');
    } finally {
      setSaving(false);
    }
  }

  const set = (key: string) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    setForm(prev => ({ ...prev, [key]: e.target.value }));
    if (errors[key]) setErrors(prev => ({ ...prev, [key]: '' }));
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} title={isEdit ? 'Edit User Account' : 'Create User Account'} subtitle="User management" maxWidth="lg">
      <form onSubmit={handleSubmit} className="space-y-5">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
          <FormField label="Full Name" required error={errors.name}>
            <FormInput value={form.name} onChange={set('name')} placeholder="Enter full name" />
          </FormField>
          <FormField label="Email" required error={errors.email}>
            <FormInput type="email" value={form.email} onChange={set('email')} placeholder="user@safevision.ai" />
          </FormField>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
          <FormField label="Role">
            <FormSelect value={form.role} onChange={set('role')}>
              <option value="admin">Admin</option>
              <option value="police">Police</option>
              <option value="public">Public</option>
            </FormSelect>
          </FormField>
          <FormField label="Status">
            <FormSelect value={form.status} onChange={set('status')}>
              <option value="active">Active</option>
              <option value="inactive">Inactive</option>
              <option value="suspended">Suspended</option>
            </FormSelect>
          </FormField>
          <FormField label="Station ID">
            <FormInput value={form.station_id} onChange={set('station_id')} placeholder="Optional" />
          </FormField>
        </div>

        <div className="flex items-center justify-end gap-3 pt-4 border-t border-white/10">
          <button type="button" onClick={onClose} className="px-5 py-2.5 rounded-xl text-sm font-medium text-slate-400 hover:text-white transition-colors">
            Cancel
          </button>
          <button type="submit" disabled={saving} className="px-6 py-2.5 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-white text-sm font-semibold flex items-center gap-2 transition-colors shadow-lg shadow-cyan-500/20 disabled:opacity-50">
            {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : isEdit ? <Save className="w-4 h-4" /> : <UserPlus className="w-4 h-4" />}
            {saving ? 'Saving...' : isEdit ? 'Update Account' : 'Create Account'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
