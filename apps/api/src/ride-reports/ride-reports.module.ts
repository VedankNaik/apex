import { Module } from '@nestjs/common';
import { AuthModule } from '@api/auth/auth.module';
import { RidesModule } from '@api/rides/rides.module';
import { RideReportsController } from './ride-reports.controller';
import { RideReportsService } from './ride-reports.service';

@Module({
  imports: [AuthModule, RidesModule],
  controllers: [RideReportsController],
  providers: [RideReportsService],
})
export class RideReportsModule {}
