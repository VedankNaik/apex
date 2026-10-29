import { Link } from '@tanstack/react-router';
import { Button } from '@/components/ui/button';

export interface NotFoundProps {
  title: string;
  message: string;
}

/** The 404 page: what's missing, and the way back to the map. */
export function NotFound({ title, message }: NotFoundProps) {
  return (
    <main className="flex h-full flex-col items-center justify-center gap-3 p-6 text-center">
      <p className="text-sm font-medium text-muted-foreground">404</p>
      <h1 className="text-2xl font-semibold">{title}</h1>
      <p className="max-w-sm text-sm text-muted-foreground">{message}</p>
      <Button asChild className="mt-2">
        <Link to="/">Back to the map</Link>
      </Button>
    </main>
  );
}
