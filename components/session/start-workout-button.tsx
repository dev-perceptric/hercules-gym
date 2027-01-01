'use client';

import { useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { Play } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';

// Without a `workoutId` the button starts a freestyle session (issue #388):
// no workout, exercises picked from the catalog while training.
export function StartWorkoutButton({
  workoutId,
  gymId,
  disabled,
  variant = 'default',
  label,
}: {
  workoutId?: string;
  gymId?: string | null;
  disabled?: boolean;
  variant?: 'default' | 'secondary';
  // In a list: a round play button, named after what it starts.
  label?: string;
}) {
  const t = useTranslations('session');
  const common = useTranslations('common');
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  function handleStart() {
    startTransition(async () => {
      const res = await fetch('/api/sessions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ workoutId, gymId }),
      });
      if (!res.ok) {
        toast.error(t('startError'));
        return;
      }
      const session = (await res.json()) as { id: string };
      router.push(`/session/${session.id}`);
      router.refresh();
    });
  }

  if (label) {
    return (
      <Button
        onClick={handleStart}
        disabled={disabled || isPending}
        variant={variant}
        aria-label={`${common('actions.start')}: ${label}`}
        className="size-12 shrink-0 rounded-full p-0"
      >
        <Play className="fill-current" aria-hidden />
      </Button>
    );
  }

  return (
    <Button
      onClick={handleStart}
      disabled={disabled || isPending}
      variant={variant}
      className="min-h-tap w-full text-lg font-semibold"
    >
      <Play className="fill-current" aria-hidden />
      {common('actions.start')}
    </Button>
  );
}
