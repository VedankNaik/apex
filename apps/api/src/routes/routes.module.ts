import { Module } from '@nestjs/common';
import { AuthModule } from '@api/auth/auth.module';
import { GpxStorage } from '@api/storage/gpx-storage';
import { S3GpxStorage } from '@api/storage/s3-gpx-storage';
import { LinkImportModule } from '@api/link-import/link-import.module';
import { RoutingModule } from '@api/routing/routing.module';
import { TagsModule } from '@api/tags/tags.module';
import { RoutesController } from './routes.controller';
import { RoutesService } from './routes.service';

@Module({
  imports: [AuthModule, LinkImportModule, RoutingModule, TagsModule],
  controllers: [RoutesController],
  providers: [RoutesService, { provide: GpxStorage, useClass: S3GpxStorage }],
  exports: [RoutesService],
})
export class RoutesModule {}
