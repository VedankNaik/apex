import type { LonLat } from './providers';

/** A GPX 1.1 track of `points`, with `elevationsM` index for index. */
export function buildGpx(
  name: string,
  points: LonLat[],
  elevationsM: number[],
): Buffer {
  const trackPoints = points
    .map(
      ([lon, lat], i) =>
        `      <trkpt lat="${lat}" lon="${lon}"><ele>${elevationsM[i]}</ele></trkpt>`,
    )
    .join('\n');

  return Buffer.from(
    `<?xml version="1.0" encoding="UTF-8"?>
<gpx version="1.1" creator="Apex" xmlns="http://www.topografix.com/GPX/1/1">
  <trk>
    <name>${escapeXml(name)}</name>
    <trkseg>
${trackPoints}
    </trkseg>
  </trk>
</gpx>
`,
    'utf8',
  );
}

function escapeXml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}
