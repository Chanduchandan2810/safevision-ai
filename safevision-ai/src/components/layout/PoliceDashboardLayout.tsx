'use client';

// ============================================================
// SafeVision AI — Police Dashboard Layout
// ============================================================

import React, { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/context/AuthContext';
import AuthGuard from '@/components/shared/AuthGuard';
import PoliceSidebar from './PoliceSidebar';
import { cn } from '@/lib/utils';
import { Loader2 } from 'lucide-react';
import LiveAlertPopup from '@/components/shared/LiveAlertPopup';

export default function PoliceDashboardLayout({ children }: { children: React.ReactNode }) {
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const { user, loading } = useAuth();
  const router = useRouter();

  // Authentication & Role Check
  useEffect(() => {
    if (!loading) {
      if (!user) {
        router.push('/police/login');
      } else if (user.role !== 'police' && user.role !== 'admin') {
        // Only police and admins can access police dashboard
        router.push('/admin/login');
      }
    }
  }, [user, loading, router]);

  if (loading || !user || (user.role !== 'police' && user.role !== 'admin')) {
    return (
      <div className="min-h-screen bg-[#0a0e1a] flex items-center justify-center">
        <Loader2 className="w-10 h-10 text-cyan-400 animate-spin" />
      </div>
    );
  }

  return (
    <AuthGuard requiredRole="police">
      <div className="min-h-screen bg-[#0a0e1a] text-slate-200 selection:bg-cyan-500/30">
        <PoliceSidebar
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

        <LiveAlertPopup currentRole="police" />
      </div>
    </AuthGuard>
  );
}
