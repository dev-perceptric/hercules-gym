import type { ReactNode } from 'react';
import Link from 'next/link';
import { ChevronDown, ChevronLeft, ChevronRight, type LucideIcon } from 'lucide-react';
import { HeaderLinks } from '@/components/shared/nav-links';
import { cn } from '@/lib/utils';

// The building blocks every page shares, so they line up the same way: one
// page width, one title, sections set apart by space, and plain icon rows for
// everything secondary.

export function Page({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <main className="flex-1 px-5 pb-8 pt-5 md:pt-8">
      <div className={cn('mx-auto flex max-w-2xl flex-col gap-12', className)}>{children}</div>
    </main>
  );
}

export function PageTitle({
  title,
  back,
  children,
}: {
  title: ReactNode;
  back?: { href: string; label: string };
  children?: ReactNode;
}) {
  return (
    <div className="flex min-h-11 items-center gap-2">
      {back && (
        <Link
          href={back.href}
          aria-label={back.label}
          className="-ml-3 flex size-11 shrink-0 items-center justify-center rounded-full hover:bg-accent"
        >
          <ChevronLeft className="size-6" />
        </Link>
      )}
      <h1 className="min-w-0 flex-1 break-words text-3xl font-bold tracking-tight">{title}</h1>
      {children}
      {!back && (
        <div className="-mr-2 flex items-center md:hidden">
          <HeaderLinks />
        </div>
      )}
    </div>
  );
}

export function SectionTitle({
  icon: Icon,
  children,
  className,
}: {
  icon?: LucideIcon;
  children: ReactNode;
  className?: string;
}) {
  return (
    <h2 className={cn('flex items-center gap-3 text-xl font-semibold tracking-tight', className)}>
      {Icon && <Icon className="size-5 shrink-0 text-brand" aria-hidden />}
      {children}
    </h2>
  );
}

const ROW = 'flex min-h-16 w-full items-center gap-4 py-3 text-left text-base font-medium';

// A list of rows with a hairline between them.
export function Rows({ children }: { children: ReactNode }) {
  return <div className="flex flex-col divide-y divide-border">{children}</div>;
}

export function RowLink({
  href,
  icon: Icon,
  children,
}: {
  href: string;
  icon: LucideIcon;
  children: ReactNode;
}) {
  return (
    <Link href={href} className={ROW}>
      <Icon className="size-5 shrink-0 text-brand" aria-hidden />
      <span className="min-w-0 flex-1">{children}</span>
      <ChevronRight className="size-5 shrink-0 text-muted-foreground" aria-hidden />
    </Link>
  );
}

// An icon over its name, for a few equal places side by side.
export function TileLink({
  href,
  icon: Icon,
  children,
}: {
  href: string;
  icon: LucideIcon;
  children: ReactNode;
}) {
  return (
    <Link
      href={href}
      className="flex min-w-0 flex-col items-center gap-2 rounded-2xl py-2 text-sm font-medium hover:bg-accent"
    >
      <span className="flex size-14 items-center justify-center rounded-full bg-secondary">
        <Icon className="size-6 text-brand" aria-hidden />
      </span>
      <span className="max-w-full truncate">{children}</span>
    </Link>
  );
}

// A row that opens in place. Native <details>: it works before hydration and
// the browser's find-in-page can open it.
export function Fold({
  icon: Icon,
  title,
  value,
  children,
  className,
}: {
  icon: LucideIcon;
  title: ReactNode;
  value?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <details className="group/fold min-w-0">
      <summary className={cn(ROW, 'cursor-pointer list-none [&::-webkit-details-marker]:hidden')}>
        <Icon className="size-5 shrink-0 text-brand" aria-hidden />
        <h2 className="min-w-0 flex-1 text-base font-medium">{title}</h2>
        {value != null && <span className="text-sm text-muted-foreground">{value}</span>}
        <ChevronDown
          className="size-5 shrink-0 text-muted-foreground transition-transform group-open/fold:rotate-180"
          aria-hidden
        />
      </summary>
      <div className={cn('flex flex-col gap-6 pb-10 pt-4', className)}>{children}</div>
    </details>
  );
}
