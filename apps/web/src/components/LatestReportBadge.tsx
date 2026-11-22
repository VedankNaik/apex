import { MessageSquareTextIcon } from 'lucide-react';
import { latestReportLabel } from '@/lib/ride-reports';
import { localToday } from '@/lib/rides';

/**
 * "Latest report: 3 days ago", shown only while a route's newest Ride report is
 * current. `date` is undefined for a route stored before reports existed.
 */
export function LatestReportBadge({ date }: { date: string | null | undefined }) {
  const label = latestReportLabel(date, localToday());
  if (!label) return null;

  return (
    <span className="inline-flex items-center gap-1 text-sm font-medium text-emerald-700 dark:text-emerald-400">
      <MessageSquareTextIcon className="size-3.5" />
      <span>{label}</span>
    </span>
  );
}
