import { useEffect, useRef, useState } from 'react';
import type { LineString } from '@apex/contracts';
import { DrawRouteMap } from '@/components/map/DrawRouteMap';
import { Button } from '@/components/ui/button';
import { planRoute } from '@/lib/plan-route';
import {
  addWaypoint,
  EMPTY_EDITOR,
  moveWaypoint,
  undoWaypoint,
  WAYPOINT_CAP_MESSAGE,
  type WaypointEditor,
} from '@/lib/waypoint-editor';
import type { RouteSource, RouteSourceProps } from './route-source';

/** Let a run of quick taps settle before spending a plan on them. */
const PLAN_DELAY_MS = 400;

interface Stats {
  distanceKm: number;
  elevationGainM: number;
}

function DrawRouteInput({ id, onChange }: RouteSourceProps) {
  const [editor, setEditor] = useState<WaypointEditor>(EMPTY_EDITOR);
  const [geometry, setGeometry] = useState<LineString | null>(null);
  const [stats, setStats] = useState<Stats | null>(null);
  const [planning, setPlanning] = useState(false);
  const [failed, setFailed] = useState(false);
  // Bumped to plan the same waypoints again after a failure.
  const [retry, setRetry] = useState(0);
  const hasRoute = useRef(false);
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;

  const { waypoints } = editor;

  useEffect(() => {
    // The route on show belongs to the old waypoints.
    setGeometry(null);
    setStats(null);
    setFailed(false);
    if (hasRoute.current) {
      hasRoute.current = false;
      onChangeRef.current(null);
    }
    if (waypoints.length < 2) {
      setPlanning(false);
      return;
    }

    // Only the latest plan may set the route, however the requests finish.
    let current = true;
    setPlanning(true);
    const timer = setTimeout(async () => {
      const planned = await planRoute(waypoints);
      if (!current) return;
      setPlanning(false);
      hasRoute.current = true;
      if (planned.ok) {
        setGeometry(planned.preview.geometry);
        setStats({ distanceKm: planned.distanceKm, elevationGainM: planned.elevationGainM });
        onChangeRef.current({ file: planned.file, preview: planned.preview });
      } else {
        setFailed(true);
        // A failure is passed on as an unreadable route, so the form can't publish it
        // and shows its message where it shows every other source's.
        onChangeRef.current({
          file: new File([], 'route.gpx'),
          preview: { ok: false, error: planned.error },
        });
      }
    }, PLAN_DELAY_MS);
    return () => {
      current = false;
      clearTimeout(timer);
    };
  }, [waypoints, retry]);

  return (
    <div className="flex flex-col gap-2">
      <div id={id} className="flex flex-wrap items-center gap-2">
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={waypoints.length === 0}
          onClick={() => setEditor(undoWaypoint)}
        >
          Undo last waypoint
        </Button>
        {failed && (
          <Button type="button" size="sm" onClick={() => setRetry((n) => n + 1)}>
            Try again
          </Button>
        )}
        <span role="status" className="text-sm text-muted-foreground">
          {planning
            ? 'Planning the route…'
            : stats
              ? `${stats.distanceKm.toFixed(1)} km · ${stats.elevationGainM} m climbing`
              : waypoints.length < 2
                ? 'Place at least two waypoints.'
                : ''}
        </span>
      </div>
      <DrawRouteMap
        className="h-80 rounded-xl border md:h-96"
        waypoints={waypoints}
        geometry={geometry}
        onAdd={(position) => setEditor((current) => addWaypoint(current, position))}
        onMove={(index, position) => setEditor((current) => moveWaypoint(current, index, position))}
      />
      {editor.capReached && (
        <p role="alert" className="text-sm text-destructive">
          {WAYPOINT_CAP_MESSAGE}
        </p>
      )}
      <p className="text-sm text-muted-foreground">
        Tap the map to add waypoints; the line follows roads between them. Drag a waypoint to move
        it.
      </p>
    </div>
  );
}

export const drawRouteSource: RouteSource = {
  id: 'draw',
  label: 'Draw on map',
  prompt: 'Tap the map to place at least two waypoints.',
  showsOwnMap: true,
  Component: DrawRouteInput,
};
