import { StarIcon } from 'lucide-react';
import type { RatingSummary } from '@apex/contracts';
import { ratingLabel } from '@/lib/reviews';

/** A route's average rating and review count, e.g. "★ 4.5 (12)". */
export function RatingBadge({ rating }: { rating: RatingSummary | undefined }) {
  const rated = rating !== undefined && rating.average !== null;

  return (
    <span className="inline-flex items-center gap-1 text-sm text-muted-foreground">
      <StarIcon className={rated ? 'size-3.5 fill-current text-amber-500' : 'size-3.5'} />
      <span>{ratingLabel(rating)}</span>
    </span>
  );
}
