import { initClient } from '@ts-rest/core';
import { contract } from '@apex/contracts';

/** Where the v1 API lives, for the few calls made by navigating rather than fetching. */
export const API_BASE_URL = `${import.meta.env.VITE_API_URL ?? 'http://localhost:3000'}/api/v1`;

/**
 * The typed v1 API client (ADR-0005). Credentials ride along so the httpOnly
 * session cookie reaches the API on another origin (ADR-0008).
 */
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
