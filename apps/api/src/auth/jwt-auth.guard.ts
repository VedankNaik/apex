import { Injectable } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { JWT_STRATEGY } from './auth.constants';

/**
 * Guards any endpoint that needs a signed-in contributor. Exported from
 * `AuthModule`, so `RoutesModule` and friends only have to import the module and
 * hang `@UseGuards(JwtAuthGuard)` on the handler.
 */
@Injectable()
export class JwtAuthGuard extends AuthGuard(JWT_STRATEGY) {}
