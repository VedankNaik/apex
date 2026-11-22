import { useEffect, useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import { parseGpxPreview } from '@/lib/gpx-preview';
import { recordingStats, recordingToGpx, type Fix } from '@/lib/ride-recording';
import { localToday } from '@/lib/rides';
import type { RouteSource, RouteSourceProps } from './route-source';

/**
 * Said before and during a recording. Recording only works while Apex is open on
 * screen, so what ends it, and what the track then shows, is spelled out.
 */
const RECORDING_WARNING =
  'Keep Apex open with the screen on while you ride. Recording stops when you lock the phone or switch to another app, and the track keeps a gap where it stopped.';

const NO_SCREEN_LOCK_NOTE =
  "This browser can't keep the screen on for you. Turn off your phone's auto-lock before you start.";

const TOO_SHORT = 'The recording has fewer than two points. Record a longer ride.';

type Phase = 'idle' | 'recording' | 'stopped';

function RecordRideInput({ id, onChange }: RouteSourceProps) {
  const [phase, setPhase] = useState<Phase>('idle');
  const [fixes, setFixes] = useState<Fix[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [screenOn, setScreenOn] = useState(false);
  const watchId = useRef<number | null>(null);
  const wakeLock = useRef<WakeLockSentinel | null>(null);
  const collected = useRef<Fix[]>([]);
  // Set while recording, so a lock that resolves after Stop is let go at once.
  const recording = useRef(false);

  async function holdScreenOn() {
    // Never leave an earlier lock held under the new one.
    void wakeLock.current?.release().catch(() => undefined);
    wakeLock.current = null;
    try {
      const lock = await navigator.wakeLock.request('screen');
      if (!recording.current) {
        void lock.release().catch(() => undefined);
        return;
      }
      wakeLock.current = lock;
      setScreenOn(true);
      lock.addEventListener('release', () => {
        if (wakeLock.current === lock) setScreenOn(false);
      });
    } catch {
      setScreenOn(false);
    }
  }

  function releaseScreen() {
    const lock = wakeLock.current;
    wakeLock.current = null;
    setScreenOn(false);
    void lock?.release().catch(() => undefined);
  }

  function stopWatching() {
    recording.current = false;
    if (watchId.current !== null) navigator.geolocation.clearWatch(watchId.current);
    watchId.current = null;
    releaseScreen();
  }

  // The browser drops the lock whenever the page is hidden; take it back on return.
  useEffect(() => {
    if (phase !== 'recording') return;
    const onVisible = () => {
      if (document.visibilityState === 'visible') void holdScreenOn();
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => document.removeEventListener('visibilitychange', onVisible);
  }, [phase]);

  // Leaving the source mid-ride mustn't leave the GPS and the screen lock running.
  useEffect(() => stopWatching, []);

  function start() {
    if (!('geolocation' in navigator)) {
      setError("This browser can't record your location.");
      return;
    }
    collected.current = [];
    recording.current = true;
    setFixes([]);
    setError(null);
    onChange(null);
    if ('wakeLock' in navigator) void holdScreenOn();

    watchId.current = navigator.geolocation.watchPosition(
      ({ coords, timestamp }) => {
        collected.current = [
          ...collected.current,
          { lat: coords.latitude, lon: coords.longitude, time: timestamp },
        ];
        setFixes(collected.current);
      },
      (failure) => {
        // A blocked permission ends the recording; a lost signal only leaves a gap.
        if (failure.code !== failure.PERMISSION_DENIED) return;
        stopWatching();
        setPhase('idle');
        setError(
          'Apex needs your location to record. Allow location access for this site, then try again.',
        );
      },
      { enableHighAccuracy: true, maximumAge: 0 },
    );
    setPhase('recording');
  }

  function stop() {
    stopWatching();
    setPhase('stopped');
    const recorded = collected.current;
    if (recorded.length < 2) {
      onChange({ file: new File([], 'ride.gpx'), preview: { ok: false, error: TOO_SHORT } });
      return;
    }
    const gpx = recordingToGpx(recorded);
    onChange({
      file: new File([gpx], 'ride.gpx', { type: 'application/gpx+xml' }),
      preview: parseGpxPreview(gpx),
      rideDate: localToday(new Date(recorded[0].time)),
    });
  }

  function discard() {
    collected.current = [];
    setFixes([]);
    setPhase('idle');
    onChange(null);
  }

  const stats = recordingStats(fixes);

  return (
    <div id={id} className="flex flex-col gap-2">
      <p className="rounded-lg border border-amber-500/50 bg-amber-500/10 px-3 py-2 text-sm">
        {RECORDING_WARNING}
      </p>
      {phase === 'idle' && !('wakeLock' in navigator) && (
        <p className="text-sm text-muted-foreground">{NO_SCREEN_LOCK_NOTE}</p>
      )}
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
      <div className="flex flex-wrap items-center gap-2">
        {phase === 'idle' && (
          <Button type="button" size="sm" onClick={start}>
            Start recording
          </Button>
        )}
        {phase === 'recording' && (
          <Button type="button" size="sm" variant="destructive" onClick={stop}>
            Stop recording
          </Button>
        )}
        {phase === 'stopped' && (
          <Button type="button" size="sm" variant="outline" onClick={discard}>
            Record again
          </Button>
        )}
        {phase !== 'idle' && (
          <span role="status" className="text-sm text-muted-foreground">
            {phase === 'recording' ? 'Recording' : 'Recorded'} · {stats.points} points ·{' '}
            {stats.distanceKm.toFixed(1)} km · {stats.gaps} {stats.gaps === 1 ? 'gap' : 'gaps'}
          </span>
        )}
      </div>
      {phase === 'recording' && (
        <p className="text-sm text-muted-foreground">
          {screenOn
            ? 'Screen is being kept awake.'
            : "The screen isn't being kept awake. Keep it on yourself."}
        </p>
      )}
      {phase === 'stopped' && stats.gaps > 0 && (
        <p className="text-sm text-muted-foreground">
          Gaps are kept as recorded in the GPX and left out of the distance. The map joins the
          points either side with a straight line.
        </p>
      )}
    </div>
  );
}

export const recordRideSource: RouteSource = {
  id: 'record',
  label: 'Record a ride',
  prompt: 'Record a ride, then stop to review it.',
  Component: RecordRideInput,
};
