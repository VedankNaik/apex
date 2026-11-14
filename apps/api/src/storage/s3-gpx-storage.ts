import { PutObjectCommand, S3Client } from '@aws-sdk/client-s3';
import { Injectable } from '@nestjs/common';
import { requireEnv } from '@api/config/env';
import { GpxStorage } from './gpx-storage';

/**
 * Neon Object Storage in production, RustFS in development — both speak S3, so
 * only the env vars differ (ADR-0007).
 */
@Injectable()
export class S3GpxStorage extends GpxStorage {
  private readonly client: S3Client;
  private readonly bucket: string;
  private readonly publicUrl: string;

  constructor() {
    super();
    const endpoint = process.env.STORAGE_ENDPOINT ?? 'http://localhost:9000';
    this.bucket = process.env.STORAGE_BUCKET ?? 'apex-gpx';
    // Neon and RustFS serve public reads from the endpoint, path-style. A store
    // with a separate public domain (R2) sets STORAGE_PUBLIC_URL.
    this.publicUrl =
      process.env.STORAGE_PUBLIC_URL ?? `${endpoint}/${this.bucket}`;
    this.client = new S3Client({
      endpoint,
      region: process.env.STORAGE_REGION ?? 'auto',
      // Neon and RustFS only answer path-style requests.
      forcePathStyle: true,
      credentials: {
        accessKeyId: requireEnv('STORAGE_ACCESS_KEY', 'minioadmin'),
        secretAccessKey: requireEnv('STORAGE_SECRET_KEY', 'minioadmin'),
      },
    });
  }

  async put(key: string, body: Buffer): Promise<string> {
    await this.client.send(
      new PutObjectCommand({
        Bucket: this.bucket,
        Key: key,
        Body: body,
        ContentType: 'application/gpx+xml',
        // The web app links here from another origin, where browsers ignore the
        // `download` attribute — this makes the link save the file, not show it.
        ContentDisposition: 'attachment',
      }),
    );
    return `${this.publicUrl}/${key}`;
  }
}
