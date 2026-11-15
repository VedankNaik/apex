import { parseGpx } from '@api/routes/gpx';
import { buildGpx } from './gpx-writer';

describe('buildGpx', () => {
  it('writes a track that parseGpx reads back, with elevation', () => {
    const gpx = buildGpx(
      'Planned route',
      [
        [73.0, 18.0],
        [73.0, 18.1],
        [73.0, 18.2],
      ],
      [500, 620, 580],
    );

    const parsed = parseGpx(gpx);

    expect(parsed.geometry.coordinates).toEqual([
      [73.0, 18.0],
      [73.0, 18.1],
      [73.0, 18.2],
    ]);
    expect(parsed.elevationsM).toEqual([500, 620, 580]);
    expect(parsed.elevationGainM).toBe(120);
  });

  it('escapes markup in the route name', () => {
    const gpx = buildGpx(
      'A & <B>',
      [
        [73, 18],
        [73, 18.1],
      ],
      [1, 2],
    );

    expect(gpx.toString()).toContain('<name>A &amp; &lt;B&gt;</name>');
  });
});
