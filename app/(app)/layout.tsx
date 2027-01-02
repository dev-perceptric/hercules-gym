import { Dumbbell } from 'lucide-react';
import { BottomNav, SettingsLink, NavLinks } from '@/components/shared/nav-links';
import { OfflineIndicator } from '@/components/shared/offline-indicator';
import { SyncBootstrap } from '@/components/shared/sync-bootstrap';
import { UnsentSetsNotice } from '@/components/shared/unsent-sets-notice';
import Link from 'next/link';
import { cookies } from 'next/headers';
import { AdvancedProvider } from '@/components/shared/advanced-provider';
import { ADVANCED_COOKIE, parseAdvanced } from '@/lib/advanced';
import { getCurrentUserId } from '@/lib/auth';

// Layout for protected routes (post-login).
export default async function AppLayout({ children }: { children: React.ReactNode }) {
  // From the session cookie, no database call. The offline queue is scoped to
  // this account (issue #490).
  const userId = await getCurrentUserId();
  const advanced = parseAdvanced((await cookies()).get(ADVANCED_COOKIE)?.value);
  return (
    <AdvancedProvider value={advanced}>
      <div className="flex min-h-screen flex-col">
        <SyncBootstrap userId={userId} />
        {/* On a phone the page title is the header (PageTitle carries the
          settings link), so this bar only appears there when there is a sync notice. */}
        <header className="z-10 bg-background md:sticky md:top-0">
          <div className="flex items-center justify-between gap-2 px-5 md:h-16">
            <Link href="/" className="hidden items-center gap-2 md:flex">
              <span className="flex size-8 items-center justify-center rounded-md bg-primary text-primary-foreground">
                <Dumbbell className="size-5" />
              </span>
              <span className="text-base font-semibold">Hercules Gym</span>
            </Link>
            <NavLinks />
            <div className="flex flex-1 items-center justify-end gap-1 md:flex-none">
              <div className="flex items-center gap-1 pt-3 empty:hidden md:pt-0">
                <OfflineIndicator userId={userId} />
                <UnsentSetsNotice userId={userId} />
              </div>
              <div className="hidden items-center gap-1 md:flex">
                <SettingsLink />
              </div>
            </div>
          </div>
        </header>
        {children}
        <BottomNav />
      </div>
    </AdvancedProvider>
  );
}
