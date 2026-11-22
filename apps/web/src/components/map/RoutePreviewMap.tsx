import { useEffect, useRef } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import type { LineString, PointOfInterest } from '@apex/contracts';
import { POINT_OF_INTEREST_COLORS, POINT_OF_INTEREST_KIND_NAMES } from '@/lib/points-of-interest';
import { ROUTE_COLOR } from '@/lib/route-style';
import { addOsmTiles, toLatLngs } from './leaflet';

export interface RoutePreviewMapProps {
  geometry: LineString;
  /** Places to mark along the route; tapping one names it and its kind. */
  pointsOfInterest?: PointOfInterest[];
  className?: string;
}

/** Keeps the line clear of the map's edges and its zoom control. */
const FIT_PADDING: L.PointTuple = [24, 24];

/**
 * One route on a small map, framed to fit, with its start and finish marked.
 * The scroll wheel scrolls the page rather than zooming the map it sits in.
 */
export function RoutePreviewMap({ geometry, pointsOfInterest, className }: RoutePreviewMapProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const placesLayerRef = useRef<L.LayerGroup | null>(null);

  useEffect(() => {
    const map = L.map(containerRef.current!, { zoomControl: false, scrollWheelZoom: false });
    L.control.zoom({ position: 'topright' }).addTo(map);
    addOsmTiles(map);

    const latLngs = toLatLngs(geometry);
    const line = L.polyline(latLngs, { color: ROUTE_COLOR, weight: 4 }).addTo(map);
    const endpoint = { radius: 6, weight: 2, color: '#ffffff', fillOpacity: 1 };
    L.circleMarker(latLngs[0], { ...endpoint, fillColor: ROUTE_COLOR }).addTo(map);
    L.circleMarker(latLngs[latLngs.length - 1], { ...endpoint, fillColor: '#171717' }).addTo(map);
    map.fitBounds(line.getBounds(), { padding: FIT_PADDING });
    placesLayerRef.current = L.layerGroup().addTo(map);

    return () => {
      map.remove();
      placesLayerRef.current = null;
    };
  }, [geometry]);

  useEffect(() => {
    const layer = placesLayerRef.current;
    if (!layer) return;
    layer.clearLayers();
    for (const place of pointsOfInterest ?? []) {
      const [lon, lat] = place.position;
      L.circleMarker([lat, lon], {
        radius: 7,
        weight: 2,
        color: '#ffffff',
        fillColor: POINT_OF_INTEREST_COLORS[place.kind],
        fillOpacity: 1,
        className: `point-of-interest point-of-interest-${place.kind}`,
      })
        .bindPopup(placePopup(place))
        .addTo(layer);
    }
  }, [geometry, pointsOfInterest]);

  return <div ref={containerRef} className={className} />;
}

/** A place's name and kind. Built from text nodes: names come from OpenStreetMap, not from Apex. */
function placePopup(place: PointOfInterest): HTMLElement {
  const popup = document.createElement('div');
  const kind = POINT_OF_INTEREST_KIND_NAMES[place.kind];
  const name = document.createElement('strong');
  name.textContent = place.name ?? kind;
  popup.append(name);
  if (place.name) {
    popup.append(document.createElement('br'), kind);
  }
  return popup;
}
