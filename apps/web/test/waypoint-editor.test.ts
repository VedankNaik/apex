import { describe, expect, it } from 'vitest';
import { MAX_WAYPOINTS, type Position } from '@apex/contracts';
import {
  addWaypoint,
  EMPTY_EDITOR,
  moveWaypoint,
  undoWaypoint,
  type WaypointEditor,
} from '@/lib/waypoint-editor';

const PUNE: Position = [73.8567, 18.5204];
const LONAVALA: Position = [73.4061, 18.7557];
const KHANDALA: Position = [73.3875, 18.7658];

function withWaypoints(count: number): WaypointEditor {
  let editor = EMPTY_EDITOR;
  for (let i = 0; i < count; i++) editor = addWaypoint(editor, [73 + i * 0.01, 18]);
  return editor;
}

describe('waypoint editor', () => {
  it('starts with no waypoints', () => {
    expect(EMPTY_EDITOR).toEqual({ waypoints: [], capReached: false });
  });

  it('adds a tapped waypoint to the end', () => {
    const editor = addWaypoint(addWaypoint(EMPTY_EDITOR, PUNE), LONAVALA);

    expect(editor.waypoints).toEqual([PUNE, LONAVALA]);
  });

  it('moves a dragged waypoint and keeps the order', () => {
    const editor = moveWaypoint(withWaypoints(3), 1, KHANDALA);

    expect(editor.waypoints).toEqual([[73, 18], KHANDALA, [73.02, 18]]);
  });

  it('ignores a drag of a waypoint that does not exist', () => {
    const before = withWaypoints(2);

    expect(moveWaypoint(before, 2, KHANDALA)).toEqual(before);
  });

  it('undoes the last waypoint', () => {
    const editor = undoWaypoint(withWaypoints(3));

    expect(editor.waypoints).toEqual([
      [73, 18],
      [73.01, 18],
    ]);
  });

  it('has nothing to undo with no waypoints', () => {
    expect(undoWaypoint(EMPTY_EDITOR)).toEqual(EMPTY_EDITOR);
  });

  it('takes 25 waypoints', () => {
    expect(MAX_WAYPOINTS).toBe(25);
    const editor = withWaypoints(25);

    expect(editor.waypoints).toHaveLength(25);
    expect(editor.capReached).toBe(false);
  });

  it('refuses a 26th waypoint and says the cap was hit', () => {
    const full = withWaypoints(25);
    const editor = addWaypoint(full, PUNE);

    expect(editor.waypoints).toEqual(full.waypoints);
    expect(editor.capReached).toBe(true);
  });

  it('lets a waypoint be added again once one is undone', () => {
    const editor = addWaypoint(undoWaypoint(addWaypoint(withWaypoints(25), PUNE)), PUNE);

    expect(editor.waypoints).toHaveLength(25);
    expect(editor.waypoints[24]).toEqual(PUNE);
    expect(editor.capReached).toBe(false);
  });

  it('clears the cap message when a waypoint is dragged', () => {
    const editor = moveWaypoint(addWaypoint(withWaypoints(25), PUNE), 0, KHANDALA);

    expect(editor.capReached).toBe(false);
  });
});
