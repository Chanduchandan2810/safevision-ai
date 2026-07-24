'use client';

// ============================================================
// SafeVision AI — Public Report Sighting Workflow (Connected)
// ============================================================

import React, { useState, useEffect } from 'react';
import { useSearchParams } from 'next/navigation';
import PublicLayout from '@/components/layout/PublicLayout';
import PhotoUploader from '@/components/shared/PhotoUploader';
import { api } from '@/services/dbOperations';
import { submitPublicReport } from '@/services/workflows/publicReportFlow';
import type { MatchStatus } from '@/types/database.types';
import { 
  Camera, MapPin, Navigation, Clock, User, Phone, 
  FileText, CheckCircle2, Loader2, ShieldCheck, HeartPulse,
  AlertTriangle, Search, Eye, XCircle
} from 'lucide-react';
import { cn } from '@/lib/utils';

import { Suspense } from 'react';

function ReportSightingContent() {
  const searchParams = useSearchParams();
  const personIdParam = searchParams?.get('personId');
  
  const [selectedPerson, setSelectedPerson] = useState<any>(null);

  const [photos, setPhotos] = useState<File[]>([]);
  const [useGps, setUseGps] = useState(false);
  const [location, setLocation] = useState('');
  const [gpsData, setGpsData] = useState<{lat: number, lng: number} | null>(null);
  
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [notes, setNotes] = useState('');

  const [date, setDate] = useState('');
  const [time, setTime] = useState('');

  const [step, setStep] = useState<'form' | 'matching' | 'result' | 'rejected'>('form');
  const [rejectReason, setRejectReason] = useState<'NO_FACE' | 'LOW_CONFIDENCE' | null>(null);
  const [matchResult, setMatchResult] = useState<{
    match_status: MatchStatus;
    ai_confidence: number;
    person_name: string | null;
  } | null>(null);
  const [processingStage, setProcessingStage] = useState(0);

  // Load person if specified
  useEffect(() => {
    if (personIdParam) {
      api.missingPersons.getById(personIdParam).then(res => {
        if (res.data) setSelectedPerson(res.data);
      });
    }
  }, [personIdParam]);

  // Keep date/time updated on client side only (fixes hydration mismatch)
  useEffect(() => {
    setDate(new Date().toLocaleDateString());
    setTime(new Date().toLocaleTimeString());
    
    if (step !== 'form') return;
    const interval = setInterval(() => {
      setDate(new Date().toLocaleDateString());
      setTime(new Date().toLocaleTimeString());
    }, 1000);
    return () => clearInterval(interval);
  }, [step]);

  const toggleGps = () => {
    if (!useGps) {
      if ('geolocation' in navigator) {
        navigator.geolocation.getCurrentPosition(
          (pos) => {
            setGpsData({ lat: pos.coords.latitude, lng: pos.coords.longitude });
            setLocation('GPS Location Captured');
            setUseGps(true);
          },
          () => alert('Location permission denied or unavailable.')
        );
      }
    } else {
      setUseGps(false); setLocation(''); setGpsData(null);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (photos.length === 0) { alert("Please upload at least one photo."); return; }
    if (!location) { alert("Please provide the location of the sighting."); return; }

    setStep('matching');
    setProcessingStage(0);

    // Stage animations
    const stages = [
      'Extracting facial feature vectors...',
      'Scanning national missing persons database...',
      'Computing similarity matrices...',
      'Evaluating confidence thresholds...',
    ];
    for (let i = 0; i < stages.length; i++) {
      await new Promise(r => setTimeout(r, 500));
      setProcessingStage(i + 1);
    }

    // Pass metadata to the real workflow engine (which handles upload, matching, insert, alerts)
    const payload = {
      reporter_name: name || undefined,
      reporter_phone: phone || undefined,
      notes: notes,
      report_location: location,
      report_time: new Date().toISOString(),
      nearest_station_id: selectedPerson?.police_station_id || 'ps_001',
      gps_lat: gpsData?.lat,
      gps_lng: gpsData?.lng,
      target_person_id: selectedPerson?.id || undefined,
    };

    const res = await submitPublicReport(payload, photos);

    if (!res.success || !res.data) {
      if (res.error === 'NO_FACE' || res.error === 'LOW_CONFIDENCE') {
        setRejectReason(res.error as any);
        setStep('rejected');
        return;
      }
      alert(`Submission failed: ${res.error}`);
      setStep('form');
      return;
    }

    setMatchResult({
      match_status: res.data.match_status,
      ai_confidence: res.data.ai_confidence,
      person_name: selectedPerson?.name || null,
    });

    setStep('result');
  };

  const processingStages = [
    'Extracting facial feature vectors...',
    'Scanning national missing persons database...',
    'Computing similarity matrices...',
    'Evaluating confidence thresholds...',
  ];

  return (
    <PublicLayout>
      <div className="bg-[#0f1729] min-h-screen py-10 relative">
        <div className="max-w-3xl mx-auto px-4 sm:px-6">
          
          <div className="text-center mb-10 animate-fade-in">
            <h1 className="text-3xl md:text-4xl font-extrabold text-white mb-4 tracking-tight">Report a Sighting</h1>
            <p className="text-slate-400 max-w-xl mx-auto">
              If you have seen someone who might be a missing person, provide photos and location details below. 
              Our AI will immediately scan the footage against the national database.
            </p>
          </div>

          {step === 'form' && (
            <form onSubmit={handleSubmit} className="bg-[#1a2340]/80 border border-white/10 rounded-3xl p-6 md:p-10 shadow-2xl backdrop-blur-md animate-fade-in pb-12">
              
              {selectedPerson && (
                <div className="bg-cyan-500/10 border border-cyan-500/30 rounded-2xl p-4 mb-8 flex items-center gap-4">
                  <img src={selectedPerson.images?.[0]} alt="Target" className="w-12 h-12 rounded-full object-cover border-2 border-cyan-500/50" />
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-widest text-cyan-500 mb-1">Specific reporting for</p>
                    <p className="font-bold text-white text-lg">{selectedPerson.name}</p>
                  </div>
                </div>
              )}

              {/* Photos */}
              <div className="space-y-4 mb-10">
                <h3 className="text-lg font-bold text-white flex items-center gap-2 border-b border-white/5 pb-2">
                  <Camera className="w-5 h-5 text-purple-400" /> 1. Upload Photos (Required)
                </h3>
                <p className="text-sm text-slate-400 mb-4">Upload up to 5 clear photos. Avoid blurring if possible.</p>
                <PhotoUploader photos={photos} onPhotosChange={setPhotos} maxPhotos={5} />
              </div>

              {/* Location */}
              <div className="space-y-4 mb-10">
                <h3 className="text-lg font-bold text-white flex items-center gap-2 border-b border-white/5 pb-2">
                  <MapPin className="w-5 h-5 text-cyan-400" /> 2. Time & Location (Required)
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-4">
                  <div className="bg-[#151c33]/50 border border-white/5 rounded-xl px-4 py-3 flex items-center gap-3">
                    <Clock className="w-5 h-5 text-slate-500" />
                    <div><p className="text-xs text-slate-500 uppercase tracking-widest font-semibold">Date</p><p className="text-white font-medium">{date}</p></div>
                  </div>
                  <div className="bg-[#151c33]/50 border border-white/5 rounded-xl px-4 py-3 flex items-center gap-3">
                    <Clock className="w-5 h-5 text-slate-500" />
                    <div><p className="text-xs text-slate-500 uppercase tracking-widest font-semibold">Time</p><p className="text-white font-medium">{time}</p></div>
                  </div>
                </div>
                <div>
                  <label className="block text-sm font-semibold text-slate-300 mb-2">Where did you see them?</label>
                  <div className="flex flex-col sm:flex-row gap-3">
                    <button type="button" onClick={toggleGps}
                      className={`flex items-center justify-center gap-2 px-4 py-3 rounded-xl border font-medium transition-colors sm:w-1/3 min-w-[160px] ${useGps ? 'bg-cyan-500/20 border-cyan-500/50 text-cyan-400' : 'bg-[#151c33] border-white/10 text-slate-400 hover:text-white'}`}
                    >
                      <Navigation className={`w-4 h-4 ${useGps && 'text-cyan-400 animate-pulse'}`} />
                      {useGps ? 'GPS Active' : 'Use Current GPS'}
                    </button>
                    <input type="text" value={location} onChange={(e) => { setLocation(e.target.value); if (useGps) { setUseGps(false); setGpsData(null); } }}
                      placeholder="e.g. Platform 5, Central Station..." required
                      className="w-full sm:w-2/3 bg-[#151c33] border border-white/10 rounded-xl px-4 py-3 text-white placeholder:text-slate-500 focus:border-cyan-500/50 outline-none"
                    />
                  </div>
                </div>
              </div>

              {/* Contact */}
              <div className="space-y-4 mb-10">
                <h3 className="text-lg font-bold text-white flex items-center gap-2 border-b border-white/5 pb-2">
                  <User className="w-5 h-5 text-emerald-400" /> 3. Additional Details (Optional)
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-4">
                  <div>
                    <label className="block text-sm font-medium text-slate-400 mb-1">Your Name</label>
                    <input type="text" value={name} onChange={(e) => setName(e.target.value)} placeholder="Anonymous"
                      className="w-full bg-[#151c33] border border-white/10 rounded-xl px-4 py-2.5 text-white placeholder:text-slate-500" />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-slate-400 mb-1 flex items-center gap-2"><Phone className="w-3.5 h-3.5" /> Phone</label>
                    <input type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="+91..."
                      className="w-full bg-[#151c33] border border-white/10 rounded-xl px-4 py-2.5 text-white placeholder:text-slate-500" />
                  </div>
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-400 mb-1 flex items-center gap-2"><FileText className="w-3.5 h-3.5" /> Notes</label>
                  <textarea value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Describe clothing, behavior, direction..."
                    className="w-full bg-[#151c33] border border-white/10 rounded-xl px-4 py-3 text-white placeholder:text-slate-500 min-h-[100px] resize-none" />
                </div>
              </div>

              <div className="bg-amber-500/10 border border-amber-500/20 text-amber-500/80 p-4 rounded-xl text-sm mb-8">
                <strong>Disclaimer:</strong> False reporting is a punishable offense. Information will be analyzed by our AI and shared with law enforcement.
              </div>

              <button type="submit" className="w-full py-4 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-white font-bold text-lg shadow-[0_4px_20px_rgba(6,182,212,0.3)] hover:shadow-[0_8px_30px_rgba(6,182,212,0.5)] hover:-translate-y-0.5 transition-all flex items-center justify-center gap-2 group">
                <HeartPulse className="w-6 h-6 animate-pulse group-hover:scale-110 transition-transform" /> Submit Sighting Report
              </button>
            </form>
          )}

          {step === 'matching' && (
            <div className="bg-[#1a2340]/80 border border-cyan-500/30 rounded-3xl p-12 text-center shadow-[0_0_30px_rgba(6,182,212,0.1)] backdrop-blur-md animate-fade-in relative overflow-hidden">
              <div className="absolute inset-0 bg-cyan-500/5 opacity-50" />
              <div className="relative inline-block mb-6">
                <Loader2 className="w-20 h-20 text-cyan-400 animate-spin" />
                <div className="absolute inset-0 flex items-center justify-center">
                  <div className="w-4 h-4 bg-cyan-400 rounded-full animate-pulse blur-sm" />
                </div>
              </div>
              <h2 className="text-2xl font-bold text-white mb-4">AI Matching in Progress...</h2>
              <div className="max-w-md mx-auto space-y-2 mb-6">
                {processingStages.map((stage, i) => (
                  <div key={i} className={cn(
                    'flex items-center gap-3 text-sm font-mono transition-all duration-500',
                    processingStage > i ? 'text-green-400' : processingStage === i ? 'text-cyan-400 animate-pulse' : 'text-slate-600'
                  )}>
                    {processingStage > i ? <CheckCircle2 className="w-4 h-4 shrink-0" /> : <div className="w-4 h-4 rounded-full border border-current shrink-0" />}
                    {stage}
                  </div>
                ))}
              </div>
              <p className="text-slate-500 max-w-sm mx-auto text-sm">Processing securely against the national registry...</p>
            </div>
          )}

          {step === 'result' && matchResult && (
            <div className="animate-fade-in space-y-6">
              {/* Result Card */}
              <div className={cn(
                'rounded-3xl p-8 md:p-12 text-center shadow-2xl backdrop-blur-md border',
                matchResult.match_status === 'matched' ? 'bg-[#1a2340]/80 border-emerald-500/30 shadow-emerald-500/5' :
                matchResult.match_status === 'review_needed' ? 'bg-[#1a2340]/80 border-amber-500/30 shadow-amber-500/5' :
                'bg-[#1a2340]/80 border-blue-500/30 shadow-blue-500/5'
              )}>
                {/* Status Icon */}
                <div className={cn(
                  'inline-flex items-center justify-center w-24 h-24 rounded-full border-4 mb-6',
                  matchResult.match_status === 'matched' ? 'bg-emerald-500/20 border-emerald-500/40' :
                  matchResult.match_status === 'review_needed' ? 'bg-amber-500/20 border-amber-500/40' :
                  'bg-blue-500/20 border-blue-500/40'
                )}>
                  {matchResult.match_status === 'matched' && <CheckCircle2 className="w-12 h-12 text-emerald-400" />}
                  {matchResult.match_status === 'review_needed' && <Eye className="w-12 h-12 text-amber-400" />}
                  {matchResult.match_status === 'review_needed' && <Search className="w-12 h-12 text-blue-400" />}
                </div>

                <h2 className="text-3xl font-bold text-white mb-3">Report Submitted Successfully</h2>

                {/* Match Status Badge */}
                <div className={cn(
                  'inline-flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-bold uppercase tracking-wider mb-6',
                  matchResult.match_status === 'matched' ? 'bg-emerald-500/10 border border-emerald-500/30 text-emerald-400' :
                  matchResult.match_status === 'review_needed' ? 'bg-amber-500/10 border border-amber-500/30 text-amber-400' :
                  'bg-blue-500/10 border border-blue-500/30 text-blue-400'
                )}>
                  {matchResult.match_status === 'matched' && '🎯 High Confidence Match'}
                  {matchResult.match_status === 'review_needed' && '⚠️ Needs Manual Review'}
                  {matchResult.match_status === 'review_needed' && '🔍 Needs Review Person Logged'}
                </div>

                {/* Confidence */}
                <div className="max-w-xs mx-auto mb-6">
                  <div className="flex justify-between text-xs text-slate-400 mb-1">
                    <span>AI Confidence</span>
                    <span className={cn('font-bold font-mono',
                      matchResult.ai_confidence >= 80 ? 'text-emerald-400' :
                      matchResult.ai_confidence >= 50 ? 'text-amber-400' : 'text-red-400'
                    )}>{matchResult.ai_confidence}%</span>
                  </div>
                  <div className="w-full bg-slate-800 rounded-full h-2 overflow-hidden">
                    <div className={cn('h-full rounded-full transition-all duration-1000',
                      matchResult.ai_confidence >= 80 ? 'bg-emerald-500' :
                      matchResult.ai_confidence >= 50 ? 'bg-amber-500' : 'bg-red-500'
                    )} style={{ width: `${matchResult.ai_confidence}%` }} />
                  </div>
                </div>

                {/* Explanation */}
                <p className="text-lg text-slate-300 mb-8 max-w-md mx-auto">
                  {matchResult.match_status === 'matched' && (
                    <>A high-confidence match for <strong className="text-emerald-400">{matchResult.person_name}</strong> has been found. An alert has been automatically dispatched to the nearest police station.</>
                  )}
                  {matchResult.match_status === 'review_needed' && 'A possible match was found but requires manual verification by law enforcement. Your report has been added to the review queue.'}
                  {matchResult.match_status === 'review_needed' && 'No match was found in the database. Your report has been logged and will be available for law enforcement investigation.'}
                </p>

                <div className="bg-black/20 p-5 rounded-2xl border border-white/5 mx-auto max-w-md flex items-start gap-4 text-left mb-8">
                  <ShieldCheck className="w-6 h-6 text-slate-500 shrink-0 mt-0.5" />
                  <div>
                    <h4 className="font-semibold text-slate-300 text-sm mb-1">Your privacy is protected</h4>
                    <p className="text-xs text-slate-500 leading-relaxed">Positive AI matches are handled confidentially by law enforcement. You will not be contacted unless further information is needed.</p>
                  </div>
                </div>

                <div className="flex flex-col sm:flex-row gap-4 justify-center">
                  <button onClick={() => { setPhotos([]); setLocation(''); setNotes(''); setName(''); setPhone(''); setMatchResult(null); setStep('form'); }}
                    className="px-6 py-3 rounded-xl border border-white/10 hover:bg-white/5 text-white font-medium transition-colors">
                    Submit Another
                  </button>
                  <a href="/missing-persons" className="px-6 py-3 rounded-xl bg-[#151c33] hover:bg-[#1a2340] border border-white/10 text-cyan-400 font-medium transition-colors">
                    Return to Database
                  </a>
                </div>
              </div>
            </div>
          )}

          {step === 'rejected' && rejectReason && (
            <div className="animate-fade-in flex flex-col items-center justify-center py-12">
              <div className="bg-[#1a2340]/90 border border-blue-500/30 rounded-3xl p-10 max-w-lg w-full text-center shadow-2xl backdrop-blur-md relative overflow-hidden">
                <div className="absolute inset-0 bg-gradient-to-b from-blue-500/5 to-transparent pointer-events-none" />
                
                <div className="inline-flex items-center justify-center w-20 h-20 rounded-full bg-blue-500/20 border-4 border-blue-500/40 mb-6 relative z-10 shadow-[0_0_30px_rgba(59,130,246,0.3)]">
                  <ShieldCheck className="w-10 h-10 text-blue-400" />
                </div>
                
                <h2 className="text-3xl font-extrabold text-white mb-2 tracking-tight relative z-10">
                  {rejectReason === 'NO_FACE' ? 'No Face Detected' : 'Report Processed'}
                </h2>

                <p className="text-slate-300 text-lg mb-6 leading-relaxed relative z-10">
                  {rejectReason === 'NO_FACE' 
                    ? "We couldn't detect a clear face in the uploaded image, but we appreciate your vigilance. Please try again if you get a clearer photo."
                    : "Your report has been securely processed by SafeVision AI. We appreciate your assistance in keeping our community safe!"}
                </p>

                <div className="mb-8 relative z-10">
                  <span className="text-2xl font-black text-transparent bg-clip-text bg-gradient-to-r from-emerald-400 to-cyan-400 tracking-wide drop-shadow-lg" style={{ fontFamily: 'Georgia, serif', fontStyle: 'italic' }}>
                    Thanks for helping!
                  </span>
                </div>
                
                <div className="flex flex-col sm:flex-row gap-4 relative z-10">
                  <button 
                    onClick={() => {
                      setPhotos([]);
                      setStep('form');
                    }}
                    className="w-full sm:w-1/2 py-4 rounded-xl bg-slate-800 hover:bg-slate-700 text-white font-bold text-lg border border-slate-700 hover:border-slate-500 transition-all"
                  >
                    Try Again
                  </button>
                  
                  <button 
                    onClick={() => window.location.href = '/'}
                    className="w-full sm:w-1/2 py-4 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-bold text-lg shadow-[0_4px_20px_rgba(37,99,235,0.3)] hover:-translate-y-0.5 transition-all"
                  >
                    Dashboard
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </PublicLayout>
  );
}

export default function ReportSightingPage() {
  return (
    <Suspense fallback={<div className="flex items-center justify-center min-h-screen bg-[#0a0f1c]"><div className="animate-spin rounded-full h-8 w-8 border-b-2 border-cyan-500"></div></div>}>
      <ReportSightingContent />
    </Suspense>
  );
}
