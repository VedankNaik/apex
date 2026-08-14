import { sql } from 'drizzle-orm';
import { customType } from 'drizzle-orm/pg-core';

/** A GeoJSON LineString — the shape a route's geometry takes in application code. */
export type LineStringGeoJson = {
  type: 'LineString';
  coordinates: [number, number][];
};

const WKB_LINESTRING = 2;
const EWKB_SRID_FLAG = 0x20000000;
const EWKB_Z_FLAG = 0x80000000;
const EWKB_M_FLAG = 0x40000000;

/**
 * Decodes the EWKB hex string PostGIS returns for a geometry column into GeoJSON.
 * Only 2D LineStrings are supported — the one geometry Apex stores. Anything with
 * a Z or M ordinate is rejected rather than read as if it were flat, because the
 * extra ordinate would shift every point after the first.
 */
export function parseEwkbLineString(hex: string): LineStringGeoJson {
  const buffer = Buffer.from(hex, 'hex');
  if (buffer.length < 9) {
    throw new Error(`Not a valid EWKB geometry: ${hex.slice(0, 32)}`);
  }

  const littleEndian = buffer.readUInt8(0) === 1;
  const readUInt32 = (offset: number) =>
    littleEndian ? buffer.readUInt32LE(offset) : buffer.readUInt32BE(offset);
  const readDouble = (offset: number) =>
    littleEndian ? buffer.readDoubleLE(offset) : buffer.readDoubleBE(offset);

  const typeWord = readUInt32(1);
  // EWKB puts the dimensions in high flag bits; ISO WKB adds 1000/2000/3000 instead.
  const isoType = typeWord & 0x0fffffff;
  const geometryType = isoType % 1000;
  const isoDimension = Math.floor(isoType / 1000);

  if (geometryType !== WKB_LINESTRING) {
    throw new Error(`Expected a LineString geometry, got WKB type ${geometryType}`);
  }
  if (isoDimension !== 0 || (typeWord & EWKB_Z_FLAG) !== 0 || (typeWord & EWKB_M_FLAG) !== 0) {
    throw new Error('Expected a 2D LineString; geometries with Z or M ordinates are not stored');
  }

  // The SRID word is only present when the flag is set; skip past it either way.
  let offset = 5 + ((typeWord & EWKB_SRID_FLAG) === EWKB_SRID_FLAG ? 4 : 0);
  const pointCount = readUInt32(offset);
  offset += 4;

  const coordinates: [number, number][] = [];
  for (let i = 0; i < pointCount; i += 1) {
    coordinates.push([readDouble(offset), readDouble(offset + 8)]);
    offset += 16;
  }

  return { type: 'LineString', coordinates };
}

/**
 * `geometry(LineString, <srid>)` column that reads and writes GeoJSON.
 * Writes go through `ST_GeomFromGeoJSON`; reads decode the EWKB PostGIS returns,
 * so a plain `select()` yields usable coordinates without an `ST_AsGeoJSON` cast.
 */
export const lineString = customType<{
  data: LineStringGeoJson;
  driverData: string;
  config: { srid: number };
}>({
  dataType(config) {
    return `geometry(LineString,${config?.srid ?? 4326})`;
  },
  toDriver(value) {
    return sql`ST_GeomFromGeoJSON(${JSON.stringify(value)})`;
  },
  fromDriver(value) {
    return parseEwkbLineString(value);
  },
});
