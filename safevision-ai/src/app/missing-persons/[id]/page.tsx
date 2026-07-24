'use client';

// ============================================================
// SafeVision AI — Public Missing Person Profile
// ============================================================

import React, { use } from 'react';
import PublicLayout from '@/components/layout/PublicLayout';
import PersonDetailView from '@/components/details/PersonDetailView';

export default function PublicPersonPage({ params }: { params: Promise<{ id: string }> }) {
  const resolvedParams = use(params);

  return (
    <PublicLayout>
      <div className="bg-[#0f1729] min-h-screen py-10 border-t border-white/5">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
          <PersonDetailView id={resolvedParams.id} viewContext="public" />
        </div>
      </div>
    </PublicLayout>
  );
}
