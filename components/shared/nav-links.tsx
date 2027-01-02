'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { Dumbbell, Settings, TrendingUp, Utensils, type LucideIcon } from 'lucide-react';
import { cn } from '@/lib/utils';

// Three places. Everything about training (plans, exercises, history, the
// coach) lives under Train, so its pages keep that tab lit.
const TABS: ReadonlyArray<{
  href: string;
  label: 'train' | 'food' | 'progress';
  icon: LucideIcon;
  under: readonly string[];
}> = [
  {
    href: '/',
    label: 'train',
    icon: Dumbbell,
    under: ['/', '/session', '/programs', '/exercises', '/history', '/chat', '/coach'],
  },
  { href: '/food', label: 'food', icon: Utensils, under: ['/food'] },
  { href: '/progress', label: 'progress', icon: TrendingUp, under: ['/progress'] },
];

function isUnder(pathname: string, roots: readonly string[]): boolean {
  return roots.some((root) => pathname === root || pathname.startsWith(`${root}/`));
}

function useTabs() {
  const pathname = usePathname();
  const t = useTranslations('headings');
  return TABS.map((tab) => ({
    ...tab,
    label: t(tab.label),
    active: isUnder(pathname, tab.under),
  }));
}

export function NavLinks() {
  return (
    <nav className="hidden items-center gap-1 md:flex">
      {useTabs().map(({ href, label, icon: Icon, active }) => (
        <Link
          key={href}
          href={href}
          aria-current={active ? 'page' : undefined}
          className={cn(
            'flex h-11 items-center gap-2 whitespace-nowrap rounded-full px-4 text-sm font-medium transition-colors',
            active ? 'bg-secondary text-foreground' : 'text-muted-foreground hover:text-foreground',
          )}
        >
          <Icon className="size-5" aria-hidden />
          {label}
        </Link>
      ))}
    </nav>
  );
}

// The one place that is not a tab, as an icon at the top right.
export function SettingsLink() {
  const active = isUnder(usePathname(), ['/settings']);
  const label = useTranslations('headings')('settings');
  return (
    <Link
      href="/settings"
      aria-label={label}
      title={label}
      aria-current={active ? 'page' : undefined}
      className={cn(
        'flex size-11 items-center justify-center rounded-full transition-colors hover:bg-accent',
        active ? 'text-foreground' : 'text-muted-foreground',
      )}
    >
      <Settings className="size-6" aria-hidden />
    </Link>
  );
}

export function BottomNav() {
  const pathname = usePathname();
  const tabs = useTabs();
  // A live workout has the screen to itself; its X leads back here.
  if (pathname.startsWith('/session/') && pathname !== '/session/new') return null;
  return (
    <>
      {/* Keeps the end of the page clear of the floating bar. */}
      <div
        aria-hidden
        className="h-[calc(5.5rem+env(safe-area-inset-bottom))] shrink-0 md:hidden"
      />
      <nav className="fixed inset-x-0 bottom-[calc(0.75rem+env(safe-area-inset-bottom))] z-20 mx-auto flex w-[calc(100%-2rem)] max-w-sm gap-1 rounded-full bg-popover/95 p-1.5 shadow-[0_4px_24px_rgb(0_0_0/0.14)] ring-1 ring-border/60 backdrop-blur-xl md:hidden">
        {tabs.map(({ href, label, icon: Icon, active }) => (
          <Link
            key={href}
            href={href}
            aria-current={active ? 'page' : undefined}
            className={cn(
              'flex h-14 min-w-0 flex-1 flex-col items-center justify-center gap-0.5 rounded-full px-0.5 text-xs font-medium outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring',
              active ? 'bg-secondary text-foreground' : 'text-muted-foreground',
            )}
          >
            <Icon className="size-6" aria-hidden />
            <span className="max-w-full truncate">{label}</span>
          </Link>
        ))}
      </nav>
    </>
  );
}
