'use client';

// ============================================================
// SafeVision AI — Police Alert Investigation
// ============================================================

import React, { use } from 'react';
import PoliceDashboardLayout from '@/components/layout/PoliceDashboardLayout';
import AlertDetailView from '@/components/details/AlertDetailView';

export default function PoliceAlertPage({ params }: { params: Promise<{ id: string }> }) {
  const resolvedParams = use(params);

  return (
    <PoliceDashboardLayout>
      <AlertDetailView id={resolvedParams.id} viewContext="police" />
    </PoliceDashboardLayout>
  );
}
