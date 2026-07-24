'use client';

// ============================================================
// SafeVision AI — Live Alert Emergency Popup
// ============================================================
// A global modal that listens to Realtime `alerts` table.
// Overlays the screen instantly for police/admins when a new
// high-confidence match is detected.

import React, { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { AlertCircle, Target, MapPin, Map, ShieldAlert, X } from 'lucide-react';
import type { Alert } from '@/types/database.types';
import { useFastAPIRealtime } from '@/hooks/useFastAPIRealtime';
import { useAuth } from '@/context/AuthContext';

export default function LiveAlertPopup({ currentRole }: { currentRole?: string }) {
  const router = useRouter();
  const { user } = useAuth();
  const [activeAlert, setActiveAlert] = useState<Alert | null>(null);

  // Subscribe to new alerts in realtime
  useFastAPIRealtime('alerts', (event) => {
    // Do NOT show popup for admins
    if (user?.role === 'admin') {
      return;
    }

    // If police, only show alerts for their station
    if (user?.role === 'police') {
      const alertStation = String(event.new.station_id || (event.new as any).stationId || (event.new as any).police_station_id || '').toLowerCase().trim();
      const userStation = String(user.policeStationId || '').toLowerCase().trim();
      
      if (alertStation !== userStation) {
        return;
      }
    }

    if (event.eventType === 'INSERT' && (event.new.status === 'active' || event.new.status === 'new')) {
      setActiveAlert(event.new);
      
      // Optional: Flash title bar
      const originalTitle = document.title;
      document.title = `🚨 NEW ALERT: ${event.new.person_name} 🚨`;
      setTimeout(() => {
        if (!activeAlert) document.title = originalTitle;
      }, 10000);
    }
  });

  if (!activeAlert) return null;

  const handleDismiss = () => {
    setActiveAlert(null);
  };

  const handleViewAlert = () => {
    // Navigate to the correct role's alert dashboard 
    const basePath = currentRole === 'admin' ? '/admin/alerts' : '/police/alerts';
    // We could pass the ID as a query param or just navigate there so they see it at the top
    router.push(`${basePath}?id=${activeAlert.id}`);
    setActiveAlert(null);
  };

  return (
    <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-red-950/80 backdrop-blur-xl animate-fade-in p-4">
      {/* Radar rings effect */}
      <div className="absolute inset-0 flex items-center justify-center pointer-events-none overflow-hidden">
         <div className="absolute w-[40vw] h-[40vw] max-w-[800px] max-h-[800px] border border-red-500/20 rounded-full animate-ping [animation-duration:3s]" />
         <div className="absolute w-[30vw] h-[30vw] max-w-[600px] max-h-[600px] border border-red-500/40 rounded-full animate-ping [animation-duration:3s] [animation-delay:0.5s]" />
      </div>

      <div className="relative w-full max-w-xl bg-[#0a0f1c] border border-red-500/50 rounded-3xl shadow-[0_0_100px_rgba(239,68,68,0.4)] overflow-hidden">
        
        {/* Header Bar */}
        <div className="bg-red-600 px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <AlertCircle className="w-6 h-6 text-white animate-pulse" />
            <h2 className="text-xl font-bold text-white tracking-wide uppercase">Emergency AI Match Alert</h2>
          </div>
          <button 
            onClick={handleDismiss}
            className="p-1 rounded-lg hover:bg-black/20 text-red-100 hover:text-white transition-colors"
          >
            <X className="w-6 h-6" />
          </button>
        </div>

        {/* Content Body */}
        <div className="p-6 sm:p-8 flex flex-col sm:flex-row gap-6">
          
          {/* Target Face */}
          <div className="w-32 h-40 shrink-0 bg-black rounded-xl border border-red-500/30 shadow-inner overflow-hidden relative self-center sm:self-start">
             <div className="absolute inset-0 bg-[url('https://transparenttextures.com/patterns/cubes.png')] opacity-20 pointer-events-none mix-blend-overlay z-10"></div>
             {activeAlert.image_url ? (
               <img src={activeAlert.image_url} alt="Target" className="w-full h-full object-cover" />
             ) : (
               <div className="w-full h-full flex items-center justify-center">
                 <ShieldAlert className="w-8 h-8 text-red-500" />
               </div>
             )}
             
             {/* Targeting Box UI Overlay */}
             <div className="absolute inset-2 border border-red-500/50 pointer-events-none z-20">
               <div className="absolute top-0 left-0 w-2 h-2 border-t-2 border-l-2 border-red-400 -mt-0.5 -ml-0.5"></div>
               <div className="absolute top-0 right-0 w-2 h-2 border-t-2 border-r-2 border-red-400 -mt-0.5 -mr-0.5"></div>
               <div className="absolute bottom-0 left-0 w-2 h-2 border-b-2 border-l-2 border-red-400 -mb-0.5 -ml-0.5"></div>
               <div className="absolute bottom-0 right-0 w-2 h-2 border-b-2 border-r-2 border-red-400 -mb-0.5 -mr-0.5"></div>
             </div>
          </div>

          <div className="space-y-4 flex-1">
            <div>
               <div className="text-xs text-red-400/80 uppercase font-bold tracking-widest mb-1 flex items-center gap-1.5">
                 <Target className="w-3 h-3" /> Target Identified
               </div>
               <div className="text-3xl font-black text-white leading-none mb-2">{activeAlert.person_name}</div>
            </div>

            <div className="bg-red-500/10 border border-red-500/20 rounded-xl p-3 flex items-center gap-4">
              <div>
                <div className="text-xs text-slate-400 uppercase tracking-wider mb-0.5">Match Confidence</div>
                <div className="text-2xl font-bold text-red-500 tabular-nums leading-none">{activeAlert.confidence}%</div>
              </div>
              <div className="w-px h-10 bg-red-500/20"></div>
              <div>
                <div className="text-xs text-slate-400 uppercase tracking-wider mb-0.5">Source</div>
                <div className="text-sm font-mono text-white leading-none pt-1">{activeAlert.camera_id === 'public_report' ? '📱 Public Sighting' : activeAlert.camera_id}</div>
              </div>
            </div>

            <div className="bg-white/5 rounded-xl px-4 py-3 border border-white/5 flex items-start gap-3">
              <MapPin className="w-5 h-5 text-slate-400 mt-0.5 shrink-0" />
              <div>
                <div className="text-xs text-slate-500 uppercase tracking-widest font-semibold mb-1">Detection Location</div>
                <div className="text-sm text-slate-300 font-medium leading-tight">{activeAlert.location}</div>
              </div>
            </div>

          </div>
        </div>

        {/* Footer Actions */}
        <div className="px-6 py-4 sm:px-8 border-t border-white/5 bg-black/40 flex flex-col sm:flex-row gap-3">
           <button 
             onClick={handleViewAlert}
             className="flex-1 py-3.5 rounded-xl bg-red-600 hover:bg-red-500 text-white font-bold tracking-wide transition-all shadow-[0_0_20px_rgba(220,38,38,0.4)] flex items-center justify-center gap-2"
           >
             <Map className="w-5 h-5" /> Track Target Operations
           </button>
           <button 
             onClick={handleDismiss}
             className="sm:w-1/3 py-3.5 rounded-xl border border-white/10 text-slate-400 hover:text-white hover:bg-white/5 font-medium transition-colors"
           >
             Dismiss
           </button>
        </div>

      </div>
    </div>
  );
}
