import { Controller } from '@nestjs/common';
import { TsRestHandler, tsRestHandler } from '@ts-rest/nest';
import { contract } from '@apex/contracts';
import { PointsOfInterestService } from './points-of-interest.service';

@Controller()
export class PointsOfInterestController {
  constructor(private readonly pointsOfInterest: PointsOfInterestService) {}

  /** Public: a rider plans stops without signing in. */
  @TsRestHandler(contract.pointsOfInterest.list)
  list() {
    return tsRestHandler(
      contract.pointsOfInterest.list,
      async ({ params }) => ({
        status: 200,
        body: { data: await this.pointsOfInterest.list(params.id) },
      }),
    );
  }
}
