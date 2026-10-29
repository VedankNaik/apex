// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { parseGpxPreview, readGpxFile } from '@/lib/gpx-preview';

function gpx(body: string): string {
  return `<?xml version="1.0" encoding="UTF-8"?>
<gpx version="1.1" creator="Apex test" xmlns="http://www.topografix.com/GPX/1/1">${body}</gpx>`;
}

describe('parseGpxPreview', () => {
  it('reads a recorded track as the line to preview', () => {
    const preview = parseGpxPreview(
      gpx(`<trk><trkseg>
        <trkpt lat="13.246853" lon="77.709965"><ele>902</ele></trkpt>
        <trkpt lat="13.245980" lon="77.712137"><ele>903</ele></trkpt>
      </trkseg></trk>`),
    );

    expect(preview).toEqual({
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

  it('joins paused track segments and planned routes into one line, in file order', () => {
    const preview = parseGpxPreview(
      gpx(`<trk>
        <trkseg><trkpt lat="15.49" lon="73.83"/><trkpt lat="15.40" lon="73.90"/></trkseg>
        <trkseg><trkpt lat="15.35" lon="73.92"/><trkpt lat="15.28" lon="73.96"/></trkseg>
      </trk>
      <rte><rtept lat="15.20" lon="74.00"/><rtept lat="15.10" lon="74.05"/></rte>`),
    );

    expect(preview).toEqual({
      ok: true,
      geometry: {
        type: 'LineString',
        coordinates: [
          [73.83, 15.49],
          [73.9, 15.4],
          [73.92, 15.35],
          [73.96, 15.28],
          [74, 15.2],
          [74.05, 15.1],
        ],
      },
    });
  });

  it('refuses a file that is not XML', () => {
    expect(parseGpxPreview('{"type":"FeatureCollection"}')).toEqual({
      ok: false,
      error: "This file isn't a GPX file.",
    });
  });

  it('refuses a GPX file with no track or route to follow', () => {
    expect(
      parseGpxPreview(gpx('<wpt lat="13.37" lon="77.68"><name>Nandi Hills</name></wpt>')),
    ).toEqual({
      ok: false,
      error: 'This GPX file has no track or route with at least two points.',
    });
  });

  it('refuses a point outside the range of latitude and longitude', () => {
    const preview = parseGpxPreview(
      gpx(`<trk><trkseg>
        <trkpt lat="13.246853" lon="77.709965"/>
        <trkpt lat="132.45980" lon="77.712137"/>
      </trkseg></trk>`),
    );

    expect(preview).toEqual({
      ok: false,
      error: 'This GPX file has a point off the map: lon 77.712137, lat 132.4598.',
    });
  });
});

describe('readGpxFile', () => {
  it('previews the route in a picked .gpx file', async () => {
    const file = new File(
      [
        gpx(
          '<trk><trkseg><trkpt lat="15.49" lon="73.83"/><trkpt lat="15.28" lon="73.96"/></trkseg></trk>',
        ),
      ],
      'goa.GPX',
    );

    expect(await readGpxFile(file)).toEqual({
      ok: true,
      geometry: {
        type: 'LineString',
        coordinates: [
          [73.83, 15.49],
          [73.96, 15.28],
        ],
      },
    });
  });

  it('refuses a file without the .gpx extension', async () => {
    expect(await readGpxFile(new File(['%PDF-1.7'], 'tamhini.pdf'))).toEqual({
      ok: false,
      error: 'Choose a .gpx file.',
    });
  });

  it('refuses a file over the 10 MB upload limit before reading it', async () => {
    const oversized = new File([new Uint8Array(10 * 1024 * 1024 + 1)], 'long-ride.gpx');

    expect(await readGpxFile(oversized)).toEqual({
      ok: false,
      error: 'This GPX file is over the 10 MB upload limit.',
    });
  });
});
