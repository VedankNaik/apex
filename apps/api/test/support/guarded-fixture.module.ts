import { Controller, Get, Module, UseGuards } from '@nestjs/common';
import type { User } from '@apex/contracts';
import { AuthModule } from '@api/auth/auth.module';
import { CurrentUser } from '@api/auth/current-user.decorator';
import { JwtAuthGuard } from '@api/auth/jwt-auth.guard';

/**
 * Stands in for `RoutesModule` — a module that only wants to protect a handler.
 * It imports `AuthModule` and nothing else, which is exactly what the real
 * upload endpoint will do.
 */
@Controller('fixture')
class GuardedController {
  @Get('contributor-only')
  @UseGuards(JwtAuthGuard)
  contributorOnly(@CurrentUser() user: User): { data: { id: string } } {
    return { data: { id: user.id } };
  }
}

@Module({
  imports: [AuthModule],
  controllers: [GuardedController],
})
export class GuardedFixtureModule {}
