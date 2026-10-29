import { describe, expect, it } from 'vitest';
import { validateMapSearch } from '@/lib/map-view';

describe('validateMapSearch', () => {
  it('keeps the map position and zoom from the URL', () => {
    expect(validateMapSearch({ lat: 15.49, lon: 73.83, zoom: 9 })).toEqual({
      lat: 15.49,
      lon: 73.83,
      zoom: 9,
    });
  });

  it('drops the whole view when any part is missing or unusable', () => {
    expect(validateMapSearch({ lat: 15.49, lon: 73.83 })).toEqual({});
    expect(validateMapSearch({ lat: 95, lon: 73.83, zoom: 9 })).toEqual({});
    expect(validateMapSearch({ lat: 15.49, lon: 'goa', zoom: 9 })).toEqual({});
    expect(validateMapSearch({ lat: 15.49, lon: 73.83, zoom: 40 })).toEqual({});
  });
});
