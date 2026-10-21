import { Controller, Get } from '@nestjs/common';
import type { TagCategory } from '@apex/contracts';
import { TagsService } from './tags.service';

@Controller('tags')
export class TagsController {
  constructor(private readonly tagsService: TagsService) {}

  /** Public — anonymous riders filter the map by tag before signing in. */
  @Get()
  async list(): Promise<{ data: TagCategory[] }> {
    return { data: await this.tagsService.listTaxonomy() };
  }
}
