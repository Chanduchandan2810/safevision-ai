'use client';

// ============================================================
// SafeVision AI — Admin Alert Investigation
// ============================================================

import React, { use } from 'react';
import AdminDashboardLayout from '@/components/layout/AdminDashboardLayout';
import AlertDetailView from '@/components/details/AlertDetailView';

export default function AdminAlertPage({ params }: { params: Promise<{ id: string }> }) {
  const resolvedParams = use(params);

  return (
    <AdminDashboardLayout>
      <AlertDetailView id={resolvedParams.id} viewContext="admin" />
    </AdminDashboardLayout>
  );
}
