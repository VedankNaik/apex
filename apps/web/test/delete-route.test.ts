import { describe, expect, it } from 'vitest';
import { deleteRouteErrorMessage } from '@/lib/delete-route';

describe('deleteRouteErrorMessage', () => {
  it('asks the contributor to sign in again when the session ran out', () => {
    expect(deleteRouteErrorMessage(401)).toBe(
      'You were signed out. Sign in again, then delete the route.',
    );
  });

  it("says why someone else's route can't be deleted", () => {
    expect(deleteRouteErrorMessage(403)).toBe(
      'Only the contributor who uploaded this route can delete it.',
    );
  });

  it("blames the connection when the request didn't reach Apex", () => {
    expect(deleteRouteErrorMessage(null)).toBe(
      "Couldn't reach Apex. Check your connection and try again.",
    );
  });

  it('asks for a retry when the API fails', () => {
    expect(deleteRouteErrorMessage(500)).toBe(
      "Something went wrong on our side and the route wasn't deleted. Try again in a moment.",
    );
  });
});
