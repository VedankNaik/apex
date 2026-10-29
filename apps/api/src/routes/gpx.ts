import { UnprocessableEntityException } from '@nestjs/common';
import { gpx } from '@tmcw/togeojson';
import { DOMParser } from '@xmldom/xmldom';
import { positionSchema } from '@apex/contracts';
import type { LineStringGeoJson } from '@apex/db';

/** Mean Earth radius — the sphere the haversine distance is measured on. */
const EARTH_RADIUS_KM = 6371;

/** `[lon, lat]`, optionally followed by elevation in metres. */
type Position = number[];

export interface ParsedGpx {
  geometry: LineStringGeoJson;
  distanceKm: number;
  elevationGainM: number;
  /** Elevation at each geometry point, or null if any point lacks one. */
  elevationsM: number[] | null;
}

/**
 * Turns an uploaded GPX file into the route's stored path and stats. Every
 * track segment and planned route in the file is joined into one line, in file
 * order; distance and climb are summed per segment, so the jump between two
 * segments (a paused recording) isn't ridden.
 *
 * Throws 422 for anything that isn't a GPX path riders could follow.
 */
export function parseGpx(file: Buffer): ParsedGpx {
  const segments = readSegments(file);
  const points = segments.flat();
  if (points.length < 2) {
    throw new UnprocessableEntityException(
      'GPX must contain a track or route with at least two points',
    );
  }

  // The contract's own bounds, so upload and response can't disagree on range.
  const invalid = points.find(
    ([lon, lat]) => !positionSchema.safeParse([lon, lat]).success,
  );
  if (invalid) {
    throw new UnprocessableEntityException(
      `GPX point out of range: lon ${invalid[0]}, lat ${invalid[1]}`,
    );
  }

  return {
    // Elevation is dropped: geometry is a 2D `geometry(LineString, 4326)`.
    geometry: {
      type: 'LineString',
      coordinates: points.map(([lon, lat]) => [lon, lat]),
    },
    distanceKm: round(sum(segments.map(segmentDistanceKm)), 2),
    elevationGainM: Math.round(sum(segments.map(segmentElevationGainM))),
    // A profile with gaps would draw a misleading line, so it's all or nothing.
    elevationsM: points.every((point) => point[2] !== undefined)
      ? points.map((point) => point[2])
      : null,
  };
}

function readSegments(file: Buffer): Position[][] {
  let document: Document;
  try {
    document = new DOMParser({
      onError: (level, message) => {
        if (level !== 'warning') throw new Error(message);
      },
    }).parseFromString(
      file.toString('utf8'),
      'text/xml',
    ) as unknown as Document;
  } catch {
    throw new UnprocessableEntityException('GPX file is not well-formed XML');
  }

  return gpx(document).features.flatMap((feature) => {
    const { geometry } = feature;
    if (geometry?.type === 'LineString') return [geometry.coordinates];
    if (geometry?.type === 'MultiLineString') return geometry.coordinates;
    return [];
  });
}

function segmentDistanceKm(segment: Position[]): number {
  return sum(pairs(segment).map(([a, b]) => haversineKm(a, b)));
}

/** Total climb. Legs where either end has no elevation are skipped. */
function segmentElevationGainM(segment: Position[]): number {
  return sum(
    pairs(segment).map(([a, b]) =>
      a[2] === undefined || b[2] === undefined ? 0 : Math.max(0, b[2] - a[2]),
    ),
  );
}

function haversineKm([lon1, lat1]: Position, [lon2, lat2]: Position): number {
  const toRad = (degrees: number) => (degrees * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return 2 * EARTH_RADIUS_KM * Math.asin(Math.sqrt(h));
}

function pairs<T>(items: T[]): [T, T][] {
  return items.slice(1).map((item, i) => [items[i], item]);
}

function sum(values: number[]): number {
  return values.reduce((total, value) => total + value, 0);
}

function round(value: number, decimals: number): number {
  const factor = 10 ** decimals;
  return Math.round(value * factor) / factor;
}
