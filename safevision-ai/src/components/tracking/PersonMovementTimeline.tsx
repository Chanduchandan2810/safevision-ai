'use client';

// ============================================================
// SafeVision AI — Person Movement Timeline Component
// ============================================================

import React, { useState } from 'react';
import { TimelineEvent, TimelineEventType } from '@/services/tracking/timelineService';
import { formatDate, formatTime, formatDistanceToNow, cn } from '@/lib/utils';
import {
  MapPin, Camera, AlertTriangle, FileText, Link2, Search, Target, Clock, Filter
} from 'lucide-react';

interface PersonMovementTimelineProps {
  events: TimelineEvent[];
  className?: string;
  onReviewReport?: (reportId: string) => void;
}

export default function PersonMovementTimeline({ events, className, onReviewReport }: PersonMovementTimelineProps) {
  const [filter, setFilter] = useState<TimelineEventType | 'all'>('all');

  const filteredEvents = events.filter(e => filter === 'all' || e.type === filter);

  if (!events.length) {
    return (
      <div className={cn("bg-[#111827]/50 rounded-2xl border border-white/5 p-8 text-center", className)}>
         <Clock className="w-10 h-10 text-slate-600 mx-auto mb-3 opacity-50" />
         <p className="text-slate-400">No telemetry data available for this individual.</p>
      </div>
    );
  }

  const getEventIcon = (type: TimelineEventType, isHighestConfidence?: boolean) => {
    switch (type) {
      case 'last_seen': return <MapPin className="w-4 h-4 text-slate-900" />;
      case 'report': return isHighestConfidence ? <Target className="w-4 h-4 text-emerald-900" /> : <Search className="w-4 h-4 text-yellow-900" />;
      case 'alert': return <AlertTriangle className="w-4 h-4 text-red-900 animate-pulse" />;
      case 'note': return <FileText className="w-4 h-4 text-blue-900" />;
      case 'needs_review_link': return <Link2 className="w-4 h-4 text-purple-900" />;
      default: return <Camera className="w-4 h-4 text-slate-900" />;
    }
  };

  const getEventColor = (type: TimelineEventType, confidence?: number) => {
    switch (type) {
      case 'last_seen': return 'bg-slate-400 border-slate-300';
      case 'report': return (confidence || 0) >= 80 ? 'bg-emerald-500 border-emerald-400' : 'bg-yellow-500 border-yellow-400';
      case 'alert': return 'bg-red-500 border-red-400 shadow-[0_0_15px_rgba(239,68,68,0.5)]';
      case 'note': return 'bg-blue-500 border-blue-400';
      case 'needs_review_link': return 'bg-purple-500 border-purple-400';
      case 'review_needed': return 'bg-orange-500 border-orange-400 shadow-[0_0_15px_rgba(249,115,22,0.4)] animate-pulse';
      default: return 'bg-slate-500 border-slate-400';
    }
  };

  const filters: { key: TimelineEventType | 'all'; label: string }[] = [
    { key: 'all', label: 'All History' },
    { key: 'alert', label: 'Camera Alerts' },
    { key: 'report', label: 'Sightings' },
    { key: 'note', label: 'Notes' },
  ];

  return (
    <div className={cn("bg-[#0c1222]/90 border border-white/5 rounded-3xl overflow-hidden", className)}>
      
      {/* Header and Filters */}
      <div className="p-5 border-b border-white/5 bg-[#111827]/50 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h3 className="text-lg font-bold text-white flex items-center gap-2">
            <Clock className="w-5 h-5 text-blue-400" /> Interaction Timeline
          </h3>
          <p className="text-xs text-slate-400">Chronological summary of known events</p>
        </div>
        
        <div className="flex bg-[#0a0f18] p-1 rounded-xl border border-white/5">
          {filters.map(f => (
            <button key={f.key} onClick={() => setFilter(f.key)}
              className={cn("px-3 py-1.5 rounded-lg text-[10px] font-semibold uppercase tracking-wider transition-all",
                filter === f.key ? "bg-blue-600 text-white shadow-md shadow-blue-500/20" : "text-slate-500 hover:text-slate-300 hover:bg-white/5"
              )}
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>

      {/* Timeline List */}
      <div className="p-6">
        <div className="relative border-l-2 border-slate-700/50 ml-4 space-y-8 pb-4">
          
          {filteredEvents.map((event, idx) => (
            <div key={event.id} className="relative pl-8 animate-fade-in group">
              {/* Timeline Connector Dot */}
              <div className={cn(
                "absolute -left-[11px] top-1 w-5 h-5 rounded-full border-2 flex items-center justify-center transition-transform group-hover:scale-110",
                getEventColor(event.type, event.confidence)
              )}>
                {getEventIcon(event.type, (event.confidence || 0) >= 80)}
              </div>

              {/* Event Content */}
              <div className="bg-[#151c33]/50 hover:bg-[#1a2340]/80 transition-colors border border-white/5 rounded-2xl p-4 shadow-sm group-hover:border-blue-500/20">
                
                {/* Meta */}
                <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                  <span className="text-xs font-bold text-slate-400 uppercase tracking-widest bg-black/30 px-2 py-0.5 rounded-md">
                    {formatDate(event.timestamp)} • {formatTime(event.timestamp)}
                  </span>
                  <span className="text-[10px] text-slate-500 font-mono">
                    {formatDistanceToNow(event.timestamp)} ago
                  </span>
                </div>

                {/* Main Content */}
                <div className="flex flex-col md:flex-row gap-4">
                  
                  {/* Image Thumbnail (if any) */}
                  {event.image_url && (
                    <div className="w-16 h-16 shrink-0 rounded-xl overflow-hidden bg-slate-900 border border-white/10 relative">
                       <img src={event.image_url} alt="Evidence" className="w-full h-full object-cover" />
                       {event.type === 'alert' && (
                         <div className="absolute inset-0 border-[3px] border-red-500/50 rounded-xl animate-pulse pointer-events-none" />
                       )}
                    </div>
                  )}

                  {/* Text Details */}
                  <div className="flex-1">
                    <h4 className="text-white font-bold text-sm mb-1">{event.title}</h4>
                    <p className="text-sm text-slate-300 leading-relaxed mb-3">{event.description}</p>
                    
                    {/* Location & Confidence Badges */}
                    <div className="flex flex-wrap items-center gap-2 mt-3">
                      <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-black/20 border border-white/5 text-[11px] text-slate-400 font-semibold">
                        <MapPin className="w-3.5 h-3.5" /> {event.location}
                      </div>
                      
                      {event.metadata?.isManuallyLinked && (
                        <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-purple-500/10 border border-purple-500/20 text-[11px] text-purple-400 font-semibold">
                          <Link2 className="w-3.5 h-3.5" /> Source: Public Report
                        </div>
                      )}

                      {event.confidence !== undefined && (
                        <div className={cn(
                          "inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-[11px] font-bold font-mono",
                          event.confidence >= 80 ? "bg-emerald-500/10 border-emerald-500/20 text-emerald-400" :
                          event.confidence >= 50 ? "bg-yellow-500/10 border-yellow-500/20 text-yellow-400" :
                          "bg-red-500/10 border-red-500/20 text-red-400"
                        )}>
                          <Target className="w-3.5 h-3.5" /> AI {event.confidence}%
                        </div>
                      )}

                      {event.metadata?.isManuallyLinked && (
                        <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-blue-500/10 border border-blue-500/20 text-[11px] text-blue-400 font-semibold">
                          <Target className="w-3.5 h-3.5" /> Verified by: Officer
                        </div>
                      )}

                      {event.metadata?.isReviewNeeded && onReviewReport && (
                        <button
                          onClick={() => onReviewReport(event.id)}
                          className="ml-auto inline-flex items-center justify-center gap-2 px-4 py-1.5 rounded-lg bg-orange-600 hover:bg-orange-500 text-white text-xs font-bold shadow-lg shadow-orange-900/50 transition-all border border-orange-400/50"
                        >
                          <Search className="w-3.5 h-3.5" /> Review Report
                        </button>
                      )}
                    </div>

                  </div>
                </div>

              </div>
            </div>
          ))}

          {filteredEvents.length === 0 && filter !== 'all' && (
            <p className="pl-8 text-sm text-slate-500 italic">No events found for this filter.</p>
          )}

        </div>
      </div>
    </div>
  );
}
