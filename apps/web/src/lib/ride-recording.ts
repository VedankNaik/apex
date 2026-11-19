import { haversineKm } from '@apex/contracts';

/** One position the phone reported while recording. `time` is ms since the epoch. */
export interface Fix {
  lat: number;
  lon: number;
  time: number;
}

/**
 * How long the phone can go without a position before the track has a gap.
 * A moving phone reports about once a second, so this is a lost signal, a locked
 * screen or a switched app, not a stop at a junction.
 */
export const GAP_MS = 30_000;

/** The fixes split wherever the recording went quiet for `GAP_MS` or more. */
function segmentsOf(fixes: Fix[]): Fix[][] {
  const segments: Fix[][] = [];
  for (const fix of fixes) {
    const current = segments[segments.length - 1];
    if (current && fix.time - current[current.length - 1].time < GAP_MS) current.push(fix);
    else segments.push([fix]);
  }
  return segments;
}

/**
 * A plain GPX 1.1 track of the recording: no altitude (the phone's is too rough;
 * the elevation lookup fills it in when the route publishes) and no times. Each
 * gap starts a new track segment, and no point is invented to cross it.
 */
export function recordingToGpx(fixes: Fix[]): string {
  const segments = segmentsOf(fixes)
    .map((segment) => {
      const points = segment
        .map(({ lat, lon }) => `      <trkpt lat="${lat}" lon="${lon}"/>`)
        .join('\n');
      return `    <trkseg>\n${points}\n    </trkseg>`;
    })
    .join('\n');

  return `<?xml version="1.0" encoding="UTF-8"?>
<gpx version="1.1" creator="Apex" xmlns="http://www.topografix.com/GPX/1/1">
  <trk>
${segments}
  </trk>
</gpx>
`;
}

export interface RecordingStats {
  points: number;
  gaps: number;
  /** Ridden distance: each segment on its own, so a gap adds nothing. */
  distanceKm: number;
}

export function recordingStats(fixes: Fix[]): RecordingStats {
  const segments = segmentsOf(fixes);
  let distanceKm = 0;
  for (const segment of segments) {
    for (let i = 1; i < segment.length; i++) {
      distanceKm += haversineKm(
        [segment[i - 1].lon, segment[i - 1].lat],
        [segment[i].lon, segment[i].lat],
      );
    }
  }
  return { points: fixes.length, gaps: Math.max(0, segments.length - 1), distanceKm };
}
