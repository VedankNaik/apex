import { Module } from '@nestjs/common';
import { AuthModule } from '@api/auth/auth.module';
import { TagsModule } from '@api/tags/tags.module';
import { SharedTripsController } from './shared-trips.controller';
import { TripsController } from './trips.controller';
import { TripsService } from './trips.service';

@Module({
  imports: [AuthModule, TagsModule],
  controllers: [TripsController, SharedTripsController],
  providers: [TripsService],
})
export class TripsModule {}
