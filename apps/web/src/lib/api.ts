import { initClient } from '@ts-rest/core';
import { contract } from '@apex/contracts';

/**
 * Where the v1 API lives: this same origin, which forwards `/api` to the API
 * server — Vite's proxy in development, a Vercel rewrite in production
 * (ADR-0010). Same-origin is what lets the `SameSite=Strict` session cookie
 * (ADR-0008) reach the API at all.
 */
export const API_BASE_URL = '/api/v1';

/** The typed v1 API client (ADR-0005). */
export const api = initClient(contract, {
  baseUrl: API_BASE_URL,
  credentials: 'include',
});

/** Turns a non-2xx ts-rest response into a thrown error for TanStack Query. */
export class ApiError extends Error {
  readonly status: number;

  constructor(status: number) {
    super(`API request failed with status ${status}`);
    this.status = status;
  }
}
