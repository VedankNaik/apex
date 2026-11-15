import { useEffect, useRef } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import type { LineString, Position } from '@apex/contracts';
import { ROUTE_COLOR } from '@/lib/route-style';
import { addOsmTiles, toLatLngs } from './leaflet';

export interface DrawRouteMapProps {
  waypoints: Position[];
  /** The road-following line planned through the waypoints, if there is one. */
  geometry: LineString | null;
  onAdd: (position: Position) => void;
  onMove: (index: number, position: Position) => void;
  className?: string;
}

/** Roughly the middle of India, wide enough to start from anywhere. */
const START_VIEW: L.LatLngTuple = [20.59, 78.96];
const START_ZOOM = 5;

const toPosition = ({ lat, lng }: L.LatLng): Position => [lng, lat];

function waypointIcon(number: number): L.DivIcon {
  return L.divIcon({
    className: '',
    html: `<div style="width:28px;height:28px;border-radius:9999px;background:${ROUTE_COLOR};color:#fff;border:2px solid #fff;box-shadow:0 1px 4px rgba(0,0,0,.4);display:flex;align-items:center;justify-content:center;font:600 12px sans-serif">${number}</div>`,
    iconSize: [28, 28],
    iconAnchor: [14, 14],
  });
}

/**
 * A map to draw a route on: tap to place a waypoint, drag one to move it. The
 * planned line is drawn under the waypoints. Taps and drags work the same on
 * touch and with a mouse.
 */
export function DrawRouteMap({ waypoints, geometry, onAdd, onMove, className }: DrawRouteMapProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const markersRef = useRef<L.Marker[]>([]);
  const lineRef = useRef<L.Polyline | null>(null);
  // The map outlives renders; its handlers always call the latest props.
  const handlers = useRef({ onAdd, onMove });
  handlers.current = { onAdd, onMove };
  const framed = useRef(false);

  useEffect(() => {
    const map = L.map(containerRef.current!, { zoomControl: false }).setView(
      START_VIEW,
      START_ZOOM,
    );
    L.control.zoom({ position: 'topright' }).addTo(map);
    addOsmTiles(map);
    map.on('click', (event: L.LeafletMouseEvent) =>
      handlers.current.onAdd(toPosition(event.latlng)),
    );
    mapRef.current = map;
    return () => {
      map.remove();
      mapRef.current = null;
      markersRef.current = [];
      lineRef.current = null;
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current!;
    markersRef.current.forEach((marker) => marker.remove());
    markersRef.current = waypoints.map(([lon, lat], index) => {
      const marker = L.marker([lat, lon], {
        icon: waypointIcon(index + 1),
        draggable: true,
        keyboard: false,
        title: `Waypoint ${index + 1}`,
      }).addTo(map);
      marker.on('dragend', () => handlers.current.onMove(index, toPosition(marker.getLatLng())));
      // A tap on a waypoint is not a tap on the map beneath it.
      marker.on('click', (event) => L.DomEvent.stopPropagation(event));
      return marker;
    });
  }, [waypoints]);

  useEffect(() => {
    const map = mapRef.current!;
    lineRef.current?.remove();
    lineRef.current = null;
    if (!geometry) return;
    const line = L.polyline(toLatLngs(geometry), { color: ROUTE_COLOR, weight: 4 }).addTo(map);
    line.bringToBack();
    lineRef.current = line;
    // Frame the first plan; after that the contributor owns the view.
    if (!framed.current) {
      framed.current = true;
      map.fitBounds(line.getBounds(), { padding: [32, 32] });
    }
  }, [geometry]);

  return <div ref={containerRef} className={className} />;
}
