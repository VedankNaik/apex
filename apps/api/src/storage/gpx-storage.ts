/**
 * Where raw GPX uploads live. An abstract class rather than an interface so it
 * doubles as the Nest injection token — the integration suite swaps in an
 * in-memory implementation with `overrideProvider(GpxStorage)`.
 */
export abstract class GpxStorage {
  /** Stores `body` under `key` and returns the public URL riders download it from. */
  abstract put(key: string, body: Buffer): Promise<string>;
}
