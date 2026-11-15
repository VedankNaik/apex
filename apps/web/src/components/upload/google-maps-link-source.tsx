import { useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { importLink } from '@/lib/import-link';
import type { RouteSource, RouteSourceProps } from './route-source';

function GoogleMapsLinkInput({ id, invalid, describedBy, onChange }: RouteSourceProps) {
  const [link, setLink] = useState('');
  const [importing, setImporting] = useState(false);
  const hasRoute = useRef(false);
  // Only the latest import may set the route, however the requests finish.
  const latest = useRef(0);

  const submit = async () => {
    if (link.trim() === '') return;
    const attempt = ++latest.current;
    setImporting(true);
    const imported = await importLink(link.trim());
    if (attempt !== latest.current) return;
    setImporting(false);

    hasRoute.current = true;
    // A failure is passed on as an unreadable route, so the shared form shows its message
    // where it shows every other source's; the empty file is never sent.
    onChange(
      imported.ok
        ? { file: imported.file, preview: imported.preview }
        : {
            file: new File([], 'route.gpx'),
            preview: { ok: false, error: imported.error },
          },
    );
  };

  return (
    <div className="flex flex-col gap-2">
      <Label htmlFor={id}>Google Maps link</Label>
      <div className="flex gap-2">
        <Input
          id={id}
          type="url"
          inputMode="url"
          placeholder="https://maps.app.goo.gl/…"
          value={link}
          aria-invalid={invalid}
          aria-describedby={describedBy}
          onChange={(event) => {
            setLink(event.target.value);
            // The route on show belongs to the old link.
            latest.current++;
            setImporting(false);
            if (hasRoute.current) {
              hasRoute.current = false;
              onChange(null);
            }
          }}
          onKeyDown={(event) => {
            if (event.key !== 'Enter') return;
            // Enter here would submit the whole upload form.
            event.preventDefault();
            void submit();
          }}
        />
        <Button
          type="button"
          variant="outline"
          disabled={importing || link.trim() === ''}
          onClick={() => void submit()}
        >
          {importing ? 'Importing…' : 'Preview route'}
        </Button>
      </div>
      <p className="text-sm text-muted-foreground">
        Paste a Google Maps directions link with two or more places.
      </p>
    </div>
  );
}

export const googleMapsLinkSource: RouteSource = {
  id: 'google-maps-link',
  label: 'Google Maps link',
  prompt: 'Paste a Google Maps directions link, then choose Preview route.',
  Component: GoogleMapsLinkInput,
};
