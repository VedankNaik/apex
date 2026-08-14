import { describe, expect, it } from 'vitest';
import { parseEwkbLineString } from '@db/schema/geometry';

/**
 * All fixtures come from PostGIS itself, so the expectations have an independent
 * source: SELECT encode(ST_AsEWKB(ST_GeomFromText(<wkt>, 4326)), 'hex');
 */
const PUNE_TO_LONAVALA_EWKB =
  '0102000020e610000003000000ed9e3c2cd4765240a1d634ef388532406666666666665240' +
  '6666666666a63240fc1873d7125a5240c58f31772dc13240';

/** `LINESTRING Z (73.8567 18.5204 560, 73.6 18.65 610)` — three ordinates per point. */
const LINESTRING_Z_EWKB =
  '01020000a0e610000002000000ed9e3c2cd4765240a1d634ef3885324000000000008081' +
  '4066666666666652406666666666a632400000000000108340';

/** `POINT(73.8567 18.5204)` — a geometry, but not the one routes store. */
const POINT_EWKB = '0101000020e6100000ed9e3c2cd4765240a1d634ef38853240';

describe('parseEwkbLineString', () => {
  it('decodes a little-endian EWKB LineString into GeoJSON', () => {
    expect(parseEwkbLineString(PUNE_TO_LONAVALA_EWKB)).toEqual({
      type: 'LineString',
      coordinates: [
        [73.8567, 18.5204],
        [73.6, 18.65],
        [73.4074, 18.7546],
      ],
    });
  });

  it('rejects a 3D LineString rather than misreading its ordinates', () => {
    expect(() => parseEwkbLineString(LINESTRING_Z_EWKB)).toThrow(/2D/);
  });

  it('rejects a geometry that is not a LineString', () => {
    expect(() => parseEwkbLineString(POINT_EWKB)).toThrow(/LineString/);
  });

  it('rejects input too short to be a geometry', () => {
    expect(() => parseEwkbLineString('0102')).toThrow(/EWKB/);
  });
});
