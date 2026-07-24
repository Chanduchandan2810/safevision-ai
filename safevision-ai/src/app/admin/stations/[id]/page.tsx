'use client';
import React, { use } from 'react';
import AdminDashboardLayout from '@/components/layout/AdminDashboardLayout';
import StationDetailView from '@/components/details/StationDetailView';

export default function AdminStationPage({ params }: { params: Promise<{ id: string }> }) {
  const resolvedParams = use(params);
  return (
    <AdminDashboardLayout>
      <StationDetailView id={resolvedParams.id} viewContext="admin" />
    </AdminDashboardLayout>
  );
}
