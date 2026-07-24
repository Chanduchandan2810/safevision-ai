'use client';
import React, { use } from 'react';
import AdminDashboardLayout from '@/components/layout/AdminDashboardLayout';
import ReportDetailView from '@/components/details/ReportDetailView';

export default function AdminReportPage({ params }: { params: Promise<{ id: string }> }) {
  const resolvedParams = use(params);
  return (
    <AdminDashboardLayout>
      <ReportDetailView id={resolvedParams.id} viewContext="admin" />
    </AdminDashboardLayout>
  );
}
