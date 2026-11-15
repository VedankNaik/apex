import { MAX_WAYPOINTS, type Position } from '@apex/contracts';

/** The waypoints a contributor has placed, in route order. */
export interface WaypointEditor {
  waypoints: Position[];
  /** A tap was refused because `MAX_WAYPOINTS` are already placed. */
  capReached: boolean;
}

export const EMPTY_EDITOR: WaypointEditor = { waypoints: [], capReached: false };

/** What the contributor sees once a tap is refused at the cap. */
export const WAYPOINT_CAP_MESSAGE = `You can place at most ${MAX_WAYPOINTS} waypoints. Undo one to add another.`;

/** Adds a waypoint at the end. At the cap it changes nothing but the flag. */
export function addWaypoint(editor: WaypointEditor, position: Position): WaypointEditor {
  if (editor.waypoints.length >= MAX_WAYPOINTS) return { ...editor, capReached: true };
  return { waypoints: [...editor.waypoints, position], capReached: false };
}

/** Moves the waypoint at `index`, keeping the order. */
export function moveWaypoint(
  editor: WaypointEditor,
  index: number,
  position: Position,
): WaypointEditor {
  if (index < 0 || index >= editor.waypoints.length) return editor;
  return {
    waypoints: editor.waypoints.map((waypoint, i) => (i === index ? position : waypoint)),
    capReached: false,
  };
}

/** Removes the last waypoint. */
export function undoWaypoint(editor: WaypointEditor): WaypointEditor {
  return { waypoints: editor.waypoints.slice(0, -1), capReached: false };
}
