import { describe, expect, it } from 'vitest';
import { contributorRoutesRequest, nextPageOffset } from '@/lib/contributor-routes';

const ANAYA_ID = '6f1c2a4e-8b3d-4c5e-9f70-1a2b3c4d5e6f';

describe('contributorRoutesRequest', () => {
  it("asks for one contributor's uploads, a full page at a time", () => {
    expect(contributorRoutesRequest(ANAYA_ID, 100).query).toEqual({
      contributorId: ANAYA_ID,
      limit: 100,
      offset: 100,
    });
  });

  it('keys every page of one contributor under one query', () => {
    expect(contributorRoutesRequest(ANAYA_ID, 100).queryKey).toEqual(
      contributorRoutesRequest(ANAYA_ID, 0).queryKey,
    );
  });
});

describe('nextPageOffset', () => {
  it('is where the next page starts while routes remain', () => {
    expect(nextPageOffset({ total: 230, limit: 100, offset: 100 })).toBe(200);
  });

  it('is undefined once the last page is in', () => {
    expect(nextPageOffset({ total: 230, limit: 100, offset: 200 })).toBeUndefined();
  });

  it('is undefined for a contributor with no routes', () => {
    expect(nextPageOffset({ total: 0, limit: 100, offset: 0 })).toBeUndefined();
  });
});
