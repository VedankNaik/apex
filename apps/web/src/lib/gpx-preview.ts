import { gpx } from '@tmcw/togeojson';
import { MAX_GPX_BYTES, positionSchema, type LineString } from '@apex/contracts';

export type GpxPreview = { ok: true; geometry: LineString } | { ok: false; error: string };

/** The upload ceiling as contributors read it, e.g. `10 MB`. */
export const MAX_GPX_SIZE = `${MAX_GPX_BYTES / (1024 * 1024)} MB`;

/**
 * The preview of a file the contributor picked. A file the API would turn away
 * for its name or size is refused here first, without reading it.
 */
export async function readGpxFile(file: File): Promise<GpxPreview> {
  // `accept` on the file input is only a hint the file dialog may ignore.
  if (!file.name.toLowerCase().endsWith('.gpx')) {
    return { ok: false, error: 'Choose a .gpx file.' };
  }
  if (file.size > MAX_GPX_BYTES) {
    return { ok: false, error: `This GPX file is over the ${MAX_GPX_SIZE} upload limit.` };
  }
  return parseGpxPreview(await file.text());
}

/**
 * The line a GPX file would be stored as, read in the browser so the contributor
 * sees their route before uploading it. Joins every track segment and planned
 * route in file order, as the API does; the API still has the final say.
 */
export function parseGpxPreview(text: string): GpxPreview {
  const xml = new DOMParser().parseFromString(text, 'application/xml');
  // DOMParser doesn't throw on malformed XML; it hands back an error document.
  if (xml.getElementsByTagName('parsererror').length > 0) {
    return { ok: false, error: "This file isn't a GPX file." };
  }

  const coordinates = gpx(xml).features.flatMap((feature) => {
    const { geometry } = feature;
    if (geometry?.type === 'LineString') return geometry.coordinates;
    if (geometry?.type === 'MultiLineString') return geometry.coordinates.flat();
    return [];
  });
  if (coordinates.length < 2) {
    return { ok: false, error: 'This GPX file has no track or route with at least two points.' };
  }

  // Elevation is dropped: the preview is drawn flat, as the route is stored.
  const positions = coordinates.map(([lon, lat]): [number, number] => [lon, lat]);
  // The contract's own bounds, the same ones the API rejects an upload by.
  const invalid = positions.find((position) => !positionSchema.safeParse(position).success);
  if (invalid) {
    return {
      ok: false,
      error: `This GPX file has a point off the map: lon ${invalid[0]}, lat ${invalid[1]}.`,
    };
  }

  return { ok: true, geometry: { type: 'LineString', coordinates: positions } };
}
