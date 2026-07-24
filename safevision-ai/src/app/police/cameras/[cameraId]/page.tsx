'use client';

// ============================================================
// SafeVision AI — Police Camera Investigation
// ============================================================

import React, { use } from 'react';
import PoliceDashboardLayout from '@/components/layout/PoliceDashboardLayout';
import CameraDetailView from '@/components/details/CameraDetailView';

export default function PoliceCameraPage({ params }: { params: Promise<{ cameraId: string }> }) {
  const resolvedParams = use(params);

  return (
    <PoliceDashboardLayout>
      <CameraDetailView id={resolvedParams.cameraId} viewContext="police" />
    </PoliceDashboardLayout>
  );
}
