import { Controller, UseGuards } from '@nestjs/common';
import { TsRestHandler, tsRestHandler } from '@ts-rest/nest';
import { contract, type User } from '@apex/contracts';
import { CurrentUser } from '@api/auth/current-user.decorator';
import { JwtAuthGuard } from '@api/auth/jwt-auth.guard';
import { RidesService } from './rides.service';

/** Every endpoint acts on the signed-in Member's own ride log — there is no way to name another's. */
@Controller()
@UseGuards(JwtAuthGuard)
export class RidesController {
  constructor(private readonly ridesService: RidesService) {}

  @TsRestHandler(contract.rides.log)
  log(@CurrentUser() user: User) {
    return tsRestHandler(contract.rides.log, async ({ params, body }) => ({
      status: 201,
      body: { data: await this.ridesService.log(user.id, params.id, body) },
    }));
  }

  @TsRestHandler(contract.rides.list)
  list(@CurrentUser() user: User) {
    return tsRestHandler(contract.rides.list, async () => ({
      status: 200,
      body: { data: await this.ridesService.list(user.id) },
    }));
  }

  @TsRestHandler(contract.rides.delete)
  delete(@CurrentUser() user: User) {
    return tsRestHandler(contract.rides.delete, async ({ params }) => {
      await this.ridesService.delete(user.id, params.id);
      return { status: 200, body: { data: { id: params.id } } };
    });
  }
}
