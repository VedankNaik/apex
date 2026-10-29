import { cn } from 'cn';
import type { User } from '@apex/contracts';

export interface UserAvatarProps {
  user: Pick<User, 'name' | 'avatarUrl'>;
  className?: string;
}

/** The rider's Google photo, or the first letter of their name if they have none. */
export function UserAvatar({ user, className }: UserAvatarProps) {
  const classes = cn('size-7 shrink-0 rounded-full', className);

  if (user.avatarUrl) {
    // Google's image host can refuse requests that carry a referrer.
    return <img src={user.avatarUrl} alt="" referrerPolicy="no-referrer" className={classes} />;
  }
  return (
    <span
      aria-hidden
      className={cn(classes, 'flex items-center justify-center bg-muted text-xs font-medium')}
    >
      {user.name.charAt(0).toUpperCase()}
    </span>
  );
}
