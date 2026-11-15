import { describe, expect, it } from 'vitest';
import { planErrorMessage } from '@/lib/plan-route';

describe('planErrorMessage', () => {
  it('passes on the API wording of a provider failure', () => {
    const body = {
      error: {
        code: 'BAD_GATEWAY',
        message: 'Routing is unavailable right now. Please try again.',
      },
    };

    expect(planErrorMessage(502, body)).toBe('Routing is unavailable right now. Please try again.');
  });

  it('asks to try again when a provider failure carries no wording', () => {
    expect(planErrorMessage(502, null)).toBe("Couldn't plan the route just now. Try again.");
  });

  it('tells a signed-out member to sign in again', () => {
    expect(planErrorMessage(401, null)).toBe(
      'You were signed out. Sign in again, then draw your route.',
    );
  });
});
