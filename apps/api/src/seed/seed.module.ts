import { Module } from '@nestjs/common';
import { DatabaseModule } from '@api/database/database.module';
import { GpxStorage } from '@api/storage/gpx-storage';
import { S3GpxStorage } from '@api/storage/s3-gpx-storage';
import { TagsModule } from '@api/tags/tags.module';
import { RouteSeeder } from './route-seeder';

/** Everything `pnpm seed` boots — no HTTP server, no auth. */
@Module({
  imports: [DatabaseModule, TagsModule],
  providers: [RouteSeeder, { provide: GpxStorage, useClass: S3GpxStorage }],
})
export class SeedModule {}
