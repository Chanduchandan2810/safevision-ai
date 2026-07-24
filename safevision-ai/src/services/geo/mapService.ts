// ============================================================
// SafeVision AI — Geographic Logic & Math Services
// ============================================================

import type { Alert, Camera, MissingPerson, PoliceStation, PublicReport } from '@/types/database.types';

export interface GeoPoint {
  latitude: number;
  longitude: number;
}

export interface MapMarker extends GeoPoint {
  id: string;
  type: 'station' | 'camera' | 'alert' | 'report' | 'missing_person' | 'needs_review';
  title: string;
  subtitle?: string;
  metadata?: any;
}

/**
 * Calculates the great-circle distance between two points on the Earth's surface
 * using the Haversine formula. Returns distance in kilometers.
 */
export function calculateDistance(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number
): number {
  if (lat1 === lat2 && lon1 === lon2) return 0;

  const R = 6371; // Radius of the earth in km
  const dLat = deg2rad(lat2 - lat1);
  const dLon = deg2rad(lon2 - lon1);
  
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(deg2rad(lat1)) * Math.cos(deg2rad(lat2)) *
    Math.sin(dLon / 2) * Math.sin(dLon / 2);
    
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  const d = R * c; // Distance in km
  return Number(d.toFixed(2));
}

function deg2rad(deg: number): number {
  return deg * (Math.PI / 180);
}

/**
 * Finds the nearest police station from a given coordinate.
 */
export function findNearestStation(
  lat: number,
  lng: number,
  stations: PoliceStation[]
): PoliceStation | null {
  if (!stations.length) return null;

  let nearest: PoliceStation | null = null;
  let minDistance = Infinity;

  stations.forEach(station => {
    if (station.latitude && station.longitude) {
      const dist = calculateDistance(lat, lng, station.latitude, station.longitude);
      if (dist < minDistance) {
        minDistance = dist;
        nearest = station;
      }
    }
  });

  return nearest;
}

/**
 * Finds cameras within a specified radius (in km).
 */
export function findNearbyCameras(
  lat: number,
  lng: number,
  radiusKm: number,
  cameras: Camera[]
): Camera[] {
  return cameras.filter(camera => {
    if (camera.latitude && camera.longitude) {
      const dist = calculateDistance(lat, lng, camera.latitude, camera.longitude);
      return dist <= radiusKm;
    }
    return false;
  });
}

/**
 * Generates an ordered array of points to estimate a travel path.
 * Merges last seen location, verified reports, and alerts chronologically.
 */
export function estimateTravelPath(
  person: MissingPerson,
  reports: PublicReport[],
  alerts: Alert[]
): GeoPoint[] {
  const points: (GeoPoint & { time: number })[] = [];

  // 1. Add Last Seen
  if (person.last_seen_lat && person.last_seen_lng) {
    points.push({
      latitude: person.last_seen_lat,
      longitude: person.last_seen_lng,
      time: new Date(person.last_seen_date).getTime()
    });
  }

  // 2. Add Verified Reports
  const verifiedReports = reports.filter(r => r.detected_person_id === person.id && r.status === 'reviewed');
  verifiedReports.forEach(r => {
    if (r.gps_lat && r.gps_lng) {
      points.push({
        latitude: r.gps_lat,
        longitude: r.gps_lng,
        time: new Date(r.report_time).getTime()
      });
    }
  });

  // 3. Add Alerts
  const personAlerts = alerts.filter(a => a.person_id === person.id);
  personAlerts.forEach(a => {
    if (a.latitude && a.longitude) {
      points.push({
        latitude: a.latitude,
        longitude: a.longitude,
        time: new Date(a.created_at).getTime()
      });
    }
  });

  // Sort chronologically
  points.sort((a, b) => a.time - b.time);

  // Return coordinates only
  return points.map(p => ({ latitude: p.latitude, longitude: p.longitude }));
}

/**
 * Calculates map bounds (min/max lat/lng) for a given set of markers 
 * to auto-center and zoom the map.
 */
export function calculateMapBounds(markers: GeoPoint[]): {
  center: GeoPoint;
  minLat: number; maxLat: number;
  minLng: number; maxLng: number;
  latSpan: number; lngSpan: number;
} | null {
  if (!markers.length) return null;

  let minLat = Infinity;
  let maxLat = -Infinity;
  let minLng = Infinity;
  let maxLng = -Infinity;

  markers.forEach(m => {
    if (m.latitude < minLat) minLat = m.latitude;
    if (m.latitude > maxLat) maxLat = m.latitude;
    if (m.longitude < minLng) minLng = m.longitude;
    if (m.longitude > maxLng) maxLng = m.longitude;
  });

  // Add a small padding if it's a single point
  if (minLat === maxLat) { minLat -= 0.05; maxLat += 0.05; }
  if (minLng === maxLng) { minLng -= 0.05; maxLng += 0.05; }

  return {
    center: {
      latitude: (minLat + maxLat) / 2,
      longitude: (minLng + maxLng) / 2
    },
    minLat, maxLat, minLng, maxLng,
    latSpan: maxLat - minLat,
    lngSpan: maxLng - minLng
  };
}
