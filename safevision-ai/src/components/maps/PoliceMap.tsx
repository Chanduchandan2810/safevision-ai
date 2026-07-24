'use client';

// ============================================================
// SafeVision AI — Police Stations Map Visualization
// ============================================================

import React, { useMemo } from 'react';
import SurveillanceMap from '@/components/maps/SurveillanceMap';
import type { PoliceStation } from '@/types/database.types';
import type { MapMarker } from '@/services/geo/mapService';

interface PoliceMapProps {
  stations: PoliceStation[];
  className?: string;
  focusLocation?: { latitude: number; longitude: number };
}

export default function PoliceMap({ stations, className, focusLocation }: PoliceMapProps) {
  const mapData = useMemo(() => {
    const markers: MapMarker[] = [];
    const coverageCircles: { lat: number; lng: number; radiusKm: number }[] = [];

    stations.forEach(s => {
      if (s.latitude && s.longitude) {
        markers.push({
          id: s.id,
          type: 'station',
          latitude: s.latitude,
          longitude: s.longitude,
          title: s.station_name,
          subtitle: `${s.district}, ${s.state}`,
        });

        // Add 5km jurisdiction radius for each station
        if (s.approval_status === 'approved') {
          coverageCircles.push({
            lat: s.latitude,
            lng: s.longitude,
            radiusKm: 5.0 // 5km jurisdiction proxy
          });
        }
      }
    });

    return { markers, coverageCircles };
  }, [stations]);

  return (
    <div className={className}>
      <SurveillanceMap 
        markers={mapData.markers} 
        coverageCircles={mapData.coverageCircles}
        focusPoint={focusLocation}
      />
    </div>
  );
}
