import { Controller } from '@nestjs/common';
import { TsRestHandler, tsRestHandler } from '@ts-rest/nest';
import { contract } from '@apex/contracts';
import { ContributorsService } from './contributors.service';

@Controller()
export class ContributorsController {
  constructor(private readonly contributorsService: ContributorsService) {}

  /** Public — anonymous riders open a contributor's page from a route's detail. */
  @TsRestHandler(contract.contributors.get)
  get() {
    return tsRestHandler(contract.contributors.get, async ({ params }) => ({
      status: 200,
      body: { data: await this.contributorsService.get(params.id) },
    }));
  }
}
