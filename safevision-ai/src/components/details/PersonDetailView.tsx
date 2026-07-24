'use client';

import React, { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { api } from '@/services/dbOperations';
import { MissingPerson, PoliceStation } from '@/types/database.types';
import StatusBadge from '@/components/shared/StatusBadge';
import MissingPersonForm from '@/components/forms/MissingPersonForm';
import ResolveCaseModal from '@/components/forms/ResolveCaseModal';
import ReviewReportModal from '@/components/forms/ReviewReportModal';
import { useToast } from '@/components/shared/Toast';
import { 
  ArrowLeft, MapPin, Calendar, Camera, Phone, Shield, 
  Map, User, Send, Clock, AlertTriangle, Edit, Trash2, Loader2, Target,
  RefreshCw, CheckCircle2, XCircle, AlertCircle
} from 'lucide-react';
import { formatDate, formatTime, cn } from '@/lib/utils';
import PersonMovementTimeline from '@/components/tracking/PersonMovementTimeline';
import SurveillanceMap from '@/components/maps/SurveillanceMap';
import { getPersonTimeline, TimelineEvent } from '@/services/tracking/timelineService';
import { MapMarker, GeoPoint, estimateTravelPath } from '@/services/geo/mapService';
import { useAuth } from '@/context/AuthContext';
import { auth } from '@/lib/firebase';

interface PersonDetailViewProps {
  id: string;
  viewContext: 'public' | 'police' | 'admin';
}

export default function PersonDetailView({ id, viewContext }: PersonDetailViewProps) {
  const [person, setPerson] = useState<MissingPerson | null>(null);
  const [station, setStation] = useState<PoliceStation | null>(null);
  const [timelineEvents, setTimelineEvents] = useState<TimelineEvent[]>([]);
  const [mapMarkers, setMapMarkers] = useState<MapMarker[]>([]);
  const [travelPath, setTravelPath] = useState<GeoPoint[]>([]);
  const [loading, setLoading] = useState(true);
  const [showEditModal, setShowEditModal] = useState(false);
  const [showResolveModal, setShowResolveModal] = useState(false);
  const [reviewingReportId, setReviewingReportId] = useState<string | null>(null);
  const [reviewingReport, setReviewingReport] = useState<any>(null);
  const [isRetrying, setIsRetrying] = useState(false);
  const { addToast } = useToast();
  const router = useRouter();

  const { user } = useAuth();

  const canEdit = React.useMemo(() => {
    if (viewContext === 'admin') return true;
    if (viewContext === 'police' && person?.police_station_id === user?.policeStationId) return true;
    return false;
  }, [viewContext, person?.police_station_id, user?.policeStationId]);

  async function handleRetryEmbedding(imageUrl?: string) {
    if (!person) return;
    setIsRetrying(true);
    try {
      const PIPELINE_BASE = process.env.NEXT_PUBLIC_PIPELINE_URL || 'http://localhost:8000';
      const token = auth?.currentUser ? await auth.currentUser.getIdToken() : '';
      const apiRes = await fetch(`${PIPELINE_BASE}/retry-embedding/${person.id}`, {
        method: 'POST',
        headers: { 
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({ image_url: imageUrl || null })
      });
      if (apiRes.ok) {
        addToast(imageUrl ? 'Retrying single image...' : 'AI processing retry queued.', 'success');
        fetchDetails();
      } else {
        addToast('Failed to retry AI processing.', 'error');
      }
    } catch (e) {
      console.error(e);
      addToast('Cannot connect to AI pipeline.', 'error');
    } finally {
      setIsRetrying(false);
    }
  }

  const fetchDetails = useCallback(async () => {
    setLoading(true);
    const res = await api.missingPersons.getById(id);
    if (res.error || !res.data) {
      setPerson(null);
      setLoading(false);
      return;
    }
    const p = res.data;
    setPerson(p);
    
    if (p.police_station_id) {
      const stationRes = await api.stations.getById(p.police_station_id);
      if (stationRes.data) setStation(stationRes.data);
    }

    // Fetch timeline and build map data
    const allPersonsResp = await api.missingPersons.get();
    const allPersons = allPersonsResp.data || [p];
    
    let events: TimelineEvent[] = [];
    if (viewContext === 'police' || viewContext === 'admin') {
      events = await getPersonTimeline(id, allPersons);
    }
    
    setTimelineEvents(events);

    // Build map markers from timeline events
    const markers: MapMarker[] = [];
    events.forEach(e => {
      if (e.latitude && e.longitude) {
        markers.push({
          id: e.id,
          latitude: e.latitude,
          longitude: e.longitude,
          type: e.type === 'alert' ? 'alert' : e.type === 'last_seen' ? 'missing_person' : 'report',
          title: e.title,
          subtitle: e.location,
          metadata: { confidence: e.confidence }
        });
      }
    });
    setMapMarkers(markers);

    // Calculate path
    const pathPoints = events
      .filter(e => e.latitude && e.longitude && e.type !== 'note' && e.type !== 'needs_review_link')
      .sort((a, b) => new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime())
      .map(e => ({ latitude: e.latitude!, longitude: e.longitude! }));
      
    setTravelPath(pathPoints);

    setLoading(false);
  }, [id, viewContext]);

  const handleReviewClick = useCallback(async (reportId: string) => {
    try {
      const res = await api.reports.get();
      if (res.data) {
        const report = res.data.find((r: any) => r.id === reportId);
        if (report) {
          setReviewingReport(report);
          setReviewingReportId(reportId);
        }
      }
    } catch (e) {
      console.error(e);
      addToast('Failed to load report details.', 'error');
    }
  }, [addToast]);

  useEffect(() => { fetchDetails(); }, [fetchDetails]);

  async function handleDelete() {
    if (!person) return;
    if (!confirm('Are you sure you want to permanently delete this record?')) return;
    try {
      const token = auth?.currentUser ? await auth.currentUser.getIdToken() : '';
      const PIPELINE_BASE = process.env.NEXT_PUBLIC_PIPELINE_URL || 'http://localhost:8000';
      const apiRes = await fetch(`${PIPELINE_BASE}/remove-person/${person.id}`, {
        method: 'DELETE',
        headers: { 'Authorization': `Bearer ${token}` }
      });
      
      const responseData = await apiRes.json().catch(() => null);
      if (!apiRes.ok || (responseData && responseData.status === 'error')) {
        throw new Error(`Delete failed: ${responseData?.detail || apiRes.statusText}`);
      }
      addToast('Record deleted successfully', 'success');
      router.push(viewContext === 'admin' ? '/admin/missing-persons' : '/police/missing-persons');
    } catch (err: any) {
      addToast(err.message || 'Failed to delete record.', 'error');
    }
  }

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center py-32 text-cyan-500">
        <Loader2 className="w-12 h-12 animate-spin mb-4" />
        <p className="text-slate-400 font-medium">Loading dossier...</p>
      </div>
    );
  }

  if (!person) {
    return (
      <div className="text-center py-32">
        <h2 className="text-2xl font-bold text-white mb-2">Record Not Found</h2>
        <p className="text-slate-400">The person you are looking for does not exist in the database.</p>
      </div>
    );
  }

  const photosArray = person.images && person.images.length > 0 ? person.images : [];
  
  // Calculate AI Status Metrics
  const totalImages = photosArray.length;
  let successCount = 0;
  let failedCount = 0;
  let processingCount = 0;
  
  photosArray.forEach(url => {
    const res = person.image_embedding_results?.[url];
    if (res?.status === 'completed') successCount++;
    else if (res?.status === 'failed') failedCount++;
    else processingCount++;
  });

  const getStatusIcon = (url: string, size = "w-4 h-4") => {
    const res = person.image_embedding_results?.[url];
    if (res?.status === 'completed') return <CheckCircle2 className={`${size} text-green-500 bg-black/60 rounded-full`} />;
    if (res?.status === 'failed') return <XCircle className={`${size} text-red-500 bg-black/60 rounded-full`} />;
    if (person.embedding_status === 'processing') return <Loader2 className={`${size} text-blue-400 bg-black/60 rounded-full animate-spin`} />;
    return <Clock className={`${size} text-slate-400 bg-black/60 rounded-full`} />;
  };

  // Decide back link
  let backLink = '/missing-persons';
  if (viewContext === 'admin') backLink = '/admin/missing-persons';
  if (viewContext === 'police') backLink = '/police/missing-persons';

  return (
    <>
      <div className="animate-fade-in space-y-8">
      {/* Header Actions */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <Link 
          href={backLink} 
          className="inline-flex items-center gap-2 text-sm text-slate-400 hover:text-cyan-400 transition-colors group"
        >
          <ArrowLeft className="w-4 h-4 transform group-hover:-translate-x-1 transition-transform" />
          Back to Database
        </Link>
        
        {/* Admin/Police Actions */}
        {canEdit && (
          <div className="flex items-center gap-3 w-full sm:w-auto">
            <button onClick={() => setShowEditModal(true)} className="flex-1 sm:flex-none px-4 py-2 rounded-xl bg-[#1a2340] border border-blue-500/30 text-blue-400 hover:bg-blue-500/10 font-medium flex justify-center items-center gap-2 transition-colors text-sm shadow-lg shadow-blue-500/5">
              <Edit className="w-4 h-4" /> Update Record
            </button>
            <button onClick={() => setShowResolveModal(true)} className="flex-1 sm:flex-none px-4 py-2 rounded-xl bg-green-500/10 border border-green-500/30 text-green-400 hover:bg-green-500/20 font-medium flex justify-center items-center gap-2 transition-colors text-sm shadow-lg shadow-green-500/5">
              <CheckCircle2 className="w-4 h-4" /> Mark As Found
            </button>
            <button onClick={handleDelete} className="px-4 py-2 rounded-xl bg-red-500/10 border border-red-500/30 text-red-400 hover:bg-red-500/20 font-medium flex justify-center items-center gap-2 transition-colors text-sm">
              <Trash2 className="w-4 h-4" /> Delete
            </button>
          </div>
        )}
      </div>

      {/* Profile Header Block */}
      <div className="bg-[#1a2340]/60 border border-white/10 rounded-3xl p-6 lg:p-10 shadow-2xl backdrop-blur-md">
        <div className="flex flex-col md:flex-row gap-8 lg:gap-12">
          
          {/* Photo Column */}
          <div className="w-full md:w-1/3 flex-shrink-0">
            <div className="aspect-[3/4] relative bg-slate-900 rounded-2xl overflow-hidden shadow-xl border border-white/10 group">
              {photosArray[0] ? (
                <>
                  <img 
                    src={photosArray[0]} 
                    alt={person.full_name} 
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-700" 
                  />
                  <div className="absolute top-4 left-4 z-10 shadow-lg drop-shadow-md">
                    {getStatusIcon(photosArray[0], "w-8 h-8")}
                  </div>
                </>
              ) : (
                <div className="absolute inset-0 flex items-center justify-center">
                  <User className="w-24 h-24 text-slate-700" />
                </div>
              )}
              <div className="absolute top-4 right-4 z-10">
                <StatusBadge status={person.status || 'missing'} size="lg" className="shadow-lg backdrop-blur-md bg-white/10 border-white/20" />
              </div>
            </div>

            {/* Additional Photos Thumbnails */}
            {photosArray.length > 1 && (
              <div className="flex gap-3 mt-4 overflow-x-auto pb-2 scrollbar-thin scrollbar-thumb-white/10 scrollbar-track-transparent">
                {photosArray.slice(1).map((photo, idx) => (
                  <div key={idx} className="relative w-20 h-20 rounded-xl bg-slate-900 overflow-hidden border border-white/10 flex-shrink-0 cursor-pointer hover:border-cyan-500/50 transition-colors">
                    <img src={photo} alt="" className="w-full h-full object-cover" />
                    <div className="absolute top-1 left-1">
                      {getStatusIcon(photo, "w-4 h-4")}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Info Column */}
          <div className="w-full md:w-2/3 flex flex-col justify-between">
            <div>
              <h1 className="text-4xl md:text-5xl font-extrabold text-white tracking-tight mb-2">
                {person.full_name}
              </h1>
              <p className="text-xl text-cyan-400 font-medium tracking-wide mb-8">
                Missing Person • {person.age} years old • {person.gender}
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-y-6 gap-x-10">
                <div className="space-y-1">
                  <div className="text-xs font-semibold uppercase tracking-wider text-slate-500 flex items-center gap-1.5 mb-1.5">
                    <Calendar className="w-3.5 h-3.5" /> Missing Since
                  </div>
                  <div className="text-lg font-medium text-white">{formatDate(person.last_seen_date)}</div>
                </div>

                <div className="space-y-1">
                  <div className="text-xs font-semibold uppercase tracking-wider text-slate-500 flex items-center gap-1.5 mb-1.5">
                    <MapPin className="w-3.5 h-3.5" /> Last Seen Location
                  </div>
                  <div className="text-lg font-medium text-white">{person.last_seen_location}</div>
                </div>

                <div className="sm:col-span-2 space-y-1 mt-2">
                  <div className="text-xs font-semibold uppercase tracking-wider text-slate-500 flex items-center gap-1.5 mb-2">
                    <User className="w-3.5 h-3.5" /> Physical Description
                  </div>
                  <div className="text-base text-slate-300 leading-relaxed bg-black/20 p-4 rounded-xl border border-white/5">
                    {person.description}
                  </div>
                </div>
              </div>
            </div>

            {/* Only show Public reporting CTA if public view or if person is missing */}
            {viewContext === 'public' && person.status === 'missing' && (
              <div className="mt-10 pt-8 border-t border-white/10 flex flex-col sm:flex-row gap-4 items-center">
                <Link
                  href={`/report-sighting?personId=${person.id}`}
                  className="w-full sm:w-auto flex-1 bg-cyan-600 hover:bg-cyan-500 text-white font-semibold py-4 px-8 rounded-xl flex justify-center items-center gap-2 transition-all shadow-[0_0_20px_rgba(6,182,212,0.2)] hover:shadow-[0_0_25px_rgba(6,182,212,0.4)]"
                >
                  <Camera className="w-5 h-5" />
                  Report a Sighting
                </Link>
                <a
                  href="tel:100"
                  className="w-full sm:w-auto bg-red-500/10 hover:bg-red-500/20 text-red-400 border border-red-500/20 font-semibold py-4 px-8 rounded-xl flex justify-center items-center gap-2 transition-all"
                >
                  <Phone className="w-5 h-5" />
                  Call Emergency
                </a>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Details Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        
        {/* Left Column: Handled By + Sighting Timeline */}
        <div className="lg:col-span-2 space-y-8">
          
          {/* Handling Station */}
          {station && (
            <div className="bg-[#1a2340]/40 border border-white/5 rounded-2xl p-6 backdrop-blur-md animate-fade-in" style={{ animationDelay: '0.1s' }}>
              <h3 className="text-lg font-semibold text-white mb-6 flex items-center gap-2 pb-4 border-b border-white/10">
                <Shield className="w-5 h-5 text-blue-400" />
                Case Handled By
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                <div>
                  <p className="text-base font-bold text-white mb-1">{station.station_name}</p>
                  <p className="text-sm text-slate-400 mb-4">{station.address}, {station.district}, {station.state}</p>
                  <div className="flex items-center gap-3">
                    <Phone className="w-4 h-4 text-cyan-400" />
                    <span className="text-sm text-slate-300 font-mono">{station.phone}</span>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Map View */}
          {(viewContext === 'police' || viewContext === 'admin') && (
            <div className="bg-[#1a2340]/40 border border-white/5 rounded-2xl p-6 backdrop-blur-md animate-fade-in flex flex-col h-[500px]" style={{ animationDelay: '0.15s' }}>
               <h3 className="text-lg font-semibold text-white mb-4 flex items-center justify-between pb-4 border-b border-white/10 shrink-0">
                  <span className="flex items-center gap-2">
                    <Target className="w-5 h-5 text-emerald-400" />
                    Telemetry & Tracking Map
                  </span>
               </h3>
               <div className="flex-1 w-full rounded-xl overflow-hidden relative">
                  {mapMarkers.length > 0 ? (
                    <SurveillanceMap 
                      markers={mapMarkers} 
                      paths={travelPath}
                    />
                  ) : (
                    <div className="w-full h-full bg-[#0a0f18] flex items-center justify-center border border-slate-800 rounded-xl">
                      <p className="text-slate-500 font-mono text-xs uppercase">No geographic telemetry available</p>
                    </div>
                  )}
               </div>
            </div>
          )}

          {/* Sighting Timeline Component */}
          {(viewContext === 'police' || viewContext === 'admin') && (
            <div className="animate-fade-in" style={{ animationDelay: '0.2s' }}>
               <PersonMovementTimeline events={timelineEvents} onReviewReport={handleReviewClick} />
            </div>
          )}
        </div>

        {/* Right Column: Public Awareness & AI Status */}
        <div className="space-y-6 animate-fade-in" style={{ animationDelay: '0.3s' }}>
          
          {/* AI Recognition Status */}
          {(viewContext === 'police' || viewContext === 'admin') && (
            <div className="bg-[#1a2340]/40 border border-white/5 rounded-2xl p-6 backdrop-blur-md">
              <h3 className="text-lg font-semibold text-white mb-4 flex items-center gap-2 pb-4 border-b border-white/10">
                <Target className="w-5 h-5 text-purple-400" />
                Case Health Summary
              </h3>
              
              <div className="space-y-4">
                <div className="flex flex-col gap-3">
                  <div className="flex justify-between items-end">
                    <div className={cn("text-xl font-bold capitalize", 
                      person.embedding_status === 'Fully Ready' ? 'text-green-400' :
                      person.embedding_status === 'Attention Required' ? 'text-red-400' :
                      person.embedding_status === 'Partially Ready' ? 'text-yellow-400' : 'text-blue-400'
                    )}>
                      {person.embedding_status || 'Pending'}
                    </div>
                    <div className="text-sm font-medium text-slate-400">
                      {successCount} / {totalImages} Images Ready
                    </div>
                  </div>
                  
                  {/* Progress bar */}
                  <div className="h-2 w-full bg-slate-800 rounded-full overflow-hidden flex">
                     <div className="h-full bg-green-500 transition-all" style={{ width: `${(successCount / totalImages) * 100}%` }} />
                     <div className="h-full bg-red-500 transition-all" style={{ width: `${(failedCount / totalImages) * 100}%` }} />
                     {/* The remainder is automatically pending/processing (slate-800) */}
                  </div>
                  
                  <div className="flex justify-between text-xs text-slate-500 mt-1">
                    <span className="flex items-center gap-1"><CheckCircle2 className="w-3 h-3 text-green-500" /> {successCount} Ready</span>
                    <span className="flex items-center gap-1"><XCircle className="w-3 h-3 text-red-500" /> {failedCount} Failed</span>
                    <span className="flex items-center gap-1"><Clock className="w-3 h-3 text-slate-400" /> {processingCount} Pending</span>
                  </div>
                </div>

                {/* List failed images */}
                {failedCount > 0 && (
                  <div className="mt-4 space-y-3 pt-4 border-t border-white/5">
                    <h4 className="text-xs font-bold text-slate-400 uppercase tracking-wider">Failed Photos</h4>
                    {photosArray.map((url, i) => {
                      const res = person.image_embedding_results?.[url];
                      if (res?.status === 'failed') {
                        return (
                          <div key={i} className="bg-red-500/10 border border-red-500/20 p-3 rounded-xl flex gap-3 items-start">
                            <img src={url} alt="" className="w-12 h-12 rounded object-cover border border-red-500/30 shrink-0" />
                            <div className="flex-1 min-w-0">
                              <div className="text-xs text-red-400 font-bold mb-1 truncate">Image {i + 1}</div>
                              <div className="text-[10px] text-red-300 mb-2 leading-tight break-words">{res.error}</div>
                              <div className="flex gap-2">
                                <button onClick={() => handleRetryEmbedding(url)} disabled={isRetrying} className="px-2 py-1.5 bg-red-500/20 hover:bg-red-500/30 text-red-200 text-[10px] rounded font-medium flex items-center gap-1 transition-colors">
                                  {isRetrying ? <Loader2 className="w-3 h-3 animate-spin" /> : <RefreshCw className="w-3 h-3" />} Retry Image
                                </button>
                                <button onClick={() => setShowEditModal(true)} className="px-2 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-300 text-[10px] rounded font-medium flex items-center gap-1 transition-colors">
                                  <Camera className="w-3 h-3" /> Replace Photo
                                </button>
                              </div>
                            </div>
                          </div>
                        );
                      }
                      return null;
                    })}
                  </div>
                )}
                
                {/* Fallback actions if no failures but still stuck, or just general actions */}
                {failedCount === 0 && person.embedding_status !== 'Fully Ready' && (
                  <div className="pt-4 border-t border-white/5 flex flex-col gap-3">
                    <button 
                      onClick={() => handleRetryEmbedding()}
                      disabled={isRetrying}
                      className="w-full py-2.5 rounded-lg font-semibold text-sm bg-purple-600 hover:bg-purple-500 text-white transition-colors flex items-center justify-center gap-2 disabled:opacity-50"
                    >
                      {isRetrying ? <Loader2 className="w-4 h-4 animate-spin" /> : <RefreshCw className="w-4 h-4" />}
                      Retry Processing
                    </button>
                  </div>
                )}
              </div>
            </div>
          )}

          <div className="bg-gradient-to-br from-cyan-900/40 to-[#1a2340]/80 border border-cyan-500/30 rounded-2xl p-6 shadow-[0_0_15px_rgba(6,182,212,0.1)]">
            <div className="w-12 h-12 bg-cyan-500/20 rounded-xl flex items-center justify-center mb-4 border border-cyan-500/40">
              <Send className="w-6 h-6 text-cyan-400" />
            </div>
            <h3 className="text-lg font-bold text-white mb-2">Share Profile</h3>
            <p className="text-sm text-slate-300 mb-6">
              Spreading awareness dramatically increases the chances of a safe return.
            </p>
            <div className="flex flex-col gap-3">
              <button className="w-full py-2.5 rounded-lg font-semibold text-sm bg-blue-600 hover:bg-blue-500 text-white transition-colors">
                Share to Facebook
              </button>
              <button className="w-full py-2.5 rounded-lg font-semibold text-sm bg-green-600 hover:bg-green-500 text-white transition-colors">
                Share to WhatsApp
              </button>
              <button className="w-full py-2.5 rounded-lg font-semibold text-sm bg-black/40 hover:bg-black/60 border border-white/10 text-white transition-colors">
                Copy Link
              </button>
            </div>
          </div>

          {(viewContext === 'public' || viewContext === 'police') && (
            <div className="bg-amber-500/10 border border-amber-500/20 rounded-2xl p-6">
              <div className="flex gap-3">
                <AlertTriangle className="w-6 h-6 text-amber-500 shrink-0" />
                <div>
                  <h3 className="text-sm font-bold text-amber-400 mb-1">Notice</h3>
                  <p className="text-xs text-amber-500/80 leading-relaxed">
                    Do not approach or attempt to apprehend. Please contact the authorities or use the 'Report Sighting' feature immediately.
                  </p>
                </div>
              </div>
            </div>
          )}

        </div>
      </div>
      </div>

      {/* Edit Modal */}
      <MissingPersonForm
        isOpen={showEditModal}
        onClose={() => setShowEditModal(false)}
        onSuccess={fetchDetails}
        editData={person}
      />

      {showResolveModal && person && (
        <ResolveCaseModal
          isOpen={showResolveModal}
          onClose={() => setShowResolveModal(false)}
          person={person}
          latestDetection={
            timelineEvents.filter(e => e.type === 'alert').sort((a,b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime())[0] ? {
              camera_id: timelineEvents.filter(e => e.type === 'alert').sort((a,b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime())[0].source_id || '',
              confidence: timelineEvents.filter(e => e.type === 'alert').sort((a,b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime())[0].confidence || 0,
              snapshot_url: timelineEvents.filter(e => e.type === 'alert').sort((a,b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime())[0].image_url || '',
              timestamp: timelineEvents.filter(e => e.type === 'alert').sort((a,b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime())[0].timestamp
            } : null
          }
          onSuccess={() => {
            addToast('Person marked as found successfully!', 'success');
            router.push(backLink);
          }}
        />
      )}
    </>
  );
}
