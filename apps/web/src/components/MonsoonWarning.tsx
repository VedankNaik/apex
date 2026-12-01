import { TriangleAlertIcon } from 'lucide-react';
import { monsoonMonthsLabel } from '@/lib/monsoon-warning';

export interface MonsoonWarningProps {
  /** The route warned about, as the sentence names it: "this route", or its name. */
  route: string;
  /** The day it is ridden, as the sentence names it: "that date", "this day". */
  day: string;
}

/** The warning for a ride, on a monsoon day, of a route tagged "Avoid monsoon". */
export function MonsoonWarning({ route, day }: MonsoonWarningProps) {
  return (
    <p
      role="alert"
      className="flex items-start gap-2 rounded-lg border border-amber-500/50 bg-amber-500/10 p-3 text-sm"
    >
      <TriangleAlertIcon className="mt-0.5 size-4 shrink-0 text-amber-600" />
      Monsoon warning: {route} is tagged "Avoid monsoon", and {day} falls in the monsoon (
      {monsoonMonthsLabel()}). Expect heavy rain, landslides and slippery roads.
    </p>
  );
}
