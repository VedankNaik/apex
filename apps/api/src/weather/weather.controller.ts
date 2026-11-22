import { Controller } from '@nestjs/common';
import { TsRestHandler, tsRestHandler } from '@ts-rest/nest';
import { contract } from '@apex/contracts';
import { WeatherService } from './weather.service';

@Controller()
export class WeatherController {
  constructor(private readonly weather: WeatherService) {}

  /** Public: a rider checks the weather without signing in. */
  @TsRestHandler(contract.weather.forRoute)
  forRoute() {
    return tsRestHandler(
      contract.weather.forRoute,
      async ({ params, query }) => ({
        status: 200,
        body: { data: await this.weather.forRoute(params.id, query.date) },
      }),
    );
  }
}
