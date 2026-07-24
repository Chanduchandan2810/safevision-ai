'use client';
import React, { use } from 'react';
import AdminDashboardLayout from '@/components/layout/AdminDashboardLayout';
import UserDetailView from '@/components/details/UserDetailView';

export default function AdminUserPage({ params }: { params: Promise<{ id: string }> }) {
  const resolvedParams = use(params);
  return (
    <AdminDashboardLayout>
      <UserDetailView id={resolvedParams.id} viewContext="admin" />
    </AdminDashboardLayout>
  );
}
