import { Controller, UseGuards } from '@nestjs/common';
import { TsRestHandler, tsRestHandler } from '@ts-rest/nest';
import { contract, type User } from '@apex/contracts';
import { CurrentUser } from '@api/auth/current-user.decorator';
import { JwtAuthGuard } from '@api/auth/jwt-auth.guard';
import { TripsService } from './trips.service';

/** Every endpoint acts on the signed-in Member's own Trips. */
@Controller()
@UseGuards(JwtAuthGuard)
export class TripsController {
  constructor(private readonly tripsService: TripsService) {}

  @TsRestHandler(contract.trips.list)
  list(@CurrentUser() user: User) {
    return tsRestHandler(contract.trips.list, async () => ({
      status: 200,
      body: { data: await this.tripsService.list(user.id) },
    }));
  }

  @TsRestHandler(contract.trips.create)
  create(@CurrentUser() user: User) {
    return tsRestHandler(contract.trips.create, async ({ body }) => ({
      status: 201,
      body: { data: await this.tripsService.create(user.id, body.name) },
    }));
  }

  @TsRestHandler(contract.trips.get)
  get(@CurrentUser() user: User) {
    return tsRestHandler(contract.trips.get, async ({ params }) => ({
      status: 200,
      body: { data: await this.tripsService.get(user.id, params.id) },
    }));
  }

  @TsRestHandler(contract.trips.rename)
  rename(@CurrentUser() user: User) {
    return tsRestHandler(contract.trips.rename, async ({ params, body }) => ({
      status: 200,
      body: {
        data: await this.tripsService.rename(user.id, params.id, body.name),
      },
    }));
  }

  @TsRestHandler(contract.trips.setDays)
  setDays(@CurrentUser() user: User) {
    return tsRestHandler(contract.trips.setDays, async ({ params, body }) => ({
      status: 200,
      body: {
        data: await this.tripsService.setDays(user.id, params.id, body),
      },
    }));
  }

  @TsRestHandler(contract.trips.setStartDate)
  setStartDate(@CurrentUser() user: User) {
    return tsRestHandler(
      contract.trips.setStartDate,
      async ({ params, body }) => ({
        status: 200,
        body: {
          data: await this.tripsService.setStartDate(
            user.id,
            params.id,
            body.startDate,
          ),
        },
      }),
    );
  }

  @TsRestHandler(contract.trips.share)
  share(@CurrentUser() user: User) {
    return tsRestHandler(contract.trips.share, async ({ params }) => ({
      status: 200,
      body: { data: await this.tripsService.share(user.id, params.id) },
    }));
  }

  @TsRestHandler(contract.trips.unshare)
  unshare(@CurrentUser() user: User) {
    return tsRestHandler(contract.trips.unshare, async ({ params }) => ({
      status: 200,
      body: { data: await this.tripsService.unshare(user.id, params.id) },
    }));
  }

  @TsRestHandler(contract.trips.delete)
  delete(@CurrentUser() user: User) {
    return tsRestHandler(contract.trips.delete, async ({ params }) => {
      await this.tripsService.delete(user.id, params.id);
      return { status: 200, body: { data: { id: params.id } } };
    });
  }
}
