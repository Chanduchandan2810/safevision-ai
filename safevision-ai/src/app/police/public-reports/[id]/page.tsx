'use client';
import React, { use } from 'react';
import PoliceDashboardLayout from '@/components/layout/PoliceDashboardLayout';
import ReportDetailView from '@/components/details/ReportDetailView';

export default function PoliceReportPage({ params }: { params: Promise<{ id: string }> }) {
  const resolvedParams = use(params);
  return (
    <PoliceDashboardLayout>
      <ReportDetailView id={resolvedParams.id} viewContext="police" />
    </PoliceDashboardLayout>
  );
}
