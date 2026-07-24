'use client';

// ============================================================
// SafeVision AI — Police Missing Person Profile
// ============================================================

import React, { use } from 'react';
import PoliceDashboardLayout from '@/components/layout/PoliceDashboardLayout';
import PersonDetailView from '@/components/details/PersonDetailView';

export default function PolicePersonPage({ params }: { params: Promise<{ id: string }> }) {
  const resolvedParams = use(params);

  return (
    <PoliceDashboardLayout>
      <PersonDetailView id={resolvedParams.id} viewContext="police" />
    </PoliceDashboardLayout>
  );
}
