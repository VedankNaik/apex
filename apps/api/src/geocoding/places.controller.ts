import { Controller } from '@nestjs/common';
import { TsRestHandler, tsRestHandler } from '@ts-rest/nest';
import { contract } from '@apex/contracts';
import { PlacesService } from './places.service';

@Controller()
export class PlacesController {
  constructor(private readonly places: PlacesService) {}

  /** Public: near me works without an account. */
  @TsRestHandler(contract.places.find)
  find() {
    return tsRestHandler(contract.places.find, async ({ query }) => ({
      status: 200,
      body: { data: await this.places.find(query.city) },
    }));
  }
}
