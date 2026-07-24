'use client';

// ============================================================
// SafeVision AI — Public Person Card Component
// ============================================================

import React from 'react';
import Link from 'next/link';
import { User, MapPin, Calendar, ArrowRight } from 'lucide-react';
import { MissingPerson } from '@/types/database.types';
import { cn, formatDate } from '@/lib/utils';
import StatusBadge from '../shared/StatusBadge';

interface PersonCardProps {
  person: MissingPerson;
  delay?: number;
}

export default function PersonCard({ person, delay = 0 }: PersonCardProps) {
  return (
    <Link 
      href={`/missing-persons/${person.id}`}
      className="public-card group overflow-hidden block animate-fade-in"
      style={{ animationDelay: `${delay * 0.06}s` }}
    >
      {/* Image container */}
      <div className="relative h-56 bg-gradient-to-br from-slate-900 to-slate-800 flex items-center justify-center overflow-hidden">
        {person.images?.[0] ? (
          <img 
            src={person.images[0]} 
            alt={person.full_name} 
            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
            onError={(e) => {
              (e.target as HTMLImageElement).style.display = 'none';
              (e.target as HTMLImageElement).nextElementSibling?.classList.remove('hidden');
            }}
          />
        ) : null}
        
        {/* Fallback avatar */}
        <div className={cn("absolute inset-0 flex items-center justify-center bg-slate-800", person.images?.[0] ? 'hidden' : '')}>
          <User className="w-16 h-16 text-slate-600" />
        </div>

        {/* Top badges */}
        <div className="absolute top-3 right-3 flex flex-col gap-2 items-end">
          <StatusBadge status={person.status} />
        </div>

        {/* Bottom info strip in image */}
        <div className="absolute bottom-0 left-0 right-0 bg-gradient-to-t from-black/80 to-transparent p-4 text-white">
          <h3 className="text-xl font-bold tracking-tight mb-1">{person.full_name}</h3>
          <p className="text-sm text-slate-300 font-medium">{person.age} years old • {person.gender}</p>
        </div>
      </div>

      {/* Details */}
      <div className="p-5">
        <div className="space-y-3">
          <div className="flex items-start gap-2 text-sm text-slate-400">
            <MapPin className="w-4 h-4 text-cyan-400 shrink-0 mt-0.5" />
            <span className="line-clamp-1">Last seen: {person.last_seen_location}</span>
          </div>
          <div className="flex items-start gap-2 text-sm text-slate-400">
            <Calendar className="w-4 h-4 text-slate-500 shrink-0 mt-0.5" />
            <span>Missing since: {formatDate(person.last_seen_date)}</span>
          </div>
          
          <p className="text-sm text-slate-500 line-clamp-2 mt-2 pt-3 border-t border-slate-700/30">
            {person.description}
          </p>
        </div>

        <div className="mt-5 pt-4 border-t border-slate-700/30 flex justify-between items-center text-sm font-medium text-cyan-400 group-hover:text-cyan-300 transition-colors">
          View Full Profile
          <ArrowRight className="w-4 h-4 transform group-hover:translate-x-1 transition-transform" />
        </div>
      </div>
    </Link>
  );
}
