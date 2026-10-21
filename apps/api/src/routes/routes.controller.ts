import { Controller } from '@nestjs/common';
import { TsRestHandler, tsRestHandler } from '@ts-rest/nest';
import { contract } from '@apex/contracts';
import { RoutesService } from './routes.service';

@Controller()
export class RoutesController {
  constructor(private readonly routesService: RoutesService) {}

  /** Public — anonymous riders browse the map without signing in. */
  @TsRestHandler(contract.routes.list)
  list() {
    return tsRestHandler(contract.routes.list, async ({ query }) => ({
      status: 200,
      body: await this.routesService.list(query),
    }));
  }

  @TsRestHandler(contract.routes.get)
  get() {
    return tsRestHandler(contract.routes.get, async ({ params }) => ({
      status: 200,
      body: { data: await this.routesService.get(params.id) },
    }));
  }
}
