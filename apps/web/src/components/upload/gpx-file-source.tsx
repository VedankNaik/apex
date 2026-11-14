import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { readGpxFile } from '@/lib/gpx-preview';
import type { RouteSource, RouteSourceProps } from './route-source';

function GpxFileSourceInput({ id, invalid, describedBy, onChange }: RouteSourceProps) {
  return (
    <div className="flex flex-col gap-2">
      <Label htmlFor={id}>GPX file</Label>
      <Input
        id={id}
        type="file"
        accept=".gpx"
        aria-invalid={invalid}
        aria-describedby={describedBy}
        onChange={async (event) => {
          const input = event.target;
          const file = input.files?.[0];
          if (!file) return onChange(null);
          const preview = await readGpxFile(file);
          // A file picked while this one was read wins, however the reads finish.
          if (input.files?.[0] === file) onChange({ file, preview });
        }}
      />
    </div>
  );
}

export const gpxFileSource: RouteSource = {
  id: 'gpx',
  label: 'GPX file',
  prompt: 'Choose a GPX file.',
  Component: GpxFileSourceInput,
};
