import { useEffect, useRef } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import type { BoundingBox, LineString } from '@apex/contracts';

/** What the map needs to draw a route — nothing provider-specific. */
export interface MapRoute {
  id: string;
  geometry: LineString;
}

export interface RouteMapProps {
  routes: MapRoute[];
  selectedRouteId: string | null;
  /** A route's line was tapped, or `null` when the bare map was. */
  onSelectRoute: (routeId: string | null) => void;
  /** Fires once the map is laid out, then after every pan or zoom settles. */
  onViewportChange: (bbox: BoundingBox) => void;
  className?: string;
}

/** Centre of India — the whole country fits at the initial zoom. */
const INITIAL_CENTER: L.LatLngTuple = [22.5, 79];
const INITIAL_ZOOM = 5;

const ROUTE_COLOR = '#2563eb';
const SELECTED_ROUTE_COLOR = '#ea580c';
const TAP_TOLERANCE_PX = 10;

/**
 * The map, drawn with Leaflet and OpenStreetMap tiles. This is the only module
 * that knows about Leaflet (ADR-0001: swappable to Google Maps or Mapbox later),
 * so its props speak GeoJSON and bounding boxes, never Leaflet types.
 */
export function RouteMap({
  routes,
  selectedRouteId,
  onSelectRoute,
  onViewportChange,
  className,
}: RouteMapProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const routesLayerRef = useRef<L.LayerGroup | null>(null);

  // Leaflet listeners are bound once, so they read the latest callbacks from here.
  const callbacksRef = useRef({ onSelectRoute, onViewportChange });
  useEffect(() => {
    callbacksRef.current = { onSelectRoute, onViewportChange };
  });

  useEffect(() => {
    const map = L.map(containerRef.current!, {
      zoomControl: false,
      // A route line is a few pixels wide; the tolerance makes it tappable by a finger.
      renderer: L.canvas({ tolerance: TAP_TOLERANCE_PX }),
    }).setView(INITIAL_CENTER, INITIAL_ZOOM);
    L.control.zoom({ position: 'topright' }).addTo(map);
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
    }).addTo(map);

    const reportViewport = () => {
      const bounds = map.getBounds();
      callbacksRef.current.onViewportChange({
        minLon: bounds.getWest(),
        minLat: bounds.getSouth(),
        maxLon: bounds.getEast(),
        maxLat: bounds.getNorth(),
      });
    };
    map.on('moveend', reportViewport);
    map.on('click', () => callbacksRef.current.onSelectRoute(null));
    map.whenReady(reportViewport);

    mapRef.current = map;
    routesLayerRef.current = L.layerGroup().addTo(map);
    return () => {
      map.remove();
      mapRef.current = null;
      routesLayerRef.current = null;
    };
  }, []);

  useEffect(() => {
    const layer = routesLayerRef.current;
    if (!layer) return;

    layer.clearLayers();
    let selectedLine: L.Polyline | undefined;
    for (const route of routes) {
      const selected = route.id === selectedRouteId;
      const line = L.polyline(
        // GeoJSON is [lon, lat]; Leaflet wants [lat, lon].
        route.geometry.coordinates.map(([lon, lat]) => [lat, lon] as L.LatLngTuple),
        { color: selected ? SELECTED_ROUTE_COLOR : ROUTE_COLOR, weight: selected ? 6 : 4 },
      );
      line.on('click', (event) => {
        // Keep the map's own click handler from deselecting straight away.
        L.DomEvent.stopPropagation(event);
        callbacksRef.current.onSelectRoute(route.id);
      });
      line.addTo(layer);
      if (selected) selectedLine = line;
    }
    selectedLine?.bringToFront();
  }, [routes, selectedRouteId]);

  return <div ref={containerRef} className={className} />;
}
