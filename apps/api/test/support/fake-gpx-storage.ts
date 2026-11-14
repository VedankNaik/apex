import type { GpxStorage } from '@api/storage/gpx-storage';

/**
 * Keeps uploads in memory. the unit suite has no object store, and the S3 SDK call is the one part
 * of the upload a supertest suite has no business exercising — everything up to
 * "the bytes were handed to storage" is what's under test.
 */
export class FakeGpxStorage implements GpxStorage {
  readonly objects = new Map<string, Buffer>();

  put(key: string, body: Buffer): Promise<string> {
    this.objects.set(key, body);
    return Promise.resolve(`https://storage.test/${key}`);
  }
}
