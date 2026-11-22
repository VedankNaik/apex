import { Controller, UseGuards } from '@nestjs/common';
import { TsRestHandler, tsRestHandler } from '@ts-rest/nest';
import { contract, type User } from '@apex/contracts';
import { CurrentUser } from '@api/auth/current-user.decorator';
import { JwtAuthGuard } from '@api/auth/jwt-auth.guard';
import { RideReportsService } from './ride-reports.service';

@Controller()
export class RideReportsController {
  constructor(private readonly rideReportsService: RideReportsService) {}

  /** Public — anyone can read a route's Ride reports. */
  @TsRestHandler(contract.rideReports.list)
  list() {
    return tsRestHandler(contract.rideReports.list, async ({ params }) => ({
      status: 200,
      body: { data: await this.rideReportsService.list(params.id) },
    }));
  }

  /** Writes act on the report of the signed-in Member's own Ride — another's is not found. */
  @TsRestHandler(contract.rideReports.save)
  @UseGuards(JwtAuthGuard)
  save(@CurrentUser() user: User) {
    return tsRestHandler(
      contract.rideReports.save,
      async ({ params, body }) => ({
        status: 200,
        body: {
          data: await this.rideReportsService.save(user.id, params.id, body),
        },
      }),
    );
  }

  @TsRestHandler(contract.rideReports.delete)
  @UseGuards(JwtAuthGuard)
  delete(@CurrentUser() user: User) {
    return tsRestHandler(contract.rideReports.delete, async ({ params }) => ({
      status: 200,
      body: { data: await this.rideReportsService.delete(user.id, params.id) },
    }));
  }
}
