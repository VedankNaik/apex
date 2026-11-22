import { useEffect, useRef } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import type { LineString } from '@apex/contracts';
import { ROUTE_COLOR } from '@/lib/route-style';
import { addOsmTiles, toLatLngs } from './leaflet';

export interface RidesMapProps {
  /** The lines to draw, each once however often it was ridden. Must not be empty. */
  geometries: LineString[];
  className?: string;
}

/** Keeps the lines clear of the map's edges and its zoom control. */
const FIT_PADDING: L.PointTuple = [24, 24];

/**
 * Every route a Member has ridden on one small map, framed to fit them all.
 * The scroll wheel scrolls the page rather than zooming the map it sits in.
 */
export function RidesMap({ geometries, className }: RidesMapProps) {
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const map = L.map(containerRef.current!, { zoomControl: false, scrollWheelZoom: false });
    L.control.zoom({ position: 'topright' }).addTo(map);
    addOsmTiles(map);

    const lines = geometries.map((geometry) =>
      L.polyline(toLatLngs(geometry), { color: ROUTE_COLOR, weight: 4 }).addTo(map),
    );
    map.fitBounds(L.featureGroup(lines).getBounds(), { padding: FIT_PADDING });

    return () => {
      map.remove();
    };
  }, [geometries]);

  return <div ref={containerRef} className={className} />;
}
