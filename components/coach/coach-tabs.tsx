import Link from 'next/link';
import { MessageSquare, Sparkles } from 'lucide-react';
import { getTranslations } from 'next-intl/server';
import { cn } from '@/lib/utils';

// The coach has two screens: the chat and the weekly review.
export async function CoachTabs({ active }: { active: 'chat' | 'review' }) {
  const t = await getTranslations('headings');
  const tabs = [
    { key: 'chat', href: '/chat', icon: MessageSquare },
    { key: 'review', href: '/coach', icon: Sparkles },
  ] as const;
  return (
    <nav aria-label={t('coach')} className="-mt-6 grid grid-cols-2 gap-1 rounded-full bg-muted p-1">
      {tabs.map(({ key, href, icon: Icon }) => (
        <Link
          key={key}
          href={href}
          aria-current={active === key ? 'page' : undefined}
          className={cn(
            'flex h-12 items-center justify-center gap-2 rounded-full font-medium',
            active === key ? 'bg-background text-foreground shadow-sm' : 'text-muted-foreground',
          )}
        >
          <Icon className="size-5" aria-hidden />
          {t(key)}
        </Link>
      ))}
    </nav>
  );
}
