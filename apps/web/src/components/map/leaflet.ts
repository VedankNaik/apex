import L from 'leaflet';
import type { LineString } from '@apex/contracts';
import { MAX_ZOOM } from '@/lib/map-view';

/** Lays the OpenStreetMap tiles every Apex map is drawn on. */
export function addOsmTiles(map: L.Map): void {
  L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
    maxZoom: MAX_ZOOM,
    // A CORS request, so the service worker can cache the tile (it won't keep
    // an opaque response).
    crossOrigin: true,
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
  }).addTo(map);
}

/** GeoJSON is [lon, lat]; Leaflet wants [lat, lon]. */
export function toLatLngs(geometry: LineString): L.LatLngTuple[] {
  return geometry.coordinates.map(([lon, lat]) => [lat, lon]);
}
