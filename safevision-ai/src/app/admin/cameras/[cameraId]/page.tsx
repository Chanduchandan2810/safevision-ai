'use client';

// ============================================================
// SafeVision AI — Admin Camera Investigation
// ============================================================

import React, { use } from 'react';
import AdminDashboardLayout from '@/components/layout/AdminDashboardLayout';
import CameraDetailView from '@/components/details/CameraDetailView';

export default function AdminCameraPage({ params }: { params: Promise<{ cameraId: string }> }) {
  const resolvedParams = use(params);

  return (
    <AdminDashboardLayout>
      <CameraDetailView id={resolvedParams.cameraId} viewContext="admin" />
    </AdminDashboardLayout>
  );
}
