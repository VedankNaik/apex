import { describe, expect, it } from 'vitest';
import { ratingLabel, reviewErrorMessage } from '@/lib/reviews';

describe('ratingLabel', () => {
  it('shows the average and the count', () => {
    expect(ratingLabel({ average: 4.5, count: 12 })).toBe('4.5 (12)');
  });

  it('keeps one decimal place for a whole average', () => {
    expect(ratingLabel({ average: 4, count: 1 })).toBe('4.0 (1)');
  });

  it('says so when nobody has rated yet', () => {
    expect(ratingLabel({ average: null, count: 0 })).toBe('No ratings yet');
  });

  it('treats a route stored before ratings existed as unrated', () => {
    expect(ratingLabel(undefined)).toBe('No ratings yet');
  });
});

describe('reviewErrorMessage', () => {
  it('asks for a valid rating and text when the API rejects them', () => {
    expect(reviewErrorMessage(400)).toBe(
      'Pick a rating from 1 to 5 stars, with a review under 2000 characters.',
    );
  });

  it('asks the Member to sign in again when the session ran out', () => {
    expect(reviewErrorMessage(401)).toBe('You were signed out. Sign in again, then try again.');
  });

  it("says why a contributor can't review their own route", () => {
    expect(reviewErrorMessage(403)).toBe("You can't review your own route.");
  });

  it('says the route is gone on a 404', () => {
    expect(reviewErrorMessage(404)).toBe('This route no longer exists.');
  });

  it("blames the connection when the request didn't reach Apex", () => {
    expect(reviewErrorMessage(null)).toBe(
      "Couldn't reach Apex. Check your connection and try again.",
    );
  });

  it('asks for a retry when the API fails', () => {
    expect(reviewErrorMessage(500)).toBe(
      "Something went wrong on our side and your review wasn't saved. Try again in a moment.",
    );
  });
});
