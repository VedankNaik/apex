import type { ComponentType } from 'react';
import type { GpxPreview } from '@/lib/gpx-preview';

/** A route a source produced: what the shared form previews and submits. */
export interface PickedRoute {
  /** The GPX file the API stores and parses. */
  file: File;
  preview: GpxPreview;
  /** The Member's day a Recording started, `YYYY-MM-DD`; publishing it logs that Ride. Other sources leave it out. */
  rideDate?: string;
}

/** What every source receives from the shared form. */
export interface RouteSourceProps {
  /** Id of the field, so the shared label, error and hint line up with the source's input. */
  id: string;
  invalid: boolean;
  describedBy: string | undefined;
  /** Called with the picked route, or null once it is cleared. */
  onChange: (route: PickedRoute | null) => void;
}

export interface RouteSource {
  id: string;
  label: string;
  /** Shown when the contributor submits without a route from this source. */
  prompt: string;
  /** The source already draws the route it produced, so the form skips its own preview map. */
  showsOwnMap?: boolean;
  Component: ComponentType<RouteSourceProps>;
}
