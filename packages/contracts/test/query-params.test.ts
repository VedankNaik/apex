import { describe, expect, it } from 'vitest';
import { bboxQueryParamSchema, listRoutesQuerySchema, pointQueryParamSchema } from '@/schemas';

describe('bboxQueryParamSchema', () => {
  it('parses "minLon,minLat,maxLon,maxLat" into a bounding box', () => {
    expect(bboxQueryParamSchema.parse('73.5,15.2,74.8,16.1')).toEqual({
      minLon: 73.5,
      minLat: 15.2,
      maxLon: 74.8,
      maxLat: 16.1,
    });
  });

  it('accepts negative and fractional degrees', () => {
    expect(bboxQueryParamSchema.parse('-1.5,-2.25,0,0')).toEqual({
      minLon: -1.5,
      minLat: -2.25,
      maxLon: 0,
      maxLat: 0,
    });
  });

  it.each([
    ['too few parts', '73.5,15.2,74.8'],
    ['too many parts', '73.5,15.2,74.8,16.1,0'],
    ['a non-numeric part', '73.5,15.2,east,16.1'],
    ['an empty string', ''],
  ])('rejects %s', (_label, input) => {
    expect(bboxQueryParamSchema.safeParse(input).success).toBe(false);
  });

  it('rejects coordinates outside WGS 84 range', () => {
    expect(bboxQueryParamSchema.safeParse('73.5,-91,74.8,16.1').success).toBe(false);
    expect(bboxQueryParamSchema.safeParse('-181,15.2,74.8,16.1').success).toBe(false);
  });

  it('rejects a box whose minimum exceeds its maximum', () => {
    expect(bboxQueryParamSchema.safeParse('74.8,15.2,73.5,16.1').success).toBe(false);
    expect(bboxQueryParamSchema.safeParse('73.5,16.1,74.8,15.2').success).toBe(false);
  });
});

describe('listRoutesQuerySchema', () => {
  it('defaults pagination when nothing is supplied', () => {
    expect(listRoutesQuerySchema.parse({})).toEqual({ limit: 50, offset: 0 });
  });

  it('coerces limit and offset from query strings', () => {
    expect(listRoutesQuerySchema.parse({ limit: '10', offset: '20' })).toMatchObject({
      limit: 10,
      offset: 20,
    });
  });

  it('rejects a limit above the page ceiling', () => {
    expect(listRoutesQuerySchema.safeParse({ limit: '101' }).success).toBe(false);
    expect(listRoutesQuerySchema.safeParse({ limit: '0' }).success).toBe(false);
  });

  it('rejects a negative or fractional offset', () => {
    expect(listRoutesQuerySchema.safeParse({ offset: '-1' }).success).toBe(false);
    expect(listRoutesQuerySchema.safeParse({ offset: '1.5' }).success).toBe(false);
  });

  it('normalises a single tag slug into an array', () => {
    expect(listRoutesQuerySchema.parse({ tags: 'ghat-road' })).toMatchObject({
      tags: ['ghat-road'],
    });
  });

  it('keeps a repeated tag param as an array', () => {
    expect(listRoutesQuerySchema.parse({ tags: ['ghat-road', 'very-twisty'] })).toMatchObject({
      tags: ['ghat-road', 'very-twisty'],
    });
  });

  it('rejects an empty tag slug', () => {
    expect(listRoutesQuerySchema.safeParse({ tags: [''] }).success).toBe(false);
  });

  it('filters by contributor for the profile page', () => {
    expect(
      listRoutesQuerySchema.parse({ contributorId: '3f2504e0-4f89-41d3-9a0c-0305e82c3301' }),
    ).toMatchObject({ contributorId: '3f2504e0-4f89-41d3-9a0c-0305e82c3301' });
  });

  it('rejects a contributorId that is not a UUID', () => {
    expect(listRoutesQuerySchema.safeParse({ contributorId: 'asha' }).success).toBe(false);
  });

  it('parses the bbox param into a bounding box', () => {
    expect(listRoutesQuerySchema.parse({ bbox: '73.5,15.2,74.8,16.1' })).toMatchObject({
      bbox: { minLon: 73.5, minLat: 15.2, maxLon: 74.8, maxLat: 16.1 },
    });
  });
});

describe('pointQueryParamSchema', () => {
  it('parses "lon,lat" into a position', () => {
    expect(pointQueryParamSchema.parse('73.8567,18.5204')).toEqual([73.8567, 18.5204]);
  });

  it.each([
    ['one number', '73.8567'],
    ['three numbers', '73.8567,18.5204,0'],
    ['a latitude out of range', '73.8567,95'],
    ['a longitude out of range', '181,18.5204'],
  ])('rejects %s', (_label, input) => {
    expect(pointQueryParamSchema.safeParse(input).success).toBe(false);
  });
});

describe('near me radius', () => {
  it.each([25, 50, 100, 200])('accepts %d km', (km) => {
    expect(listRoutesQuerySchema.parse({ near: '73.8,18.5', radiusKm: String(km) })).toMatchObject({
      radiusKm: km,
    });
  });

  it.each(['30', '0', '100.5', 'far'])('rejects %s', (km) => {
    expect(listRoutesQuerySchema.safeParse({ near: '73.8,18.5', radiusKm: km }).success).toBe(
      false,
    );
  });
});
