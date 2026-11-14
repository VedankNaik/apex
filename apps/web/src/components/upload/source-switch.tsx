import { Button } from '@/components/ui/button';
import type { RouteSource } from './route-source';

interface SourceSwitchProps {
  sources: RouteSource[];
  active: RouteSource;
  onChange: (source: RouteSource) => void;
}

/** Picks where the route comes from. */
export function SourceSwitch({ sources, active, onChange }: SourceSwitchProps) {
  return (
    <div role="group" aria-label="Route source" className="flex flex-wrap gap-2">
      {sources.map((source) => (
        <Button
          key={source.id}
          type="button"
          size="sm"
          variant={source.id === active.id ? 'default' : 'outline'}
          aria-pressed={source.id === active.id}
          onClick={() => onChange(source)}
        >
          {source.label}
        </Button>
      ))}
    </div>
  );
}
