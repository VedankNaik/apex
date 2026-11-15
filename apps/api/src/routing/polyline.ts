import type { LonLat } from './providers';

/**
 * Decodes an encoded polyline into `[lon, lat]` pairs. The encoding stores
 * `lat, lon`, so the pair is flipped to match GeoJSON. Valhalla uses 6 digits
 * of precision, Google's original uses 5.
 */
export function decodePolyline(encoded: string, precision: 5 | 6): LonLat[] {
  const factor = 10 ** precision;
  const points: LonLat[] = [];
  let index = 0;
  let lat = 0;
  let lon = 0;

  const readDelta = (): number => {
    let result = 0;
    let shift = 0;
    let byte: number;
    do {
      byte = encoded.charCodeAt(index++) - 63;
      result |= (byte & 0x1f) << shift;
      shift += 5;
    } while (byte >= 0x20);
    return result & 1 ? ~(result >> 1) : result >> 1;
  };

  while (index < encoded.length) {
    lat += readDelta();
    lon += readDelta();
    points.push([lon / factor, lat / factor]);
  }
  return points;
}
