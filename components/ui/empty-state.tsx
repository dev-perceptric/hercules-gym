import Link from 'next/link';
import type { LucideIcon } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';

interface EmptyStateProps {
  icon?: LucideIcon;
  title: string;
  description?: string;
  action?: { label: string; href: string };
  className?: string;
}

// Friendly placeholder shown when a page has no data yet. Keeps the Shadcn Card
// look and offers an optional call-to-action.
export function EmptyState({ icon: Icon, title, description, action, className }: EmptyStateProps) {
  return (
    <Card className={cn(className)}>
      <CardContent className="flex flex-col items-center gap-5 py-10 text-center">
        {Icon && <Icon className="size-12 text-brand" aria-hidden />}
        <div className="flex flex-col gap-1">
          <p className="text-xl font-semibold">{title}</p>
          {description && (
            <p className="mx-auto max-w-sm text-sm text-muted-foreground">{description}</p>
          )}
        </div>
        {action && (
          <Button asChild className="mt-1 min-h-tap px-10 text-lg font-semibold">
            <Link href={action.href}>{action.label}</Link>
          </Button>
        )}
      </CardContent>
    </Card>
  );
}
