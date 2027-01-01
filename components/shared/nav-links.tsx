'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useLocale, useTranslations } from 'next-intl';
import {
  Camera,
  ClipboardList,
  Ellipsis,
  House,
  Sparkles,
  type LucideIcon,
} from 'lucide-react';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { cn } from '@/lib/utils';

const LINKS = [
  { href: '/', label: 'home' },
  { href: '/food', label: 'food' },
  { href: '/history', label: 'history' },
  { href: '/progress', label: 'progress' },
  { href: '/coach', label: 'coach' },
  { href: '/chat', label: 'chat' },
  { href: '/programs', label: 'programs' },
  { href: '/exercises', label: 'catalog' },
  { href: '/settings', label: 'settings' },
] as const;

type NavHref = (typeof LINKS)[number]['href'];

// The thumb bar of a phone: four pages, and everything else behind "More".
const TABS: ReadonlyArray<{ href: NavHref; icon: LucideIcon }> = [
  { href: '/', icon: House },
  { href: '/programs', icon: ClipboardList },
  { href: '/food', icon: Camera },
  { href: '/coach', icon: Sparkles },
];
const TAB_HREFS = new Set<NavHref>(TABS.map((tab) => tab.href));
const MORE_LINKS = LINKS.filter((link) => !TAB_HREFS.has(link.href));
const LABELS = Object.fromEntries(LINKS.map((link) => [link.href, link.label])) as Record<
  NavHref,
  (typeof LINKS)[number]['label']
>;

function isActive(href: NavHref, pathname: string): boolean {
  return href === '/' ? pathname === '/' : pathname.startsWith(href);
}

export function NavLinks() {
  const pathname = usePathname();
  const locale = useLocale();
  const t = useTranslations('navigation');
  return (
    <nav className="hidden gap-1 overflow-x-auto border-t border-border px-2 py-1 md:flex">
      {LINKS.map((link) => (
        <Link
          key={link.href}
          href={link.href}
          className={cn(
            'rounded-md px-3 py-2 text-sm font-medium transition-colors',
            (locale === 'zh-CN' || locale === 'ja') && 'shrink-0 whitespace-nowrap',
            isActive(link.href, pathname)
              ? 'bg-secondary text-secondary-foreground'
              : 'text-muted-foreground hover:text-foreground',
          )}
        >
          {t(link.label)}
        </Link>
      ))}
    </nav>
  );
}

const TAB_CLASS =
  'flex h-16 min-w-0 flex-1 flex-col items-center justify-center gap-1 text-[11px] font-medium outline-none transition-colors focus-visible:bg-accent';

export function BottomNav() {
  const pathname = usePathname();
  const t = useTranslations('navigation');
  const tone = (active: boolean) => (active ? 'text-foreground' : 'text-muted-foreground');
  return (
    <>
      {/* Keeps the end of the page clear of the fixed bar. */}
      <div aria-hidden className="h-[calc(4rem+env(safe-area-inset-bottom))] shrink-0 md:hidden" />
      <nav className="fixed inset-x-0 bottom-0 z-20 flex border-t border-border bg-background pb-[env(safe-area-inset-bottom)] md:hidden">
        {TABS.map(({ href, icon: Icon }) => {
          const active = isActive(href, pathname);
          return (
            <Link
              key={href}
              href={href}
              aria-current={active ? 'page' : undefined}
              className={cn(TAB_CLASS, tone(active))}
            >
              <Icon className="size-5" />
              <span className="max-w-full truncate">{t(LABELS[href])}</span>
            </Link>
          );
        })}
        <DropdownMenu>
          <DropdownMenuTrigger
            className={cn(
              TAB_CLASS,
              tone(MORE_LINKS.some((link) => isActive(link.href, pathname))),
            )}
          >
            <Ellipsis className="size-5" />
            <span className="max-w-full truncate">{t('more')}</span>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" side="top" className="min-w-44">
            {MORE_LINKS.map((link) => (
              <DropdownMenuItem key={link.href} asChild className="min-h-11 text-base">
                <Link href={link.href}>{t(link.label)}</Link>
              </DropdownMenuItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>
      </nav>
    </>
  );
}
