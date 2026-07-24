'use client';

// ============================================================
// SafeVision AI — Public Homepage
// ============================================================

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import PublicLayout from '@/components/layout/PublicLayout';
import PersonCard from '@/components/public/PersonCard';
import { api } from '@/services/dbOperations';
import type { MissingPerson } from '@/types/database.types';
import { Search, MapPin, Camera, Sparkles, PhoneCall, ArrowRight, Loader2 } from 'lucide-react';
import { cn } from '@/lib/utils';

export default function PublicHomepage() {
  const router = useRouter();
  const [searchQuery, setSearchQuery] = useState('');
  const [persons, setPersons] = useState<MissingPerson[]>([]);
  const [loading, setLoading] = useState(true);

  React.useEffect(() => {
    async function loadData() {
      setLoading(true);
      const res = await api.missingPersons.get();
      setPersons(res.data || []);
      setLoading(false);
    }
    loadData();
  }, []);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    if (searchQuery.trim()) {
      router.push(`/missing-persons?q=${encodeURIComponent(searchQuery)}`);
    } else {
      router.push(`/missing-persons`);
    }
  };

  const recentMissing = persons
    .filter((p) => p.status === 'missing')
    .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime())
    .slice(0, 6);

  const recentlyFound = persons
    .filter((p) => p.status === 'found')
    .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime())
    .slice(0, 3);

  const stats = {
    totalActive: persons.filter((p) => p.status === 'missing').length,
    recentlyAdded: recentMissing.length,
    recentlyFound: persons.filter((p) => p.status === 'found').length,
  };

  return (
    <PublicLayout>
      {/* Hero Section */}
      <section className="relative public-hero-bg pt-20 pb-32 overflow-hidden border-b border-white/5">
        <div className="absolute inset-0 bg-[url('https://grainy-gradients.vercel.app/noise.svg')] opacity-20 mix-blend-overlay"></div>
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 text-center relative z-10 animate-fade-in">
          <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-cyan-500/10 border border-cyan-500/20 text-cyan-400 text-xs font-medium mb-6">
            <Sparkles className="w-3.5 h-3.5" />
            AI-Powered Missing Person Detection System
          </div>
          
          <h1 className="text-4xl md:text-5xl lg:text-6xl font-extrabold text-white tracking-tight mb-6 drop-shadow-lg leading-tight">
            Help us reunite <span className="text-cyan-400">families</span><br />
            with the power of AI
          </h1>
          
          <p className="text-lg md:text-xl text-slate-400 mb-10 max-w-2xl mx-auto leading-relaxed">
            SafeVision is a community-driven optical surveillance network. 
            View active cases, report sightings, or let our AI pipeline analyze 
            photos to find missing loved ones.
          </p>

          {/* Search Bar */}
          <form onSubmit={handleSearch} className="relative max-w-2xl mx-auto group">
            <div className="absolute inset-0 bg-cyan-500/10 rounded-2xl blur-xl group-hover:bg-cyan-500/20 transition-all duration-500"></div>
            <div className="relative flex items-center bg-[#1a2340]/90 border border-white/10 rounded-2xl shadow-xl overflow-hidden focus-within:border-cyan-500/50 focus-within:ring-1 focus-within:ring-cyan-500/50 transition-all">
              <div className="pl-6 w-full flex items-center">
                <Search className="w-6 h-6 text-slate-400 mr-3" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search by name, location, or physical description..."
                  className="w-full bg-transparent border-none text-white placeholder:text-slate-500 py-5 focus:outline-none focus:ring-0 text-lg"
                  suppressHydrationWarning
                />
              </div>
              <button type="submit" className="bg-cyan-600 hover:bg-cyan-500 text-white px-8 py-5 h-full font-semibold transition-colors flex items-center gap-2" suppressHydrationWarning>
                Search
              </button>
            </div>
          </form>

          {/* Key Stats */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 max-w-3xl mx-auto mt-16">
            <div className="bg-[#1a2340]/50 border border-white/5 rounded-2xl p-6 backdrop-blur-md">
              <div className="text-3xl font-bold text-white mb-1">{stats.totalActive}</div>
              <div className="text-sm font-medium text-amber-400">Active Cases</div>
            </div>
            <div className="bg-[#1a2340]/50 border border-white/5 rounded-2xl p-6 backdrop-blur-md">
              <div className="text-3xl font-bold text-white mb-1">{stats.recentlyAdded}</div>
              <div className="text-sm font-medium text-cyan-400">Recently Added (7d)</div>
            </div>
            <div className="bg-[#1a2340]/50 border border-white/5 rounded-2xl p-6 backdrop-blur-md">
              <div className="text-3xl font-bold text-white mb-1">{stats.recentlyFound}</div>
              <div className="text-sm font-medium text-emerald-400">Reunited Persons</div>
            </div>
          </div>
        </div>
      </section>

      {/* CTA Section */}
      <section className="py-20 relative border-b border-white/5 bg-[#0f1729]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-8 items-center bg-gradient-to-br from-[#1a2340] to-[#243056] border border-cyan-500/20 rounded-3xl p-8 md:p-12 overflow-hidden relative shadow-2xl">
            {/* Background design */}
            <div className="absolute top-0 right-0 w-64 h-64 bg-cyan-500/10 rounded-full blur-3xl translate-x-1/3 -translate-y-1/3 pointer-events-none"></div>
            
            <div className="relative z-10 z-[1] pr-0 md:pr-12">
              <div className="inline-flex items-center justify-center w-12 h-12 rounded-xl bg-cyan-500/20 text-cyan-400 mb-6 border border-cyan-500/30 shadow-[0_0_15px_rgba(6,182,212,0.3)]">
                <Camera className="w-6 h-6" />
              </div>
              <h2 className="text-3xl font-bold text-white mb-4">Did you see someone?</h2>
              <p className="text-slate-300 mb-8 leading-relaxed text-lg">
                Upload a photo or submit a location if you believe you spotted a missing person. 
                Our AI model analyzes sightings in real-time and immediately notifies nearby police units if there is a match.
              </p>
              <Link 
                href="/report-sighting" 
                className="inline-flex items-center gap-2 bg-cyan-500 hover:bg-cyan-400 text-white px-6 py-3.5 rounded-xl font-semibold transition-all shadow-lg hover:shadow-cyan-500/25 hover:-translate-y-0.5"
              >
                Report a Sighting
                <ArrowRight className="w-4 h-4 ml-1" />
              </Link>
            </div>
            
            <div className="relative z-10 flex flex-col gap-4">
              {/* Emergency Contacts Block */}
              <div className="bg-red-500/5 border border-red-500/20 rounded-2xl p-6 backdrop-blur-md relative overflow-hidden group">
                <div className="absolute top-0 right-0 w-32 h-32 bg-red-500/10 rounded-full blur-2xl translate-x-1/2 -translate-y-1/2 transition-transform group-hover:scale-150 duration-700"></div>
                <h3 className="text-lg font-bold text-white flex items-center gap-2 mb-4">
                  <PhoneCall className="w-5 h-5 text-red-500" />
                  National Emergency Lines
                </h3>
                <div className="space-y-3">
                  <div className="flex items-center justify-between bg-black/20 p-3 rounded-xl border border-white/5 hover:bg-black/40 transition-colors">
                    <span className="text-slate-300 font-medium text-sm">Police Control Room</span>
                    <a href="tel:100" className="text-red-400 font-bold text-lg font-mono">100</a>
                  </div>
                  <div className="flex items-center justify-between bg-black/20 p-3 rounded-xl border border-white/5 hover:bg-black/40 transition-colors">
                    <span className="text-slate-300 font-medium text-sm">National Emergency</span>
                    <a href="tel:112" className="text-red-400 font-bold text-lg font-mono">112</a>
                  </div>
                </div>
              </div>

            </div>
          </div>
        </div>
      </section>

      {/* Active Cases Section */}
      <section className="py-20 bg-[#0a0e1a]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col sm:flex-row items-end justify-between gap-4 mb-10">
            <div>
              <h2 className="text-3xl font-bold text-white mb-2 tracking-tight">Active Cases</h2>
              <p className="text-slate-400">Recently reported missing persons</p>
            </div>
            <Link 
              href="/missing-persons" 
              className="group flex items-center gap-2 text-sm font-semibold text-cyan-400 hover:text-cyan-300 transition-colors"
            >
              View Full Gallery
              <span className="w-8 h-8 rounded-full bg-cyan-500/10 flex items-center justify-center group-hover:bg-cyan-500/20 transition-colors">
                <ArrowRight className="w-4 h-4 transform group-hover:translate-x-0.5 transition-transform" />
              </span>
            </Link>
          </div>

          {loading ? (
            <div className="flex flex-col items-center justify-center py-20 text-cyan-500">
              <Loader2 className="w-10 h-10 animate-spin mb-4" />
              <p className="text-slate-400 font-medium">Loading missing persons...</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6 lg:gap-8">
              {recentMissing.map((person, index) => (
                <PersonCard key={person.id} person={person} delay={index} />
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Reunited Section (Found Cases) */}
      <section className="py-20 bg-[#0f1729] border-t border-white/5">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
           <div className="text-center mb-12">
              <h2 className="text-3xl font-bold text-white mb-3 tracking-tight flex items-center justify-center gap-3">
                <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
                Reunited Families
              </h2>
              <p className="text-slate-400">Success stories of individuals safely returned to their loved ones</p>
            </div>

            {loading ? (
              <div className="flex flex-col items-center justify-center py-20 text-emerald-500">
                <Loader2 className="w-10 h-10 animate-spin mb-4" />
                <p className="text-slate-400 font-medium">Loading reunited persons...</p>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6 lg:gap-8">
                {recentlyFound.map((person, index) => (
                  <PersonCard key={person.id} person={person} delay={index} />
                ))}
              </div>
            )}
        </div>
      </section>

    </PublicLayout>
  );
}
