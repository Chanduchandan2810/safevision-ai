'use client';

// ============================================================
// SafeVision AI — Admin Missing Person Profile
// ============================================================

import React, { use } from 'react';
import AdminDashboardLayout from '@/components/layout/AdminDashboardLayout';
import PersonDetailView from '@/components/details/PersonDetailView';

export default function AdminPersonPage({ params }: { params: Promise<{ id: string }> }) {
  const resolvedParams = use(params);

  return (
    <AdminDashboardLayout>
      <PersonDetailView id={resolvedParams.id} viewContext="admin" />
    </AdminDashboardLayout>
  );
}
