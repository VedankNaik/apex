import { Module } from '@nestjs/common';
import { AuthModule } from '@api/auth/auth.module';
import { RoutesModule } from '@api/routes/routes.module';
import { SavedRoutesController } from './saved-routes.controller';
import { SavedRoutesService } from './saved-routes.service';

@Module({
  imports: [AuthModule, RoutesModule],
  controllers: [SavedRoutesController],
  providers: [SavedRoutesService],
})
export class SavedRoutesModule {}
