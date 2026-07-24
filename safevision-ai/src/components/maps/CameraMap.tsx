'use client';

// ============================================================
// SafeVision AI — Camera Map Visualization
// ============================================================

import React, { useMemo } from 'react';
import SurveillanceMap from '@/components/maps/SurveillanceMap';
import type { Camera } from '@/types/database.types';
import type { MapMarker } from '@/services/geo/mapService';

interface CameraMapProps {
  cameras: Camera[];
  className?: string;
  focusLocation?: { latitude: number; longitude: number };
}

export default function CameraMap({ cameras, className, focusLocation }: CameraMapProps) {
  const mapData = useMemo(() => {
    const markers: MapMarker[] = [];
    const coverageCircles: { lat: number; lng: number; radiusKm: number }[] = [];

    cameras.forEach(c => {
      if (c.latitude && c.longitude) {
        markers.push({
          id: c.id,
          type: 'camera',
          latitude: c.latitude,
          longitude: c.longitude,
          title: c.camera_name,
          subtitle: `Status: ${c.status}`,
          metadata: { status: c.status }
        });

        // Add 500m coverage radius for each camera if it's online
        if (c.status === 'online') {
          coverageCircles.push({
            lat: c.latitude,
            lng: c.longitude,
            radiusKm: 0.5 // 500 meters
          });
        }
      }
    });

    return { markers, coverageCircles };
  }, [cameras]);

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
