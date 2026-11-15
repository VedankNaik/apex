import {
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { and, desc, eq, type SQL } from 'drizzle-orm';
import {
  reviews,
  routes,
  users,
  withoutDeleted,
  type Database,
  type Review as ReviewRow,
  type User as UserRow,
} from '@apex/db';
import type { Review, ReviewInput } from '@apex/contracts';
import { InjectDatabase } from '@api/database/database.module';

@Injectable()
export class ReviewsService {
  constructor(@InjectDatabase() private readonly db: Database) {}

  /** A live route's reviews, newest first. */
  async list(routeId: string): Promise<Review[]> {
    await this.requireLiveRoute(routeId);
    const rows = await this.selectReviews(eq(reviews.routeId, routeId)).orderBy(
      desc(reviews.createdAt),
      desc(reviews.id),
    );
    return rows.map(toReview);
  }

  /** Writes the Member's review of a route, replacing the one they already wrote. */
  async save(
    userId: string,
    routeId: string,
    input: ReviewInput,
  ): Promise<Review> {
    const route = await this.requireLiveRoute(routeId);
    if (route.userId === userId) {
      throw new ForbiddenException("You can't review your own route");
    }

    const values = { rating: input.rating, text: input.text || null };
    const [saved] = await this.db
      .insert(reviews)
      .values({ userId, routeId, ...values })
      .onConflictDoUpdate({
        target: [reviews.userId, reviews.routeId],
        set: values,
      })
      .returning({ id: reviews.id });

    const [row] = await this.selectReviews(eq(reviews.id, saved.id));
    return toReview(row);
  }

  /** Removes the Member's review. Deleting one that doesn't exist changes nothing. */
  async delete(userId: string, routeId: string): Promise<void> {
    await this.db
      .delete(reviews)
      .where(and(eq(reviews.userId, userId), eq(reviews.routeId, routeId)));
  }

  private async requireLiveRoute(routeId: string): Promise<{ userId: string }> {
    const [route] = await this.db
      .select({ userId: routes.userId })
      .from(routes)
      .where(withoutDeleted(routes, eq(routes.id, routeId)));
    if (!route) throw new NotFoundException(`Route ${routeId} not found`);
    return route;
  }

  private selectReviews(where: SQL) {
    return this.db
      .select({ review: reviews, author: users })
      .from(reviews)
      .innerJoin(users, eq(users.id, reviews.userId))
      .where(where);
  }
}

function toReview(row: { review: ReviewRow; author: UserRow }): Review {
  return {
    id: row.review.id,
    rating: row.review.rating,
    text: row.review.text,
    // Picked field by field — the author's email must never be listed.
    author: {
      id: row.author.id,
      name: row.author.name,
      avatarUrl: row.author.avatarUrl,
    },
    createdAt: row.review.createdAt.toISOString(),
  };
}
