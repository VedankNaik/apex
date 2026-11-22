import { Link, useLocation } from '@tanstack/react-router';
import {
  CalendarDaysIcon,
  HeartIcon,
  LogInIcon,
  LogOutIcon,
  SmartphoneIcon,
  UploadIcon,
} from 'lucide-react';
import type { User } from '@apex/contracts';
import { OutboxIndicator } from '@/components/OutboxIndicator';
import { UserAvatar } from '@/components/UserAvatar';
import { Button } from '@/components/ui/button';
import { signInUrl } from '@/lib/auth';
import { useAuth, useSignOut } from '@/lib/use-auth';
import { useInstallPrompt } from '@/lib/use-install-prompt';

/** The bar across every page: the way home, and signing in or out. */
export function AppNav() {
  const { user, isPending } = useAuth();

  return (
    <nav className="flex h-12 shrink-0 items-center justify-between gap-2 border-b px-4">
      <Link to="/" className="text-lg font-semibold">
        Apex
      </Link>
      <div className="flex items-center gap-1">
        <OutboxIndicator />
        <InstallButton />
        {/* Nothing until `/auth/me` answers, so a signed-in rider never sees "Sign in" flash past. */}
        {!isPending && (user ? <SignedInActions user={user} /> : <SignInButton />)}
      </div>
    </nav>
  );
}

/** Installs Apex as an app, where the browser offers to (Chrome Android, Edge). */
function InstallButton() {
  const { canInstall, install } = useInstallPrompt();
  if (!canInstall) return null;

  return (
    <Button variant="ghost" size="sm" onClick={() => void install()}>
      <SmartphoneIcon />
      <span className="sr-only sm:not-sr-only">Install app</span>
    </Button>
  );
}

/** Signs in and comes back to this same page. A link, so it's a plain navigation to the API. */
function SignInButton() {
  const location = useLocation();

  return (
    <Button asChild size="sm">
      <a href={signInUrl(location.href)}>
        <LogInIcon />
        Sign in with Google
      </a>
    </Button>
  );
}

function SignedInActions({ user }: { user: User }) {
  const signOut = useSignOut();

  return (
    <div className="flex items-center gap-1">
      <Button asChild variant="ghost" size="sm">
        <Link to="/upload">
          <UploadIcon />
          <span className="sr-only sm:not-sr-only">Upload</span>
        </Link>
      </Button>
      <Button asChild variant="ghost" size="sm">
        <Link to="/saved">
          <HeartIcon />
          <span className="sr-only sm:not-sr-only">Saved</span>
        </Link>
      </Button>
      <Button asChild variant="ghost" size="sm">
        <Link to="/trips">
          <CalendarDaysIcon />
          <span className="sr-only sm:not-sr-only">Trips</span>
        </Link>
      </Button>
      <Button asChild variant="ghost" size="sm">
        <Link to="/profile">
          <UserAvatar user={user} className="size-5" />
          <span className="sr-only max-w-40 truncate sm:not-sr-only">{user.name}</span>
        </Link>
      </Button>
      <Button
        variant="ghost"
        size="sm"
        disabled={signOut.isPending}
        onClick={() => signOut.mutate()}
      >
        <LogOutIcon />
        {/* A failure is worth the room on a phone, where the label is otherwise hidden. */}
        <span className={signOut.isError ? undefined : 'sr-only sm:not-sr-only'}>
          {signOut.isError ? 'Sign out failed — retry' : 'Sign out'}
        </span>
      </Button>
    </div>
  );
}
