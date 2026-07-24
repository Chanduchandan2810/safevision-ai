'use client';

// ============================================================
// SafeVision AI — Alert Map Visualization
// ============================================================

import React, { useMemo } from 'react';
import SurveillanceMap from '@/components/maps/SurveillanceMap';
import type { Alert } from '@/types/database.types';
import type { MapMarker } from '@/services/geo/mapService';

interface AlertMapProps {
  alerts: Alert[];
  className?: string;
  focusLocation?: { latitude: number; longitude: number };
}

export default function AlertMap({ alerts, className, focusLocation }: AlertMapProps) {
  const mapData = useMemo(() => {
    const markers: MapMarker[] = [];
    const heatmapPoints: { lat: number; lng: number; intensity: number }[] = [];

    alerts.forEach(a => {
      if (a.latitude && a.longitude) {
        markers.push({
          id: a.id,
          type: 'alert',
          latitude: a.latitude,
          longitude: a.longitude,
          title: `Alert: ${a.person_name}`,
          subtitle: a.location,
          metadata: { confidence: a.confidence, status: a.status }
        });

        // Add to heatmap to show clusters of alerts
        heatmapPoints.push({
          lat: a.latitude,
          lng: a.longitude,
          intensity: a.confidence / 100 // High confidence = hot red
        });
      }
    });

    return { markers, heatmapPoints };
  }, [alerts]);

  return (
    <div className={className}>
      <SurveillanceMap 
        markers={mapData.markers} 
        heatmapPoints={mapData.heatmapPoints}
        focusPoint={focusLocation}
      />
    </div>
  );
}
