import { cn } from 'cn';
import type { RideReport } from '@apex/contracts';
import { UserAvatar } from '@/components/UserAvatar';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { isCurrentReport, reportAge } from '@/lib/ride-reports';
import { formatRideDate, localToday } from '@/lib/rides';
import { useRideReports } from '@/lib/use-ride-reports';

/**
 * What riders said a route was like on their Rides, newest ride first. Reports
 * from the last 30 days are marked current. Anyone can read them; a Member
 * writes one when logging a Ride, or later from My rides.
 */
export function RideReportsSection({ routeId }: { routeId: string }) {
  const reports = useRideReports(routeId);
  const today = localToday();

  return (
    <section aria-labelledby="ride-reports-heading" className="flex flex-col gap-4 border-t pt-6">
      <h2 id="ride-reports-heading" className="text-lg font-semibold">
        Ride reports
      </h2>
      {reports.isPending && <p className="text-sm text-muted-foreground">Loading ride reports…</p>}
      {reports.isError && (
        <div className="flex flex-col items-start gap-2 text-sm text-muted-foreground">
          <p>Could not load ride reports.</p>
          <Button variant="outline" size="sm" onClick={() => void reports.refetch()}>
            Try again
          </Button>
        </div>
      )}
      {reports.data?.length === 0 && (
        <p className="text-sm text-muted-foreground">
          No ride reports yet. Rode it lately? Log a ride and say what the road was like.
        </p>
      )}
      {reports.data && reports.data.length > 0 && (
        <ul className="flex flex-col gap-3">
          {reports.data.map((report) => (
            <li key={report.id}>
              <RideReportItem report={report} today={today} />
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function RideReportItem({ report, today }: { report: RideReport; today: string }) {
  const current = isCurrentReport(report.rideDate, today);

  return (
    <article
      aria-label={`Ride report by ${report.author.name}`}
      className={cn(
        'flex flex-col gap-2 rounded-xl border p-4',
        current &&
          'border-emerald-600/40 bg-emerald-50 dark:border-emerald-400/30 dark:bg-emerald-950/30',
      )}
    >
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm">
        <UserAvatar user={report.author} className="size-6" />
        <span className="font-medium">{report.author.name}</span>
        <span className="text-muted-foreground">
          rode it {formatRideDate(report.rideDate)} · {reportAge(report.rideDate, today)}
        </span>
        {current && (
          <Badge className="bg-emerald-600 text-white dark:bg-emerald-500">Current</Badge>
        )}
      </div>
      <p className="text-sm whitespace-pre-line">{report.text}</p>
    </article>
  );
}
