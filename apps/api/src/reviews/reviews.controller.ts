import { Controller, UseGuards } from '@nestjs/common';
import { TsRestHandler, tsRestHandler } from '@ts-rest/nest';
import { contract, type User } from '@apex/contracts';
import { CurrentUser } from '@api/auth/current-user.decorator';
import { JwtAuthGuard } from '@api/auth/jwt-auth.guard';
import { ReviewsService } from './reviews.service';

@Controller()
export class ReviewsController {
  constructor(private readonly reviewsService: ReviewsService) {}

  /** Public — anyone can read a route's reviews. */
  @TsRestHandler(contract.reviews.list)
  list() {
    return tsRestHandler(contract.reviews.list, async ({ params }) => ({
      status: 200,
      body: { data: await this.reviewsService.list(params.id) },
    }));
  }

  /** Writes act on the signed-in Member's own review — there is no way to name another's. */
  @TsRestHandler(contract.reviews.save)
  @UseGuards(JwtAuthGuard)
  save(@CurrentUser() user: User) {
    return tsRestHandler(contract.reviews.save, async ({ params, body }) => ({
      status: 200,
      body: { data: await this.reviewsService.save(user.id, params.id, body) },
    }));
  }

  @TsRestHandler(contract.reviews.delete)
  @UseGuards(JwtAuthGuard)
  delete(@CurrentUser() user: User) {
    return tsRestHandler(contract.reviews.delete, async ({ params }) => {
      await this.reviewsService.delete(user.id, params.id);
      return { status: 200, body: { data: { id: params.id } } };
    });
  }
}
