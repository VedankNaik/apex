import { decodePolyline } from './polyline';

describe('decodePolyline', () => {
  it('decodes a 5-digit polyline into [lon, lat] pairs', () => {
    // The worked example from Google's encoded polyline docs.
    expect(decodePolyline('_p~iF~ps|U_ulLnnqC_mqNvxq`@', 5)).toEqual([
      [-120.2, 38.5],
      [-120.95, 40.7],
      [-126.453, 43.252],
    ]);
  });

  it('decodes 6 digits of precision, as Valhalla returns', () => {
    // 18.5204, 73.8567 then a step of +0.000001, -0.000002.
    const encode = (value: number) => {
      let v = Math.round(value * 1e6);
      v = v < 0 ? ~(v << 1) : v << 1;
      let out = '';
      while (v >= 0x20) {
        out += String.fromCharCode((0x20 | (v & 0x1f)) + 63);
        v >>= 5;
      }
      return out + String.fromCharCode(v + 63);
    };
    const shape =
      encode(18.5204) + encode(73.8567) + encode(0.000001) + encode(-0.000002);

    expect(decodePolyline(shape, 6)).toEqual([
      [73.8567, 18.5204],
      [73.856698, 18.520401],
    ]);
  });
});
