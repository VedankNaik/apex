import { Controller, UseGuards } from '@nestjs/common';
import { TsRestHandler, tsRestHandler } from '@ts-rest/nest';
import { contract, type User } from '@apex/contracts';
import { CurrentUser } from '@api/auth/current-user.decorator';
import { JwtAuthGuard } from '@api/auth/jwt-auth.guard';
import { SavedRoutesService } from './saved-routes.service';

/** Every endpoint acts on the signed-in Member's own list — there is no way to name another's. */
@Controller()
@UseGuards(JwtAuthGuard)
export class SavedRoutesController {
  constructor(private readonly savedRoutesService: SavedRoutesService) {}

  @TsRestHandler(contract.savedRoutes.list)
  list(@CurrentUser() user: User) {
    return tsRestHandler(contract.savedRoutes.list, async () => ({
      status: 200,
      body: { data: await this.savedRoutesService.list(user.id) },
    }));
  }

  @TsRestHandler(contract.savedRoutes.save)
  save(@CurrentUser() user: User) {
    return tsRestHandler(contract.savedRoutes.save, async ({ params }) => {
      await this.savedRoutesService.save(user.id, params.id);
      return { status: 200, body: { data: { id: params.id } } };
    });
  }

  @TsRestHandler(contract.savedRoutes.unsave)
  unsave(@CurrentUser() user: User) {
    return tsRestHandler(contract.savedRoutes.unsave, async ({ params }) => {
      await this.savedRoutesService.unsave(user.id, params.id);
      return { status: 200, body: { data: { id: params.id } } };
    });
  }
}
