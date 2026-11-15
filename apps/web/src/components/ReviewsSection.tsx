import { useState } from 'react';
import { useLocation } from '@tanstack/react-router';
import { StarIcon } from 'lucide-react';
import {
  MAX_RATING,
  MAX_REVIEW_TEXT_LENGTH,
  MIN_RATING,
  type Review,
  type Route,
} from '@apex/contracts';
import { RatingBadge } from '@/components/RatingBadge';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { signInUrl } from '@/lib/auth';
import { useAuth } from '@/lib/use-auth';
import { useOnline } from '@/lib/use-online';
import { useDeleteReview, useReviews, useSaveReview } from '@/lib/use-reviews';

const STARS = Array.from({ length: MAX_RATING - MIN_RATING + 1 }, (_, i) => MIN_RATING + i);

const reviewedOn = new Intl.DateTimeFormat('en-IN', { dateStyle: 'medium' });

/**
 * A route's rating and reviews. Anyone can read them; a signed-in Member who
 * isn't its contributor can write, edit and delete their own.
 */
export function ReviewsSection({ route }: { route: Route }) {
  const { user } = useAuth();
  const reviews = useReviews(route.id);
  const mine = reviews.data?.find((review) => review.author.id === user?.id);
  const others = reviews.data?.filter((review) => review !== mine) ?? [];

  return (
    <section className="flex flex-col gap-4 border-t pt-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-lg font-semibold">Reviews</h2>
        <RatingBadge rating={route.rating} />
      </div>

      <ReviewForm route={route} mine={mine} loaded={reviews.isSuccess} />

      {reviews.isPending && <p className="text-sm text-muted-foreground">Loading reviews…</p>}
      {reviews.isError && (
        <div className="flex flex-col items-start gap-2 text-sm text-muted-foreground">
          <p>Could not load reviews.</p>
          <Button variant="outline" size="sm" onClick={() => void reviews.refetch()}>
            Try again
          </Button>
        </div>
      )}
      {reviews.data && reviews.data.length === 0 && (
        <p className="text-sm text-muted-foreground">No reviews yet.</p>
      )}
      {others.length > 0 && (
        <ul className="flex flex-col gap-3">
          {others.map((review) => (
            <li key={review.id} className="flex flex-col gap-1 rounded-xl border p-4">
              <ReviewHeader review={review} />
              {review.text && <p className="text-sm whitespace-pre-line">{review.text}</p>}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function ReviewHeader({ review }: { review: Review }) {
  return (
    <div className="flex flex-wrap items-center gap-x-2 text-sm">
      <span className="font-medium">{review.author.name}</span>
      <Stars value={review.rating} />
      <span className="text-muted-foreground">{reviewedOn.format(new Date(review.createdAt))}</span>
    </div>
  );
}

/** Read-only stars, announced as "4 out of 5 stars". */
function Stars({ value }: { value: number }) {
  return (
    <span role="img" aria-label={`${value} out of ${MAX_RATING} stars`} className="flex">
      {STARS.map((star) => (
        <StarIcon
          key={star}
          className={star <= value ? 'size-3.5 fill-current text-amber-500' : 'size-3.5'}
        />
      ))}
    </span>
  );
}

/**
 * The Member's own review: write it, edit it, or delete it. Hidden for the
 * route's contributor, who can't review their own route; an anonymous rider is
 * offered sign-in instead.
 */
function ReviewForm({
  route,
  mine,
  loaded,
}: {
  route: Route;
  mine: Review | undefined;
  loaded: boolean;
}) {
  const { user, isPending: authPending } = useAuth();
  const location = useLocation();

  if (authPending || user?.id === route.contributor.id) return null;

  if (!user) {
    return (
      <Button asChild variant="outline" size="sm" className="self-start">
        <a href={signInUrl(location.href)}>Sign in to review this route</a>
      </Button>
    );
  }
  // Waits for the reviews so a Member who has already reviewed never sees an empty form.
  if (!loaded) return null;

  // Remounted when the saved review changes, so the fields restart from it.
  return (
    <ReviewFields
      key={mine ? `${mine.rating}:${mine.text ?? ''}` : 'new'}
      route={route}
      mine={mine}
    />
  );
}

function ReviewFields({ route, mine }: { route: Route; mine: Review | undefined }) {
  const online = useOnline();
  const save = useSaveReview(route.id);
  const remove = useDeleteReview(route.id);
  const [rating, setRating] = useState<number>(mine?.rating ?? 0);
  const [text, setText] = useState(mine?.text ?? '');
  const busy = save.isPending || remove.isPending;
  const error = save.error ?? remove.error;

  return (
    <form
      className="flex flex-col gap-3 rounded-xl border p-4"
      onSubmit={(event) => {
        event.preventDefault();
        remove.reset();
        save.mutate({ rating, text });
      }}
    >
      <h3 className="text-sm font-medium">{mine ? 'Your review' : 'Rate this route'}</h3>
      <div role="radiogroup" aria-label="Your rating" className="flex">
        {STARS.map((star) => (
          <button
            key={star}
            type="button"
            role="radio"
            aria-checked={rating === star}
            aria-label={`${star} ${star === 1 ? 'star' : 'stars'}`}
            className="rounded p-1 outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
            onClick={() => setRating(star)}
          >
            <StarIcon
              className={star <= rating ? 'size-6 fill-current text-amber-500' : 'size-6'}
            />
          </button>
        ))}
      </div>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="review-text">Review (optional)</Label>
        <Textarea
          id="review-text"
          value={text}
          maxLength={MAX_REVIEW_TEXT_LENGTH}
          onChange={(event) => setText(event.target.value)}
        />
      </div>
      <div className="flex flex-wrap gap-2">
        <Button type="submit" disabled={rating === 0 || busy || !online}>
          {save.isPending ? 'Saving…' : mine ? 'Update review' : 'Post review'}
        </Button>
        {mine && (
          <Button
            type="button"
            variant="destructive"
            disabled={busy || !online}
            onClick={() => {
              save.reset();
              remove.mutate();
            }}
          >
            {remove.isPending ? 'Deleting…' : 'Delete review'}
          </Button>
        )}
      </div>
      {!online && <p className="text-xs text-muted-foreground">Reviewing needs a connection.</p>}
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error.message}
        </p>
      )}
    </form>
  );
}
