'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useLocale, useTranslations } from 'next-intl';
import { toast } from 'sonner';
import { Pencil, Plus, Target, Trash2 } from 'lucide-react';
import type { WeightUnit } from '@/lib/prisma-client';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Progress } from '@/components/ui/progress';
import { goalProgress, goalTargetE1RM } from '@/lib/goals';
import { Fold } from '@/components/shared/headings';
import {
  formatWeight,
  fromDisplayWeight,
  roundWeight,
  toDisplayWeight,
  unitLabel,
} from '@/lib/units';

// One active goal per exercise, as served by the goals API. achievedAt is
// serialized to an ISO string by the Server Component boundary.
export interface GoalView {
  id: string;
  targetWeight: number; // kg (effective load for bodyweight exercises)
  targetReps: number;
  achievedAt: string | null;
}

interface Props {
  exerciseId: string;
  exerciseName: string;
  usesBodyweight: boolean;
  goal: GoalView | null;
  // Best e1RM ever logged for this exercise (kg, bodyweight-adjusted).
  bestE1RM: number;
  unit: WeightUnit;
}

export function ExerciseGoalCard({
  exerciseId,
  exerciseName,
  usesBodyweight,
  goal,
  bestE1RM,
  unit,
}: Props) {
  const t = useTranslations('progress.goal');
  const headings = useTranslations('headings');
  const common = useTranslations('common');
  const locale = useLocale();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  // Dialog fields, kept in the display unit like every weight input.
  const [weightField, setWeightField] = useState('');
  const [repsField, setRepsField] = useState('');

  const target = goal ? { targetWeight: goal.targetWeight, targetReps: goal.targetReps } : null;
  const progress = target ? goalProgress(bestE1RM, target) : 0;
  const achieved = goal?.achievedAt != null;

  function openDialog() {
    setWeightField(goal ? String(roundWeight(toDisplayWeight(goal.targetWeight, unit), 1)) : '');
    setRepsField(goal ? String(goal.targetReps) : '');
    setOpen(true);
  }

  async function saveGoal() {
    const weight = parseFloat(weightField);
    const reps = parseInt(repsField, 10);
    if (!Number.isFinite(weight) || weight <= 0 || !Number.isInteger(reps) || reps < 1) {
      toast.error(t('invalid'));
      return;
    }
    setBusy(true);
    try {
      const res = await fetch('/api/goals', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          exerciseId,
          targetWeight: fromDisplayWeight(weight, unit),
          targetReps: reps,
        }),
      });
      if (!res.ok) {
        const data = (await res.json().catch(() => null)) as { error?: string } | null;
        toast.error(data?.error ?? t('saveError'));
        return;
      }
      toast.success(t('saved'));
      setOpen(false);
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  async function removeGoal() {
    if (!goal) return;
    setBusy(true);
    try {
      const res = await fetch(`/api/goals/${goal.id}`, { method: 'DELETE' });
      if (!res.ok) {
        const data = (await res.json().catch(() => null)) as { error?: string } | null;
        toast.error(data?.error ?? t('removeError'));
        return;
      }
      toast.success(t('removed'));
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  return (
    <Fold
      icon={Target}
      title={headings('goal')}
      value={
        goal ? `${formatWeight(goal.targetWeight, unit, { locale })} × ${goal.targetReps}` : null
      }
    >
      {!goal || !target ? (
        <Button type="button" onClick={openDialog} className="h-14 text-base">
          <Plus aria-hidden />
          {common('actions.add')}
        </Button>
      ) : (
        <div className="flex flex-col gap-2">
          <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
            <span className="font-medium">
              {t('target', {
                weight: formatWeight(goal.targetWeight, unit, { locale }),
                reps: goal.targetReps,
              })}
            </span>
            {achieved && (
              <Badge className="bg-emerald-600 text-white hover:bg-emerald-600">
                {t('achieved')}
              </Badge>
            )}
          </div>
          <Progress value={Math.round(progress * 100)} aria-label={t('progressAria')} />
          <p className="flex justify-between text-sm tabular-nums text-muted-foreground">
            <span>{formatWeight(bestE1RM, unit, { locale })}</span>
            <span>{formatWeight(goalTargetE1RM(target), unit, { locale })}</span>
          </p>
          <div className="mt-4 flex gap-3">
            <Button type="button" variant="secondary" onClick={openDialog}>
              <Pencil aria-hidden />
              {common('actions.edit')}
            </Button>
            <Button type="button" variant="ghost" onClick={removeGoal} disabled={busy}>
              <Trash2 aria-hidden />
              {common('actions.remove')}
            </Button>
          </div>
        </div>
      )}

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {headings('goal')}: {exerciseName}
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="goal-weight">{t('targetLoad', { unit: unitLabel(unit) })}</Label>
              <Input
                id="goal-weight"
                type="number"
                inputMode="decimal"
                step="0.5"
                min="0"
                value={weightField}
                onChange={(e) => setWeightField(e.target.value)}
              />
              {usesBodyweight && (
                <p className="text-sm text-muted-foreground">{t('bodyweightHelp')}</p>
              )}
            </div>
            <div className="space-y-2">
              <Label htmlFor="goal-reps">{t('targetReps')}</Label>
              <Input
                id="goal-reps"
                type="number"
                inputMode="numeric"
                min="1"
                value={repsField}
                onChange={(e) => setRepsField(e.target.value)}
              />
            </div>
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setOpen(false)}>
              {common('actions.cancel')}
            </Button>
            <Button type="button" onClick={saveGoal} disabled={busy}>
              {busy ? common('actions.saving') : common('actions.save')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Fold>
  );
}
