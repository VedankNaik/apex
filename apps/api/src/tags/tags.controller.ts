import { Controller } from '@nestjs/common';
import { TsRestHandler, tsRestHandler } from '@ts-rest/nest';
import { contract } from '@apex/contracts';
import { TagsService } from './tags.service';

@Controller()
export class TagsController {
  constructor(private readonly tagsService: TagsService) {}

  /** Public — anonymous riders filter the map by tag before signing in. */
  @TsRestHandler(contract.tags.list)
  list() {
    return tsRestHandler(contract.tags.list, async () => ({
      status: 200,
      body: { data: await this.tagsService.listTaxonomy() },
    }));
  }
}
