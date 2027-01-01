'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useTranslations } from 'next-intl';
import {
  Dumbbell,
  Settings,
  Sparkles,
  Sun,
  TrendingUp,
  Utensils,
  type LucideIcon,
} from 'lucide-react';
import { cn } from '@/lib/utils';

// Four places. Everything about training (plans, exercises, history) lives
// under Train, so its pages keep that tab lit.
const TABS: ReadonlyArray<{
  href: string;
  label: 'today' | 'train' | 'food' | 'progress';
  icon: LucideIcon;
  under: readonly string[];
}> = [
  { href: '/', label: 'today', icon: Sun, under: [] },
  {
    href: '/session/new',
    label: 'train',
    icon: Dumbbell,
    under: ['/session', '/programs', '/exercises', '/history'],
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
    active: tab.href === '/' ? pathname === '/' : isUnder(pathname, tab.under),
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

// The two places that are not a tab, as icons at the top right.
export function HeaderLinks() {
  const pathname = usePathname();
  const t = useTranslations('headings');
  const links = [
    {
      href: '/chat',
      label: t('coach'),
      icon: Sparkles,
      active: isUnder(pathname, ['/chat', '/coach']),
    },
    {
      href: '/settings',
      label: t('settings'),
      icon: Settings,
      active: isUnder(pathname, ['/settings']),
    },
  ];
  return links.map(({ href, label, icon: Icon, active }) => (
    <Link
      key={href}
      href={href}
      aria-label={label}
      title={label}
      aria-current={active ? 'page' : undefined}
      className={cn(
        'flex size-11 items-center justify-center rounded-full transition-colors hover:bg-accent',
        active ? 'bg-secondary text-foreground' : 'text-muted-foreground',
      )}
    >
      <Icon className="size-6" aria-hidden />
    </Link>
  ));
}

export function BottomNav() {
  const pathname = usePathname();
  const tabs = useTabs();
  // A live workout has the screen to itself; its X leads back here.
  if (pathname.startsWith('/session/') && pathname !== '/session/new') return null;
  return (
    <>
      {/* Keeps the end of the page clear of the fixed bar. */}
      <div
        aria-hidden
        className="h-[calc(4.5rem+env(safe-area-inset-bottom))] shrink-0 md:hidden"
      />
      <nav className="fixed inset-x-0 bottom-0 z-20 flex border-t border-border bg-background pb-[env(safe-area-inset-bottom)] md:hidden">
        {tabs.map(({ href, label, icon: Icon, active }) => (
          <Link
            key={href}
            href={href}
            aria-current={active ? 'page' : undefined}
            className={cn(
              'flex h-[4.5rem] min-w-0 flex-1 flex-col items-center justify-center gap-1 text-xs font-medium outline-none transition-colors focus-visible:bg-accent',
              active ? 'text-foreground' : 'text-muted-foreground',
            )}
          >
            <span
              className={cn(
                'flex h-8 w-14 items-center justify-center rounded-full',
                active && 'bg-primary text-primary-foreground',
              )}
            >
              <Icon className="size-6" aria-hidden />
            </span>
            <span className="max-w-full truncate">{label}</span>
          </Link>
        ))}
      </nav>
    </>
  );
}
