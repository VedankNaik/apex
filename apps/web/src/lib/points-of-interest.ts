import type { PointOfInterestKind } from '@apex/contracts';

interface KindDisplay {
  /** What the kind is called where a rider toggles it. */
  label: string;
  /** What one place of the kind is, as its popup says. */
  name: string;
  /** Its markers' colour on the route map. */
  color: string;
}

/** How each kind of Point of interest shows on a route's page. */
export const POINT_OF_INTEREST_DISPLAY: Record<PointOfInterestKind, KindDisplay> = {
  fuel: { label: 'Fuel', name: 'Fuel station', color: '#dc2626' },
  food: { label: 'Food', name: 'Place to eat', color: '#d97706' },
  stay: { label: 'Stays', name: 'Place to stay', color: '#7c3aed' },
  viewpoint: { label: 'Viewpoints', name: 'Viewpoint', color: '#059669' },
  mechanic: { label: 'Mechanics', name: 'Mechanic or puncture repair', color: '#475569' },
};
