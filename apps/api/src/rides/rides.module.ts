import { Module } from '@nestjs/common';
import { AuthModule } from '@api/auth/auth.module';
import { RoutesModule } from '@api/routes/routes.module';
import { RidesController } from './rides.controller';
import { RidesService } from './rides.service';

@Module({
  imports: [AuthModule, RoutesModule],
  controllers: [RidesController],
  providers: [RidesService],
  exports: [RidesService],
})
export class RidesModule {}
