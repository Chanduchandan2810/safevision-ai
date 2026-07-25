'use client';

// ============================================================
// SafeVision AI — Route Protection Guard
// ==========================================

import React, { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/context/AuthContext';
import { Loader2 } from 'lucide-react';
import type { UserRole } from '@/types/database.types';

interface AuthGuardProps {
  children: React.ReactNode;
  requiredRole: UserRole;
}

export default function AuthGuard({ children, requiredRole }: AuthGuardProps) {
  const { user, loading } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (!loading) {
      if (!user) {
        // Not authenticated at all, kick to login based on required role
        const fallbackRoute = requiredRole === 'admin' ? '/admin/login' : '/police/login';
        router.replace(fallbackRoute);
      } else if (user.role !== requiredRole) {
        // Authenticated but wrong permissions, kick to appropriate location
        if (user.role === 'admin') router.replace('/admin/dashboard');
        else if (user.role === 'police') router.replace('/police/dashboard');
        else router.replace('/');
      } else if (user.role === 'admin') {
        // Role matches Admin, enforce status rule
        if (user.status !== 'active') {
          router.replace('/admin/login');
        }
      } else if (user.role === 'police') {
        // Role matches, enforce status rules
        if (user.status === 'pending' || user.status === 'restored') {
          router.replace('/police/pending');
        } else if (user.status === 'rejected' || user.status === 'suspended') {
          router.replace('/police/rejected');
        }
      }
    }
  }, [user, loading, router, requiredRole]);

  // Trap render state while evaluating session or rejecting
  if (loading || !user || user.role !== requiredRole) {
    return (
      <div className="min-h-screen bg-[#0B0F19] flex flex-col items-center justify-center p-4">
        <Loader2 className="w-12 h-12 text-cyan-500 animate-spin mb-4" />
        <h2 className="text-xl font-mono text-cyan-400 font-bold mb-2">VERIFYING CREDENTIALS</h2>
        <p className="text-slate-500 font-mono text-sm max-w-sm text-center">
          Establishing secure connection to SafeVision network authorization node...
        </p>
      </div>
    );
  }

  return <>{children}</>;
}
