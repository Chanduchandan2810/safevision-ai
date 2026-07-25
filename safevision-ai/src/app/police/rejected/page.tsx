'use client';

// ============================================================
// SafeVision AI — Police Registration Rejected Notice
// ============================================================

import React from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/context/AuthContext';
import { ShieldAlert, ArrowRight, Home } from 'lucide-react';

export default function PoliceRejectedPage() {
  const { user, signOut } = useAuth();
  const router = useRouter();

  React.useEffect(() => {
    if (user?.status === 'active') {
      router.replace('/police/dashboard');
    }
  }, [user, router]);

  const handleRegisterNew = async (e: React.MouseEvent) => {
    e.preventDefault();
    await signOut();
    router.push('/police/register');
  };

  return (
    <div className="min-h-screen bg-[#0a0e1a] flex items-center justify-center p-4 relative overflow-hidden">
      {/* Dynamic Background */}
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        <div className="absolute top-[20%] left-[10%] w-[500px] h-[500px] bg-red-500/10 rounded-full blur-[120px] mix-blend-screen" />
        <div className="absolute bottom-[20%] right-[10%] w-[600px] h-[600px] bg-rose-500/10 rounded-full blur-[150px] mix-blend-screen" />
        <div className="absolute inset-0 bg-[url('https://grainy-gradients.vercel.app/noise.svg')] opacity-[0.15] mix-blend-overlay" />
      </div>



      <div className="w-full max-w-lg relative z-10 animate-fade-in">
        <div className="bg-[#111827]/80 backdrop-blur-xl border border-red-500/20 rounded-3xl p-8 lg:p-10 shadow-2xl shadow-red-500/10">
          
          <div className="flex flex-col items-center mb-8 text-center">
            <div className="w-20 h-20 bg-red-500/10 border border-red-500/30 rounded-full flex items-center justify-center mb-5 relative">
              <div className="absolute inset-0 rounded-full border border-red-500/40 animate-ping opacity-20" />
              <ShieldAlert className="w-10 h-10 text-red-500" />
            </div>
            <h1 className="text-3xl font-bold text-white tracking-tight mb-3">Registration Rejected</h1>
            <p className="text-slate-300 leading-relaxed">
              Your station's access request has been reviewed and declined by the SafeVision AI Administration team.
            </p>
          </div>

          <div className="bg-[#0c1222] border border-white/5 rounded-2xl p-6 mb-8 text-sm">
            <h3 className="font-semibold text-white flex items-center gap-2 mb-3">
              <span className="w-1.5 h-1.5 rounded-full bg-amber-500" />
              What should I do next?
            </h3>
            <p className="text-slate-400 leading-relaxed mb-4">
              Please try registering your station again ensuring that all details—specifically the commanding officer's name, official contact numbers, and proper district assignment—are fully accurate.
            </p>
            
            <div className="bg-amber-500/10 border border-amber-500/20 rounded-xl p-4 text-amber-200/90 italic">
              <strong>Important Notice:</strong> Because your previous email address is permanently logged in the authentication provider, 
              you <span className="text-amber-400 font-bold underline">must</span> use a different official email address when submitting your new application.
            </div>
          </div>

          <div className="flex flex-col sm:flex-row gap-4">
            <button 
              onClick={handleRegisterNew}
              className="flex-1 bg-red-600 hover:bg-red-500 text-white font-semibold py-3.5 px-6 rounded-xl shadow-lg hover:shadow-red-500/25 transition-all outline-none focus:ring-2 focus:ring-red-500/50 flex items-center justify-center gap-2 group"
            >
              Submit New Registration
              <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
            </button>
          </div>
          
        </div>
      </div>
    </div>
  );
}
