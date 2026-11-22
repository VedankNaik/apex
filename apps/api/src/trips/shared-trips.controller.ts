import { Controller, UseGuards } from '@nestjs/common';
import { TsRestHandler, tsRestHandler } from '@ts-rest/nest';
import { contract, type User } from '@apex/contracts';
import { CurrentUser } from '@api/auth/current-user.decorator';
import { JwtAuthGuard } from '@api/auth/jwt-auth.guard';
import { TripsService } from './trips.service';

/** Trips opened by their share link: read by anyone, copied by a Member. */
@Controller()
export class SharedTripsController {
  constructor(private readonly tripsService: TripsService) {}

  /** Public: a riding group opens the plan without signing in. */
  @TsRestHandler(contract.trips.getShared)
  getShared() {
    return tsRestHandler(contract.trips.getShared, async ({ params }) => ({
      status: 200,
      body: { data: await this.tripsService.getShared(params.token) },
    }));
  }

  @TsRestHandler(contract.trips.copyShared)
  @UseGuards(JwtAuthGuard)
  copyShared(@CurrentUser() user: User) {
    return tsRestHandler(contract.trips.copyShared, async ({ params }) => ({
      status: 201,
      body: {
        data: await this.tripsService.copyShared(user.id, params.token),
      },
    }));
  }
}
