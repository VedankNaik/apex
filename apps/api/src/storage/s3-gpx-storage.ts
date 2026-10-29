import { PutObjectCommand, S3Client } from '@aws-sdk/client-s3';
import { Injectable } from '@nestjs/common';
import { requireEnv } from '@api/config/env';
import { GpxStorage } from './gpx-storage';

/**
 * R2 in production, MinIO in development — both speak S3, so only the env vars
 * differ (ADR-0007).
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
    // R2 serves public reads from a different host than its S3 API; MinIO
    // serves both from the endpoint, path-style.
    this.publicUrl =
      process.env.STORAGE_PUBLIC_URL ?? `${endpoint}/${this.bucket}`;
    this.client = new S3Client({
      endpoint,
      region: process.env.STORAGE_REGION ?? 'auto',
      // MinIO only answers path-style requests; R2 accepts either.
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
