'use client';

// ============================================================
// SafeVision AI — Admin Dashboard Layout
// ============================================================

import React, { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/context/AuthContext';
import AuthGuard from '@/components/shared/AuthGuard';
import AdminSidebar from './AdminSidebar';
import { cn } from '@/lib/utils';
import { Loader2 } from 'lucide-react';
import LiveAlertPopup from '@/components/shared/LiveAlertPopup';

export default function AdminDashboardLayout({ children }: { children: React.ReactNode }) {
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const { user, loading } = useAuth();
  const router = useRouter();

  // Authentication & Role Check
  useEffect(() => {
    if (!loading) {
      if (!user) {
        router.push('/admin/login');
      } else if (user.role !== 'admin') {
        router.push('/police/login');
      }
    }
  }, [user, loading, router]);

  if (loading || !user || user.role !== 'admin') {
    return (
      <div className="min-h-screen bg-[#0a0e1a] flex items-center justify-center">
        <Loader2 className="w-10 h-10 text-purple-400 animate-spin" />
      </div>
    );
  }

  return (
    <AuthGuard requiredRole="admin">
      <div className="min-h-screen bg-[#0a0e1a] text-slate-200 selection:bg-purple-500/30">
        <AdminSidebar
          collapsed={sidebarCollapsed}
          onToggle={() => setSidebarCollapsed(!sidebarCollapsed)}
        />

        <main
          className={cn(
            'transition-all duration-300 ease-in-out min-h-screen',
            sidebarCollapsed ? 'ml-[72px]' : 'ml-[260px]'
          )}
        >
          <div className="p-8 max-w-7xl mx-auto animate-fade-in pb-20">
            {children}
          </div>
        </main>

        <LiveAlertPopup currentRole="admin" />
      </div>
    </AuthGuard>
  );
}
