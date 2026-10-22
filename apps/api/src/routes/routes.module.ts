import { Module } from '@nestjs/common';
import { AuthModule } from '@api/auth/auth.module';
import { GpxStorage } from '@api/storage/gpx-storage';
import { S3GpxStorage } from '@api/storage/s3-gpx-storage';
import { RoutesController } from './routes.controller';
import { RoutesService } from './routes.service';

@Module({
  imports: [AuthModule],
  controllers: [RoutesController],
  providers: [RoutesService, { provide: GpxStorage, useClass: S3GpxStorage }],
})
export class RoutesModule {}
