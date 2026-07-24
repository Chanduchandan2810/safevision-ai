'use client';

// ============================================================
// SafeVision AI — Police Login
// ============================================================

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { useAuth } from '@/context/AuthContext';
import { Shield, Lock, Mail, Loader2, Eye, EyeOff } from 'lucide-react';

export default function PoliceLogin() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [roleError, setRoleError] = useState<string | null>(null);
  const { signIn, signOut, loading, error, clearError } = useAuth();
  const router = useRouter();

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setRoleError(null);
    try {
      const user = await signIn(email, password);
      // Ensure only police or admin can login here
      if (user.role === 'police' || user.role === 'admin') {
        router.push('/police/dashboard');
      } else {
        await signOut();
        setRoleError('Unauthorized role for Police Portal.');
      }
    } catch (err: any) {
      console.log("Login error:", err);
      console.log("Error message:", err?.message);
      
      // General errors are handled by the context and displayed in the UI
      const errorMessage = err?.message || String(err);
      
      // Navigate to dedicated page ONLY for rejected stations
      if (errorMessage.includes('Registration Rejected')) {
        console.log("Navigating to /police/rejected");
        clearError();
        router.push('/police/rejected');
        console.log("Navigation completed");
      }
      // For pending stations, we intentionally do NOT redirect.
      // The pending message will be displayed on the login screen by AuthContext.
    }
  };

  return (
    <div className="min-h-screen bg-[#0a0e1a] flex items-center justify-center p-4 relative overflow-hidden">
      {/* Dynamic Background */}
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        <div className="absolute top-[20%] left-[10%] w-[500px] h-[500px] bg-blue-500/10 rounded-full blur-[120px] mix-blend-screen" />
        <div className="absolute bottom-[20%] right-[10%] w-[600px] h-[600px] bg-cyan-500/10 rounded-full blur-[150px] mix-blend-screen" />
        <div className="absolute inset-0 bg-[url('https://grainy-gradients.vercel.app/noise.svg')] opacity-[0.15] mix-blend-overlay" />
      </div>



      <div className="w-full max-w-md relative z-10 animate-fade-in">
        <div className="bg-[#111827]/80 backdrop-blur-xl border border-white/10 rounded-3xl p-8 shadow-2xl">
          
          <div className="flex flex-col items-center mb-8">
            <div className="w-16 h-16 bg-blue-500/10 border border-blue-500/20 rounded-2xl flex items-center justify-center mb-4 shadow-[0_0_15px_rgba(59,130,246,0.2)]">
              <Shield className="w-8 h-8 text-blue-400" />
            </div>
            <h1 className="text-2xl font-bold text-white tracking-tight">Police Portal Login</h1>
            <p className="text-sm text-slate-400 mt-2 text-center">Authorized law enforcement personnel only.</p>
          </div>

          <form onSubmit={handleLogin} className="space-y-5">
            {(error || roleError) && (
              <div className="bg-red-500/10 border border-red-500/20 text-red-400 text-sm p-3 rounded-xl flex items-center justify-between">
                <span>{error || roleError}</span>
                <button type="button" onClick={() => { clearError(); setRoleError(null); }} className="hover:text-red-300">×</button>
              </div>
            )}

            <div>
              <label className="block text-sm font-medium text-slate-400 mb-1.5">Station Email Address</label>
              <div className="relative group">
                <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-500 group-focus-within:text-blue-400 transition-colors" />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full bg-[#0c1222] border border-white/5 rounded-xl pl-10 pr-4 py-3 text-white placeholder:text-slate-600 focus:outline-none focus:border-blue-500/50 focus:ring-1 focus:ring-blue-500/50 transition-all font-mono text-sm"
                  placeholder="station@police.safevision.ai"
                />
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-400 mb-1.5">Access Password</label>
              <div className="relative group">
                <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-500 group-focus-within:text-blue-400 transition-colors" />
                <input
                  type={showPassword ? "text" : "password"}
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full bg-[#0c1222] border border-white/5 rounded-xl pl-10 pr-12 py-3 text-white placeholder:text-slate-600 focus:outline-none focus:border-blue-500/50 focus:ring-1 focus:ring-blue-500/50 transition-all font-mono text-sm"
                  placeholder="••••••••"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-300 transition-colors focus:outline-none"
                  aria-label={showPassword ? "Hide password" : "Show password"}
                >
                  {showPassword ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full bg-blue-600 hover:bg-blue-500 text-white font-semibold py-3.5 rounded-xl shadow-lg hover:shadow-blue-500/25 transition-all outline-none focus:ring-2 focus:ring-blue-500/50 focus:ring-offset-2 focus:ring-offset-[#111827] disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
            >
              {loading ? <Loader2 className="w-5 h-5 animate-spin" /> : 'Authenticate Access'}
            </button>
          </form>

          <div className="mt-8 pt-6 border-t border-white/5 text-center px-4">
            <p className="text-sm text-slate-500">
              Station not registered in the system?{' '}
              <Link href="/police/register" className="text-blue-400 hover:text-blue-300 font-medium transition-colors">
                Request access portal
              </Link>
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
