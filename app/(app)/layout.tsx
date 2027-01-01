import { Dumbbell } from 'lucide-react';
import { BottomNav, HeaderLinks, NavLinks } from '@/components/shared/nav-links';
import { OfflineIndicator } from '@/components/shared/offline-indicator';
import { SyncBootstrap } from '@/components/shared/sync-bootstrap';
import { UnsentSetsNotice } from '@/components/shared/unsent-sets-notice';
import Link from 'next/link';
import { getCurrentUserId } from '@/lib/auth';

// Layout for protected routes (post-login).
export default async function AppLayout({ children }: { children: React.ReactNode }) {
  // From the session cookie, no database call. The offline queue is scoped to
  // this account (issue #490).
  const userId = await getCurrentUserId();
  return (
    <div className="flex min-h-screen flex-col">
      <SyncBootstrap userId={userId} />
      <header className="sticky top-0 z-10 bg-background">
        <div className="flex h-16 items-center justify-between gap-2 px-5">
          <Link href="/" className="flex items-center gap-2">
            <span className="flex size-8 items-center justify-center rounded-md bg-primary text-primary-foreground">
              <Dumbbell className="size-5" />
            </span>
            <span className="text-base font-semibold">Hercules Gym</span>
          </Link>
          <NavLinks />
          <div className="flex items-center gap-1">
            <OfflineIndicator userId={userId} />
            <UnsentSetsNotice userId={userId} />
            <HeaderLinks />
          </div>
        </div>
      </header>
      {children}
      <BottomNav />
    </div>
  );
}
