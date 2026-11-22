import { BikeIcon } from 'lucide-react';
import { riddenLabel } from '@/lib/rides';

/** How many times a route has been ridden, e.g. "Ridden 12 times". */
export function RiddenBadge({ count }: { count: number | undefined }) {
  return (
    <span className="inline-flex items-center gap-1 text-sm text-muted-foreground">
      <BikeIcon className="size-3.5" />
      <span>{riddenLabel(count)}</span>
    </span>
  );
}
