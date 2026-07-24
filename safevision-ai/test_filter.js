const cameras = [
  {
    "id": "cam_mrj8keon_hrtf",
    "camera_name": "camera 1",
    "location": "home",
    "stream_url": "http://10.43.80.164:8080/video",
    "station_id": "68a90228-bb21-462c-886c-3d13ecbebde6",
    "status": "online",
    "last_active": "2026-07-13T13:06:21.06949+00:00",
    "latitude": null,
    "longitude": null,
    "district": "Bengaluru Urban",
    "state": "Karnataka",
    "snapshot_url": null,
    "is_online": true,
    "created_at": "2026-07-13T13:06:21.06949+00:00"
  }
];

const stationMap = new Map();
const searchQuery = '';
const statusFilter = 'all';
const stateFilter = 'all';
const districtFilter = 'all';
const cityFilter = 'all';
const stationFilter = 'all';

const filteredCameras = cameras.filter((c) => {
  const lowerQ = searchQuery.toLowerCase();
  const station = stationMap.get(c.station_id);
  const stationName = station?.station_name || '';
  const matchesSearch = !searchQuery || 
    c.id.toLowerCase().includes(lowerQ) || 
    c.location.toLowerCase().includes(lowerQ) || 
    c.camera_name.toLowerCase().includes(lowerQ) ||
    (c.district || '').toLowerCase().includes(lowerQ) ||
    (c.state || '').toLowerCase().includes(lowerQ) ||
    stationName.toLowerCase().includes(lowerQ);
  const matchesStatus = statusFilter === 'all' || c.status === statusFilter;
  const matchesState = stateFilter === 'all' || c.state === stateFilter;
  const matchesDistrict = districtFilter === 'all' || c.district === districtFilter;
  const matchesCity = cityFilter === 'all' || (station?.city || '').toLowerCase() === cityFilter.toLowerCase();
  const matchesStation = stationFilter === 'all' || c.station_id === stationFilter;
  return matchesSearch && matchesStatus && matchesState && matchesDistrict && matchesCity && matchesStation;
});

console.log("Filtered Length:", filteredCameras.length);
