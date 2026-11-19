// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { parseGpxPreview } from '@/lib/gpx-preview';
import { GAP_MS, recordingStats, recordingToGpx, type Fix } from '@/lib/ride-recording';

const T0 = Date.UTC(2026, 10, 19, 6, 0, 0);

function fix(lat: number, lon: number, secondsIn: number): Fix {
  return { lat, lon, time: T0 + secondsIn * 1000 };
}

function segmentsOf(gpx: string): Element[] {
  const xml = new DOMParser().parseFromString(gpx, 'application/xml');
  return [...xml.getElementsByTagName('trkseg')];
}

describe('recordingToGpx', () => {
  it('writes the points in order as one track segment, with no altitude', () => {
    const gpx = recordingToGpx([fix(13.246853, 77.709965, 0), fix(13.24598, 77.712137, 1)]);

    const segments = segmentsOf(gpx);
    expect(segments).toHaveLength(1);
    const points = [...segments[0].getElementsByTagName('trkpt')];
    expect(points.map((p) => [p.getAttribute('lat'), p.getAttribute('lon')])).toEqual([
      ['13.246853', '77.709965'],
      ['13.24598', '77.712137'],
    ]);
    expect(gpx).not.toContain('<ele');
    expect(parseGpxPreview(gpx)).toEqual({
      ok: true,
      geometry: {
        type: 'LineString',
        coordinates: [
          [77.709965, 13.246853],
          [77.712137, 13.24598],
        ],
      },
    });
  });

  it('starts a new track segment where the recording stopped for 30 seconds or more', () => {
    const gpx = recordingToGpx([
      fix(15.49, 73.83, 0),
      fix(15.48, 73.84, 1),
      fix(15.4, 73.9, 1 + GAP_MS / 1000),
      fix(15.39, 73.91, 2 + GAP_MS / 1000),
    ]);

    const segments = segmentsOf(gpx);
    expect(segments.map((s) => s.getElementsByTagName('trkpt').length)).toEqual([2, 2]);
  });

  it('keeps the points either side of a gap and adds none between them', () => {
    const gpx = recordingToGpx([fix(15.49, 73.83, 0), fix(15.4, 73.9, 600)]);

    expect(segmentsOf(gpx).map((s) => s.getElementsByTagName('trkpt').length)).toEqual([1, 1]);
    expect(gpx.match(/<trkpt /g)).toHaveLength(2);
  });

  it('keeps a pause shorter than the gap inside its segment', () => {
    const gpx = recordingToGpx([fix(15.49, 73.83, 0), fix(15.48, 73.84, GAP_MS / 1000 - 1)]);

    expect(segmentsOf(gpx)).toHaveLength(1);
  });
});

describe('recordingStats', () => {
  it('counts the points and the gaps', () => {
    expect(
      recordingStats([
        fix(15.49, 73.83, 0),
        fix(15.48, 73.84, 1),
        fix(15.4, 73.9, 300),
        fix(15.3, 73.9, 900),
      ]),
    ).toMatchObject({ points: 4, gaps: 2 });
  });

  it('measures distance along each segment, not across a gap', () => {
    const stats = recordingStats([
      fix(0, 0, 0),
      fix(0.01, 0, 1),
      fix(5, 5, 600),
      fix(5.01, 5, 601),
    ]);

    // Two legs of 0.01° of latitude, about 1.11 km each.
    expect(stats.distanceKm).toBeCloseTo(2.22, 1);
  });
});
